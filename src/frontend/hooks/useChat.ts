import { useState, useCallback, useEffect } from "react";
import { Message, Session } from "../types";

const SESSION_KEY = "hacktown_chat_sessions";
const ACTIVE_KEY = "hacktown_active_session";
const TTL_MS = 30 * 60 * 1000; // 30 minutes

function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function createSession(): Session {
  return { id: generateId(), title: "Nuova chat", createdAt: new Date(), messages: [] };
}

interface StoredData {
  sessions: Session[];
  activeSessionId: string;
  savedAt: number;
}

function loadFromStorage(): { sessions: Session[]; activeSessionId: string } | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const data: StoredData = JSON.parse(raw);
    if (Date.now() - data.savedAt > TTL_MS) {
      sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
    // Rehydrate Date objects
    const sessions = data.sessions.map(s => ({
      ...s,
      createdAt: new Date(s.createdAt),
      messages: s.messages.map(m => ({ ...m, timestamp: new Date(m.timestamp) })),
    }));
    return { sessions, activeSessionId: data.activeSessionId };
  } catch {
    return null;
  }
}

function saveToStorage(sessions: Session[], activeSessionId: string) {
  try {
    const data: StoredData = { sessions, activeSessionId, savedAt: Date.now() };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(data));
  } catch {
    // sessionStorage full or unavailable — silently ignore
  }
}

function parseError(message: string): string {
  if (message.includes("maximum context length") || message.includes("max_tokens") || message.includes("context_length_exceeded"))
    return "Il messaggio è troppo lungo. Prova a dividerlo in parti più piccole.";
  if (message.includes("rate limit") || message.includes("429"))
    return "Troppe richieste. Aspetta un momento e riprova.";
  if (message.includes("timeout") || message.includes("ETIMEDOUT"))
    return "La richiesta è scaduta. Riprova tra poco.";
  if (message.includes("401") || message.includes("invalid_api_key"))
    return "Errore di autenticazione API.";
  if (message.includes("503") || message.includes("overloaded"))
    return "Il servizio AI è sovraccarico. Riprova tra poco.";
  return `Errore: ${message}`;
}

export function useChat() {
  const [sessions, setSessions] = useState<Session[]>(() => {
    const stored = loadFromStorage();
    return stored?.sessions ?? [createSession()];
  });

  const [activeSessionId, setActiveSessionIdState] = useState<string>(() => {
    const stored = loadFromStorage();
    return stored?.activeSessionId ?? sessions[0]?.id ?? generateId();
  });

  const [loading, setLoading] = useState(false);
  const [streamingId, setStreamingId] = useState<string | null>(null);

  const activeSession = sessions.find(s => s.id === activeSessionId) ?? sessions[0];

  // Persist to sessionStorage whenever sessions or activeSessionId change
  useEffect(() => {
    saveToStorage(sessions, activeSessionId);
  }, [sessions, activeSessionId]);

  const setActiveSessionId = useCallback((id: string) => {
    setActiveSessionIdState(id);
  }, []);

  const newSession = useCallback(() => {
    const session = createSession();
    setSessions(prev => [session, ...prev]);
    setActiveSessionIdState(session.id);
  }, []);

  const appendToken = useCallback((msgId: string, token: string) => {
    setSessions(prev => prev.map(s => ({
      ...s,
      messages: s.messages.map(m =>
        m.id === msgId ? { ...m, content: m.content + token } : m
      ),
    })));
  }, []);

  const setMessageContent = useCallback((msgId: string, content: string) => {
    setSessions(prev => prev.map(s => ({
      ...s,
      messages: s.messages.map(m =>
        m.id === msgId ? { ...m, content } : m
      ),
    })));
  }, []);

  const sendMessage = useCallback(async (content: string) => {
    const userMessage: Message = { id: generateId(), role: "user", content, timestamp: new Date() };
    const assistantId = generateId();

    setSessions(prev => prev.map(s =>
      s.id === activeSessionId
        ? {
            ...s,
            title: s.messages.length === 0 ? content.slice(0, 40) : s.title,
            messages: [
              ...s.messages,
              userMessage,
              { id: assistantId, role: "assistant", content: "", timestamp: new Date() },
            ],
          }
        : s
    ));

    setLoading(true);
    setStreamingId(assistantId);

    try {
      const res = await fetch("/api/agent-stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: content, sessionId: activeSessionId }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
        setMessageContent(assistantId, parseError(errData.error ?? `HTTP ${res.status}`));
        return;
      }

      if (!res.body) {
        setMessageContent(assistantId, "Nessuna risposta ricevuta dal server.");
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";

        for (const part of parts) {
          const lines = part.split("\n");
          const event = lines.find(l => l.startsWith("event:"))?.replace("event:", "").trim();
          const dataLine = lines.find(l => l.startsWith("data:"))?.replace("data:", "").trim();
          if (!event || !dataLine) continue;
          const data = JSON.parse(dataLine);
          if (event === "token") appendToken(assistantId, data.token);
          if (event === "error") setMessageContent(assistantId, parseError(data.message ?? "Errore sconosciuto"));
        }
      }
    } catch (err: any) {
      setMessageContent(assistantId, parseError(err.message ?? "Errore sconosciuto"));
    } finally {
      setLoading(false);
      setStreamingId(null);
    }
  }, [activeSessionId, appendToken, setMessageContent]);

  const sendReaction = useCallback(async (messageId: string, reaction: "up" | "down", answer: string) => {
    const session = sessions.find(s => s.id === activeSessionId);
    const msgIndex = session?.messages.findIndex(m => m.id === messageId) ?? -1;
    const query = msgIndex > 0 ? session?.messages[msgIndex - 1]?.content ?? "" : "";
    try {
      await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId, sessionId: activeSessionId, reaction, query, answer }),
      });
    } catch { }
  }, [sessions, activeSessionId]);

  return {
    sessions,
    activeSession,
    activeSessionId,
    loading,
    streamingId,
    newSession,
    sendMessage,
    sendReaction,
    setActiveSessionId,
  };
}
