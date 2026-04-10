import { useEffect, useRef, useState } from "react";
import { Session } from "../types";
import { Message } from "./Message";
import { PersonaConfig } from "../hooks/usePersona";
import { AvatarImg } from "./AvatarImg";

interface Props {
  session: Session;
  loading: boolean;
  streamingId: string | null;
  onSend: (message: string) => void;
  onReact: (messageId: string, reaction: "up" | "down", answer: string) => void;
  dark: boolean;
  persona: PersonaConfig;
}

export function ChatWindow({ session, loading, streamingId, onSend, onReact, dark, persona }: Props) {
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const isEmpty = session.messages.length === 0;

  useEffect(() => {
    if (!isEmpty) bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [session.messages, loading, isEmpty]);

  const handleSend = (text?: string) => {
    const trimmed = (text ?? input).trim();
    if (!trimmed || loading) return;
    setInput("");
    onSend(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const inputBar = (
    <div style={{ width: "100%", maxWidth: "680px", display: "flex", flexDirection: "column", gap: "8px" }}>
      <div style={{ display: "flex", gap: "10px", alignItems: "flex-end", background: dark ? "#111118" : "#ffffff", border: `1px solid ${dark ? "#2d2d3d" : "#e5e7eb"}`, borderRadius: "16px", padding: "10px 12px", boxShadow: dark ? "none" : "0 1px 8px rgba(0,0,0,0.06)" }}>
        <textarea value={input} onChange={e => setInput(e.target.value)} onKeyDown={handleKeyDown} disabled={loading}
          placeholder={`Message ${persona.name}...`} rows={1}
          style={{ flex: 1, resize: "none", border: "none", outline: "none", background: "none", fontSize: "15px", fontFamily: "inherit", lineHeight: "1.6", color: dark ? "#f3f4f6" : "#111827", maxHeight: "160px", overflowY: "auto", padding: "2px 0" }} />
        <button onClick={() => handleSend()} disabled={!input.trim() || loading}
          style={{ width: "34px", height: "34px", borderRadius: "10px", border: "none", background: !input.trim() || loading ? (dark ? "#1f2937" : "#f3f4f6") : persona.accentColor, color: !input.trim() || loading ? (dark ? "#4b5563" : "#9ca3af") : "#ffffff", cursor: !input.trim() || loading ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, transition: "all 0.2s", fontSize: "18px" }}>
          ↑
        </button>
      </div>
      <p style={{ textAlign: "center", fontSize: "11px", color: dark ? "#2d2d3d" : "#e5e7eb", margin: 0 }}>
        Enter to send · Shift+Enter for new line
      </p>
    </div>
  );

  if (isEmpty) {
    return (
      <main style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", overflow: "hidden", background: dark ? "#0a0a0f" : "#ffffff", padding: "24px", gap: "40px" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "20px", textAlign: "center" }}>
          <AvatarImg persona={persona} size={64} radius="20px" />
          <div>
            <h2 style={{ margin: "0 0 8px", fontSize: "26px", fontWeight: 700, color: dark ? "#f9fafb" : "#111827", letterSpacing: "-0.5px" }}>{persona.welcomeMessage}</h2>
            <p style={{ margin: 0, fontSize: "15px", color: dark ? "#6b7280" : "#9ca3af", maxWidth: "340px", lineHeight: "1.6" }}>
              Ask me anything — I'll search the knowledge base to find the best answer.
            </p>
          </div>
        </div>
        {persona.suggestedQuestions.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: "8px", width: "100%", maxWidth: "500px" }}>
            {persona.suggestedQuestions.map((q, i) => (
              <button key={i} onClick={() => handleSend(q)}
                style={{ display: "flex", alignItems: "center", gap: "12px", padding: "12px 16px", borderRadius: "12px", border: `1px solid ${dark ? "#1f2937" : "#e5e7eb"}`, background: dark ? "#0f0f18" : "#fafafa", color: dark ? "#9ca3af" : "#6b7280", fontSize: "14px", cursor: "pointer", transition: "all 0.15s", fontFamily: "inherit", textAlign: "left" }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = persona.accentColor; e.currentTarget.style.color = persona.accentColor; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = dark ? "#1f2937" : "#e5e7eb"; e.currentTarget.style.color = dark ? "#9ca3af" : "#6b7280"; }}>
                <span style={{ fontSize: "14px", opacity: 0.4 }}>◇</span>
                <span>{q}</span>
                <span style={{ marginLeft: "auto", opacity: 0.3 }}>→</span>
              </button>
            ))}
          </div>
        )}
        {inputBar}
      </main>
    );
  }

  return (
    <main style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", background: dark ? "#0a0a0f" : "#ffffff" }}>
      <div style={{ flex: 1, overflowY: "auto" }}>
        <div style={{ maxWidth: "720px", margin: "0 auto", padding: "32px 24px 16px", display: "flex", flexDirection: "column", gap: "28px" }}>
          {session.messages.map((msg, i) => (
            <Message
              key={msg.id}
              message={msg}
              dark={dark}
              persona={persona}
              isStreaming={msg.id === streamingId}
              previousMessage={i > 0 ? session.messages[i - 1] : undefined}
              onReact={(id, r) => onReact(id, r, msg.content)}
            />
          ))}
          <div ref={bottomRef} />
        </div>
      </div>
      <div style={{ borderTop: `1px solid ${dark ? "#1a1a2e" : "#f3f4f6"}`, padding: "16px 24px 20px", background: dark ? "#0a0a0f" : "#ffffff", display: "flex", justifyContent: "center" }}>
        {inputBar}
      </div>
    </main>
  );
}
