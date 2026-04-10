import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Message as MessageType } from "../types";
import { PersonaConfig } from "../hooks/usePersona";
import hljs from "highlight.js";
import { AvatarImg } from "./AvatarImg";

interface Props {
  message: MessageType;
  dark: boolean;
  persona: PersonaConfig;
  isStreaming?: boolean;
  previousMessage?: MessageType;
  onReact?: (messageId: string, reaction: "up" | "down") => void;
}

function injectHljsTheme(dark: boolean) {
  const id = "hljs-theme";
  const existing = document.getElementById(id);
  const href = dark
    ? "https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github-dark.min.css"
    : "https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github.min.css";
  if (existing) { (existing as HTMLLinkElement).href = href; }
  else { const link = document.createElement("link"); link.id = id; link.rel = "stylesheet"; link.href = href; document.head.appendChild(link); }
}

function CodeBlock({ code, language, dark }: { code: string; language: string; dark: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    injectHljsTheme(dark);
    if (ref.current) {
      ref.current.removeAttribute("data-highlighted");
      if (language && hljs.getLanguage(language)) ref.current.innerHTML = hljs.highlight(code, { language }).value;
      else ref.current.innerHTML = hljs.highlightAuto(code).value;
    }
  }, [code, language, dark]);
  const copy = () => { navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 2000); };
  return (
    <div style={{ borderRadius: "10px", overflow: "hidden", border: `1px solid ${dark ? "#30363d" : "#e1e4e8"}`, margin: "12px 0" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "7px 14px", background: dark ? "#161b22" : "#f6f8fa", borderBottom: `1px solid ${dark ? "#30363d" : "#e1e4e8"}` }}>
        <div style={{ display: "flex", gap: "5px" }}>
          <div style={{ width: "10px", height: "10px", borderRadius: "50%", background: "#ff5f57" }} />
          <div style={{ width: "10px", height: "10px", borderRadius: "50%", background: "#febc2e" }} />
          <div style={{ width: "10px", height: "10px", borderRadius: "50%", background: "#28c840" }} />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          {language && <span style={{ fontSize: "11px", color: dark ? "#8b949e" : "#6e7781", fontFamily: "monospace" }}>{language}</span>}
          <button onClick={copy} style={{ background: "none", border: "none", cursor: "pointer", fontSize: "11px", color: copied ? "#22c55e" : (dark ? "#8b949e" : "#6e7781"), fontFamily: "inherit", padding: 0 }}>
            {copied ? "✓ Copied" : "Copy"}
          </button>
        </div>
      </div>
      <pre style={{ margin: 0, padding: "16px", overflowX: "auto", background: dark ? "#0d1117" : "#f6f8fa", lineHeight: "1.6" }}>
        <code ref={ref} style={{ fontFamily: "'Fira Code', Consolas, monospace", fontSize: "13px", background: "none" }}>{code}</code>
      </pre>
    </div>
  );
}

