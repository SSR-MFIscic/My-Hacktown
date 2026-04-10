import { StateGraph, END } from "@langchain/langgraph";
import { ChatOpenAI } from "@langchain/openai";
import { AgentState } from "./types";
import { retrieve } from "./retriever";
import { loadHistory, saveHistory, getPersona, logQuery } from "./memory";

async function loadMemoryNode(state: AgentState): Promise<Partial<AgentState>> {
  const chatHistory = await loadHistory(state.sessionId);
  return { chatHistory };
}

async function retrieveNode(state: AgentState): Promise<Partial<AgentState>> {
  try {
    const documents = await retrieve(state.query);
    await logQuery({
      query: state.query,
      sessionId: state.sessionId,
      docsFound: documents.length,
      timestamp: new Date().toISOString(),
    });
    return { documents };
  } catch {
    await logQuery({ query: state.query, sessionId: state.sessionId, docsFound: 0, timestamp: new Date().toISOString() });
    return { documents: [] };
  }
}

async function generateNode(state: AgentState): Promise<Partial<AgentState>> {
  try {
    const persona = await getPersona();
    const llm = new ChatOpenAI({
      modelName: process.env.LLM_MODEL ?? "gpt-4o",
      temperature: Number(process.env.LLM_TEMPERATURE ?? 0.3),
      maxTokens: Number(process.env.LLM_MAX_TOKENS ?? 2048),
      configuration: { apiKey: process.env.LLM_API_KEY, baseURL: process.env.LLM_BASE_URL },
    });
    const contextBlock = state.documents.length > 0
      ? `\n\nContext:\n${state.documents.map(d => d.pageContent).join("\n\n")}`
      : "";
    const messages = [
      { role: "system" as const, content: `${persona.systemPrompt}${contextBlock}` },
      ...state.chatHistory.map(m => ({ role: m.role === "human" ? "user" as const : "assistant" as const, content: m.content })),
      { role: "user" as const, content: state.query },
    ];
    const response = await llm.invoke(messages);
    return { generation: response.content.toString() };
  } catch (err) {
    console.error("[generate] LLM error:", err);
    return { generation: "Sorry, I could not generate a response." };
  }
}

async function saveMemoryNode(state: AgentState): Promise<Partial<AgentState>> {
  await saveHistory(state.sessionId, [
    ...state.chatHistory,
    { role: "human", content: state.query },
    { role: "ai", content: state.generation },
  ]);
  return {};
}

export function buildRagGraph() {
  const workflow = new StateGraph<AgentState>({
    channels: {
      query: { value: (old: string, next: string) => next ?? old, default: () => "" },
      sessionId: { value: (old: string, next: string) => next ?? old, default: () => "" },
      chatHistory: { value: (old: any[], next: any[]) => next ?? old, default: () => [] },
      documents: { value: (old: any[], next: any[]) => next ?? old, default: () => [] },
      generation: { value: (old: string, next: string) => next ?? old, default: () => "" },
      retryCount: { value: (old: number, next: number) => next ?? old, default: () => 0 },
    },
  });
  workflow.addNode("loadMemory", loadMemoryNode);
  workflow.addNode("retrieve", retrieveNode);
  workflow.addNode("generate", generateNode);
  workflow.addNode("saveMemory", saveMemoryNode);
  (workflow as any).addEdge("__start__", "loadMemory");
  (workflow as any).addEdge("loadMemory", "retrieve");
  (workflow as any).addEdge("retrieve", "generate");
  (workflow as any).addEdge("generate", "saveMemory");
  (workflow as any).addEdge("saveMemory", END);
  return workflow.compile();
}
