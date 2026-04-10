import { useState, useEffect, useCallback } from "react";
import { AdminLayout } from "../components/AdminLayout";
import { AdminLogin } from "../components/AdminLogin";
import { useAdminAuth } from "../hooks/useAdminAuth";

const INGEST_SECRET = import.meta.env.VITE_INGEST_SECRET ?? "";

interface FeedbackEntry {
  messageId: string;
  sessionId: string;
  reaction: "up" | "down";
  query: string;
  answer: string;
  createdAt: string;
}

function useThemeDetect() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  useEffect(() => {
    const obs = new MutationObserver(() => setDark(document.documentElement.classList.contains("dark")));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);
  return dark;
}

export function AdminFeedbackPage() {
  const { authed, login } = useAdminAuth();
  const dark = useThemeDetect();
  const [feedback, setFeedback] = useState<FeedbackEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<"all" | "up" | "down">("all");
  const [expanded, setExpanded] = useState<string | null>(null);

  const border = dark ? "#1f2937" : "#e5e7eb";
  const text = dark ? "#f3f4f6" : "#111827";
  const muted = dark ? "#6b7280" : "#9ca3af";
  const surface = dark ? "#111118" : "#f9fafb";

  const fetchFeedback = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/feedback", {
        headers: { "x-ingest-secret": INGEST_SECRET },
      });
      const data = await res.json();
      setFeedback(data.feedback ?? []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (authed) fetchFeedback(); }, [authed, fetchFeedback]);

  const filtered = filter === "all" ? feedback : feedback.filter(f => f.reaction === filter);
  const upCount = feedback.filter(f => f.reaction === "up").length;
  const downCount = feedback.filter(f => f.reaction === "down").length;
  const score = feedback.length > 0 ? Math.round((upCount / feedback.length) * 100) : null;

  if (!authed) return <AdminLogin dark={dark} onLogin={login} />;

  return (
    <AdminLayout dark={dark}>
      <div style={{ height: "100%", display: "flex", flexDirection: "column", overflow: "hidden" }}>

        <div style={{ padding: "16px 24px", borderBottom: `1px solid ${border}`, flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px" }}>
            <div>
              <span style={{ fontSize: "16px", fontWeight: 700, color: text }}>Feedback</span>
              <p style={{ margin: "4px 0 0", fontSize: "12px", color: muted }}>
                User reactions on AI responses — use this to identify gaps in your knowledge base
              </p>
            </div>
            <button onClick={fetchFeedback} style={{ background: "#3b82f6", color: "white", border: "none", borderRadius: "8px", padding: "7px 14px", fontSize: "13px", fontWeight: 600, cursor: "pointer", fontFamily: "inherit", flexShrink: 0 }}>
              Refresh
            </button>
          </div>

          {feedback.length > 0 && (
            <div style={{ display: "flex", gap: "12px", marginTop: "16px" }}>
              {[
                { label: "Total reactions", value: feedback.length, color: text },
                { label: "Helpful", value: upCount, color: "#22c55e", emoji: "👍" },
                { label: "Unhelpful", value: downCount, color: "#ef4444", emoji: "👎" },
                { label: "Satisfaction", value: score !== null ? `${score}%` : "—", color: score !== null ? (score >= 70 ? "#22c55e" : score >= 40 ? "#f59e0b" : "#ef4444") : muted },
              ].map(stat => (
                <div key={stat.label} style={{ padding: "12px 16px", borderRadius: "10px", background: surface, border: `1px solid ${border}`, display: "flex", flexDirection: "column", gap: "2px", minWidth: "100px" }}>
                  <span style={{ fontSize: "11px", color: muted, textTransform: "uppercase", letterSpacing: "0.05em" }}>{stat.label}</span>
                  <span style={{ fontSize: "20px", fontWeight: 700, color: stat.color }}>{stat.emoji ? `${stat.emoji} ` : ""}{stat.value}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ padding: "12px 24px", borderBottom: `1px solid ${border}`, display: "flex", gap: "6px", flexShrink: 0 }}>
          {(["all", "up", "down"] as const).map(f => (
            <button key={f} onClick={() => setFilter(f)}
              style={{ padding: "5px 14px", borderRadius: "20px", border: `1px solid ${filter === f ? "#3b82f6" : border}`, background: filter === f ? (dark ? "#0f1a2e" : "#eff6ff") : "none", color: filter === f ? "#3b82f6" : muted, fontSize: "12px", fontWeight: filter === f ? 600 : 400, cursor: "pointer", fontFamily: "inherit", transition: "all 0.15s" }}>
              {f === "all" ? `All (${feedback.length})` : f === "up" ? `👍 Helpful (${upCount})` : `👎 Unhelpful (${downCount})`}
            </button>
          ))}
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: "16px 24px", display: "flex", flexDirection: "column", gap: "8px" }}>
          {loading && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "200px", gap: "10px" }}>
              <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#3b82f6", animation: "pulse 1s infinite" }} />
              <span style={{ fontSize: "13px", color: muted }}>Loading feedback...</span>
            </div>
          )}
          {!loading && filtered.length === 0 && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "300px", gap: "12px", textAlign: "center" }}>
              <span style={{ fontSize: "28px", opacity: 0.2 }}>💬</span>
              <p style={{ margin: 0, fontSize: "14px", fontWeight: 600, color: text }}>No feedback yet</p>
              <p style={{ margin: 0, fontSize: "13px", color: muted, maxWidth: "300px" }}>
                Users can react to AI responses with 👍 or 👎 in the chat. Those reactions appear here.
              </p>
            </div>
          )}
          {!loading && filtered.map((entry, i) => {
            const isExpanded = expanded === entry.messageId;
            return (
              <div key={entry.messageId} style={{ border: `1px solid ${border}`, borderRadius: "12px", overflow: "hidden", transition: "box-shadow 0.15s" }}>
                <div style={{ padding: "12px 16px", background: surface, display: "flex", alignItems: "flex-start", gap: "12px" }}>
                  <div style={{ width: "28px", height: "28px", borderRadius: "8px", background: entry.reaction === "up" ? (dark ? "#0a2a1a" : "#f0fdf4") : (dark ? "#1a0a0a" : "#fef2f2"), border: `1px solid ${entry.reaction === "up" ? (dark ? "#14532d" : "#bbf7d0") : (dark ? "#7f1d1d" : "#fecaca")}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "14px", flexShrink: 0 }}>
                    {entry.reaction === "up" ? "👍" : "👎"}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                      <span style={{ fontSize: "12px", fontWeight: 600, color: entry.reaction === "up" ? "#22c55e" : "#ef4444" }}>
                        {entry.reaction === "up" ? "Marked helpful" : "Marked unhelpful"}
                      </span>
                      <span style={{ fontSize: "11px", color: muted }}>
                        {new Date(entry.createdAt).toLocaleString()}
                      </span>
                      <span style={{ fontSize: "10px", fontFamily: "monospace", color: muted, marginLeft: "auto" }}>
                        {entry.sessionId.slice(0, 12)}...
                      </span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <span style={{ fontSize: "11px", color: muted, flexShrink: 0 }}>Q:</span>
                      <p style={{ margin: 0, fontSize: "13px", color: text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {entry.query || "—"}
                      </p>
                    </div>
                  </div>
                  <button onClick={() => setExpanded(isExpanded ? null : entry.messageId)}
                    style={{ background: "none", border: "none", color: muted, cursor: "pointer", fontSize: "12px", fontFamily: "inherit", flexShrink: 0, padding: "2px 6px" }}>
                    {isExpanded ? "Hide ↑" : "Show ↓"}
                  </button>
                </div>
                {isExpanded && (
                  <div style={{ padding: "12px 16px", borderTop: `1px solid ${border}`, background: dark ? "#0a0a0f" : "#ffffff" }}>
                    <div style={{ marginBottom: "10px" }}>
                      <span style={{ fontSize: "11px", color: muted, textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 600 }}>Query</span>
                      <p style={{ margin: "4px 0 0", fontSize: "13px", color: text, lineHeight: "1.6", padding: "10px 12px", background: surface, borderRadius: "8px", border: `1px solid ${border}` }}>
                        {entry.query || "—"}
                      </p>
                    </div>
                    <div>
                      <span style={{ fontSize: "11px", color: muted, textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 600 }}>AI answer</span>
                      <p style={{ margin: "4px 0 0", fontSize: "13px", color: text, lineHeight: "1.6", padding: "10px 12px", background: surface, borderRadius: "8px", border: `1px solid ${border}`, whiteSpace: "pre-wrap" }}>
                        {entry.answer || "—"}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }`}</style>
    </AdminLayout>
  );
}