function ReactionBar({ messageId, dark, reaction, onReact, accentColor }: { messageId: string; dark: boolean; reaction: "up" | "down" | null; onReact: (id: string, r: "up" | "down") => void; accentColor: string }) {
  const [copied, setCopied] = useState(false);
  const copyMessage = () => {
    const el = document.getElementById(`msg-${messageId}`);
    if (el) { navigator.clipboard.writeText(el.innerText); setCopied(true); setTimeout(() => setCopied(false), 2000); }
  };
  const btn = (emoji: string, r: "up" | "down", activeColor: string) => {
    const active = reaction === r;
    return (
      <button onClick={() => onReact(messageId, r)}
        style={{ background: "none", border: `1px solid ${active ? activeColor : "transparent"}`, borderRadius: "6px", padding: "3px 7px", fontSize: "13px", cursor: "pointer", color: active ? activeColor : (dark ? "#4b5563" : "#d1d5db"), transition: "all 0.15s", lineHeight: 1 }}
        onMouseEnter={e => { if (!active) { e.currentTarget.style.color = dark ? "#9ca3af" : "#6b7280"; e.currentTarget.style.borderColor = dark ? "#374151" : "#e5e7eb"; } }}
        onMouseLeave={e => { if (!active) { e.currentTarget.style.color = dark ? "#4b5563" : "#d1d5db"; e.currentTarget.style.borderColor = "transparent"; } }}>
        {emoji}
      </button>
    );
  };
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "2px", marginTop: "4px" }} className="reaction-bar">
      {btn("👍", "up", "#22c55e")}
      {btn("👎", "down", "#ef4444")}
      <div style={{ width: "1px", height: "14px", background: dark ? "#1f2937" : "#e5e7eb", margin: "0 4px" }} />
      <button onClick={copyMessage}
        style={{ background: "none", border: "1px solid transparent", borderRadius: "6px", padding: "3px 7px", fontSize: "11px", cursor: "pointer", color: copied ? "#22c55e" : (dark ? "#4b5563" : "#d1d5db"), fontFamily: "inherit", transition: "all 0.15s" }}
        onMouseEnter={e => { e.currentTarget.style.color = dark ? "#9ca3af" : "#6b7280"; e.currentTarget.style.borderColor = dark ? "#374151" : "#e5e7eb"; }}
        onMouseLeave={e => { if (!copied) { e.currentTarget.style.color = dark ? "#4b5563" : "#d1d5db"; e.currentTarget.style.borderColor = "transparent"; } }}>
        {copied ? "✓ Copied" : "Copy"}
      </button>
      {reaction && <span style={{ fontSize: "11px", color: reaction === "up" ? "#22c55e" : "#ef4444", marginLeft: "4px" }}>{reaction === "up" ? "Helpful" : "Not helpful"}</span>}
    </div>
  );
}

