export interface AgentState {
  query: string;
  sessionId: string;
  chatHistory: { role: "human" | "ai"; content: string }[];
  documents: { pageContent: string; metadata: Record<string, unknown> }[];
  generation: string;
  retryCount: number;
}

export interface SecurityResult {
  valid: boolean;
  reason?: string;
  statusCode?: number;
}
