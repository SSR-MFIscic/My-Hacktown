import { Handler } from "@netlify/functions";
import { validateRequest, sanitizeQuery } from "./lib/security";
import { buildRagGraph } from "./lib/graph";
import { AgentState } from "./lib/types";

export const handler: Handler = async (event) => {
  if (event.httpMethod === "GET") {
    return { statusCode: 200, body: JSON.stringify({ status: "ok", ts: Date.now() }) };
  }
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method not allowed" };
  }
  let body: { query?: unknown; sessionId?: unknown };
  try {
    body = JSON.parse(event.body ?? "{}");
  } catch {
    return { statusCode: 400, body: "Invalid JSON" };
  }
  const ip = event.headers["x-forwarded-for"] ?? "unknown";
  const security = validateRequest(body.query, ip);
  if (!security.valid) {
    return {
      statusCode: security.statusCode!,
      body: JSON.stringify({ error: security.reason }),
    };
  }
  const query = sanitizeQuery(body.query as string);
  const sessionId = typeof body.sessionId === "string"
    ? body.sessionId
    : crypto.randomUUID();
  try {
    const graph = buildRagGraph();
    const initialState: AgentState = {
      query,
      sessionId,
      chatHistory: [],
      documents: [],
      generation: "",
      retryCount: 0,
    };
    const result = await graph.invoke(initialState);
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answer: result.generation, sessionId }),
    };
  } catch (err) {
    console.error("Agent error:", err);
    return { statusCode: 500, body: JSON.stringify({ error: "Something went wrong" }) };
  }
};