export function Message({ message, dark, persona, isStreaming, onReact }: Props) {
  const isUser = message.role === "user";
  const [reaction, setReaction] = useState<"up" | "down" | null>(null);
  useEffect(() => { injectHljsTheme(dark); }, [dark]);
  const handleReact = (id: string, r: "up" | "down") => {
    const newReaction = reaction === r ? null : r;
    setReaction(newReaction);
    if (newReaction && onReact) onReact(id, newReaction);
  };

  if (isUser) {
    return (
      <div style={{ display: "flex", justifyContent: "flex-end", paddingLeft: "80px" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "4px" }}>
          <div style={{ padding: "10px 16px", borderRadius: "18px 18px 4px 18px", fontSize: "15px", lineHeight: "1.65", background: persona.accentColor, color: "#ffffff", wordBreak: "break-word" }}>
            <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{message.content}</p>
          </div>
          <span style={{ fontSize: "11px", color: dark ? "#4b5563" : "#9ca3af", paddingRight: "4px" }}>
            {message.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", gap: "12px", paddingRight: "80px" }} className="group">
      <AvatarImg persona={persona} size={36} radius="50%" />
      <div style={{ display: "flex", flexDirection: "column", gap: "4px", flex: 1, minWidth: 0 }}>
        <span style={{ fontSize: "13px", fontWeight: 600, color: dark ? "#f3f4f6" : "#111827" }}>{persona.name}</span>
        <div id={`msg-${message.id}`} style={{ fontSize: "15px", lineHeight: "1.7", color: dark ? "#e5e7eb" : "#1f2937", wordBreak: "break-word" }}>
          {message.content === "" && isStreaming ? (
            <div style={{ display: "flex", gap: "5px", alignItems: "center", padding: "4px 0" }}>
              {[0, 150, 300].map(delay => (
                <span key={delay} style={{ width: "7px", height: "7px", borderRadius: "50%", background: dark ? "#374151" : "#d1d5db", display: "inline-block", animation: `bounce 1.2s ${delay}ms infinite` }} />
              ))}
            </div>
          ) : (
            <>
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
                code({ className, children }) {
                  const language = className?.replace("language-", "") ?? "";
                  const code = String(children).replace(/\n$/, "");
                  const isBlock = className?.includes("language-") || code.includes("\n");
                  if (isBlock) return <CodeBlock code={code} language={language} dark={dark} />;
                  return <code style={{ background: dark ? "#1f2937" : "#f3f4f6", border: `1px solid ${dark ? "#374151" : "#e5e7eb"}`, borderRadius: "4px", padding: "2px 6px", fontSize: "13px", fontFamily: "Consolas, monospace", color: dark ? "#e2e8f0" : "#1f2937" }}>{children}</code>;
                },
                p: ({ children }) => <p style={{ margin: "0 0 10px" }}>{children}</p>,
                h1: ({ children }) => <h1 style={{ fontSize: "19px", fontWeight: 700, margin: "16px 0 8px", color: dark ? "#f9fafb" : "#111827" }}>{children}</h1>,
                h2: ({ children }) => <h2 style={{ fontSize: "16px", fontWeight: 600, margin: "14px 0 6px", color: dark ? "#f9fafb" : "#111827" }}>{children}</h2>,
                h3: ({ children }) => <h3 style={{ fontSize: "15px", fontWeight: 600, margin: "12px 0 4px", color: dark ? "#f9fafb" : "#111827" }}>{children}</h3>,
                ul: ({ children }) => <ul style={{ margin: "6px 0 10px", paddingLeft: "20px", display: "flex", flexDirection: "column", gap: "3px" }}>{children}</ul>,
                ol: ({ children }) => <ol style={{ margin: "6px 0 10px", paddingLeft: "20px", display: "flex", flexDirection: "column", gap: "3px" }}>{children}</ol>,
                li: ({ children }) => <li style={{ lineHeight: "1.65" }}>{children}</li>,
                blockquote: ({ children }) => <blockquote style={{ borderLeft: `3px solid ${dark ? "#374151" : "#d1d5db"}`, margin: "10px 0", paddingLeft: "14px", color: dark ? "#9ca3af" : "#6b7280", fontStyle: "italic" }}>{children}</blockquote>,
                table: ({ children }) => <div style={{ overflowX: "auto", margin: "10px 0" }}><table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px" }}>{children}</table></div>,
                th: ({ children }) => <th style={{ padding: "8px 12px", textAlign: "left", fontWeight: 600, background: dark ? "#1f2937" : "#f9fafb", borderBottom: `1px solid ${dark ? "#374151" : "#e5e7eb"}`, color: dark ? "#f3f4f6" : "#111827" }}>{children}</th>,
                td: ({ children }) => <td style={{ padding: "8px 12px", borderBottom: `1px solid ${dark ? "#1f2937" : "#f3f4f6"}`, color: dark ? "#e5e7eb" : "#374151" }}>{children}</td>,
                strong: ({ children }) => <strong style={{ fontWeight: 600, color: dark ? "#f9fafb" : "#111827" }}>{children}</strong>,
                a: ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer" style={{ color: persona.accentColor, textDecoration: "none" }} onMouseEnter={e => e.currentTarget.style.textDecoration = "underline"} onMouseLeave={e => e.currentTarget.style.textDecoration = "none"}>{children}</a>,
                hr: () => <hr style={{ border: "none", borderTop: `1px solid ${dark ? "#1f2937" : "#e5e7eb"}`, margin: "14px 0" }} />,
              }}>
                {message.content}
              </ReactMarkdown>
              {isStreaming && (
                <span style={{ display: "inline-block", width: "2px", height: "16px", background: persona.accentColor, marginLeft: "2px", verticalAlign: "text-bottom", animation: "blink 1s step-end infinite" }} />
              )}
            </>
          )}
        </div>
        {!isStreaming && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <ReactionBar messageId={message.id} dark={dark} reaction={reaction} onReact={handleReact} accentColor={persona.accentColor} />
            <span style={{ fontSize: "11px", color: dark ? "#4b5563" : "#9ca3af" }}>
              {message.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
          </div>
        )}
      </div>
      <style>{`
        .reaction-bar button{opacity:0.4}
        .group:hover .reaction-bar button{opacity:1}
        @keyframes bounce{0%,80%,100%{transform:translateY(0)}40%{transform:translateY(-5px)}}
        @keyframes blink{0%,100%{opacity:1}50%{opacity:0}}
      `}</style>
    </div>
  );
}
