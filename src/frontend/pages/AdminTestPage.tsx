import { useState, useEffect, useRef } from "react";
import { AdminLayout } from "../components/AdminLayout";
import { AdminLogin } from "../components/AdminLogin";
import { useAdminAuth } from "../hooks/useAdminAuth";
import hljs from "highlight.js";

const INGEST_SECRET = import.meta.env.VITE_INGEST_SECRET ?? "";

interface RetrievalResult {
  chunk_id: string;
  source: string;
  content: string;
  score: number;
}

interface TestResponse {
  results: RetrievalResult[];
  model: string;
  collection: string;
  elapsed: number;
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

function ScoreBar({ score, dark }: { score: number; dark: boolean }) {
  const pct = Math.round(score * 100);
  const color = pct >= 80 ? "#22c55e" : pct >= 60 ? "#f59e0b" : "#ef4444";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
      <div style={{ flex: 1, height: "4px", borderRadius: "4px", background: dark ? "#1f2937" : "#f3f4f6", overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${pct}%`, background: color, borderRadius: "4px", transition: "width 0.5s ease" }} />
      </div>
      <span style={{ fontSize: "12px", fontWeight: 600, color, minWidth: "38px", textAlign: "right" }}>
        {score.toFixed(4)}
      </span>
    </div>
  );
}

function CodeBlock({ content, dark }: { content: string; dark: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const isCode = content.includes("```") || content.includes("function ") || content.includes("const ") || content.includes("import ") || content.includes("def ") || content.includes("class ");

  useEffect(() => {
    if (ref.current && isCode) {
      hljs.highlightElement(ref.current);
    }
  }, [content, isCode]);

  if (isCode) {
    const codeContent = content.replace(/```\w*\n?/g, "").replace(/```/g, "");
    return (
      <div style={{ borderRadius: "8px", overflow: "hidden", border: `1px solid ${dark ? "#30363d" : "#e1e4e8"}`, margin: "8px 0" }}>
        <div style={{ padding: "6px 14px", background: dark ? "#161b22" : "#f6f8fa", borderBottom: `1px solid ${dark ? "#30363d" : "#e1e4e8"}`, display: "flex", alignItems: "center", gap: "6px" }}>
          <div style={{ display: "flex", gap: "5px" }}>
            <div style={{ width: "10px", height: "10px", borderRadius: "50%", background: "#ff5f57" }} />
            <div style={{ width: "10px", height: "10px", borderRadius: "50%", background: "#febc2e" }} />
            <div style={{ width: "10px", height: "10px", borderRadius: "50%", background: "#28c840" }} />
          </div>
          <span style={{ fontSize: "11px", color: dark ? "#8b949e" : "#6e7781", fontFamily: "monospace", marginLeft: "6px" }}>code</span>
        </div>
        <pre style={{ margin: 0, padding: "14px", background: dark ? "#0d1117" : "#f6f8fa", overflowX: "auto" }}>
          <code ref={ref} style={{ fontFamily: "'Fira Code', 'Cascadia Code', Consolas, monospace", fontSize: "12px", lineHeight: "1.6" }}>
            {codeContent}
          </code>
        </pre>
      </div>
    );
  }

  return (
    <p style={{ margin: 0, fontSize: "13px", lineHeight: "1.65", color: dark ? "#e5e7eb" : "#374151", whiteSpace: "pre-wrap" }}>
      {content}
    </p>
  );
}

export function AdminTestPage() {
  const { authed, login } = useAdminAuth();
  const dark = useThemeDetect();
  const [query, setQuery] = useState("");
  const [topK, setTopK] = useState(5);
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<TestResponse | null>(null);
  const [error, setError] = useState("");
  const [history, setHistory] = useState<{ query: string; count: number; elapsed: number }[]>([]);

  const border = dark ? "#1f2937" : "#e5e7eb";
  const text = dark ? "#f3f4f6" : "#111827";
  const muted = dark ? "#6b7280" : "#9ca3af";
  const surface = dark ? "#111118" : "#f9fafb";

  const handleTest = async () => {
    if (!query.trim() || loading) return;
    setLoading(true);
    setError("");
    setResponse(null);
    const start = Date.now();
    try {
      const res = await fetch("/api/admin/test-retrieval", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-ingest-secret": INGEST_SECRET },
        body: JSON.stringify({ query: query.trim(), topK }),
      });
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      const elapsed = Date.now() - start;
      setResponse({ ...data, elapsed });
      setHistory(prev => [{ query: query.trim(), count: data.results.length, elapsed }, ...prev.slice(0, 9)]);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleTest(); }
  };

  if (!authed) return <AdminLogin dark={dark} onLogin={login} />;

  return (
    <AdminLayout dark={dark}>
      <div style={{ height: "100%", display: "flex", overflow: "hidden" }}>

        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          <div style={{ padding: "20px 24px", borderBottom: `1px solid ${border}`, flexShrink: 0 }}>
            <div style={{ marginBottom: "14px" }}>
              <span style={{ fontSize: "16px", fontWeight: 700, color: text }}>Test retrieval</span>
              <p style={{ margin: "4px 0 0", fontSize: "12px", color: muted }}>
                Send a query to the vector database and inspect which chunks are retrieved — exactly what the AI agent sees when answering questions.
              </p>
            </div>
            <div style={{ display: "flex", gap: "8px", alignItems: "flex-end" }}>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: "11px", color: muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: "6px" }}>
                  Query
                </label>
                <textarea
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Enter a query to test retrieval... (Enter to search)"
                  rows={2}
                  style={{ width: "100%", resize: "none", background: surface, border: `1px solid ${border}`, borderRadius: "10px", padding: "10px 14px", fontSize: "14px", color: text, outline: "none", fontFamily: "inherit", lineHeight: "1.5", boxSizing: "border-box" }}
                  onFocus={e => e.currentTarget.style.borderColor = "#3b82f6"}
                  onBlur={e => e.currentTarget.style.borderColor = border}
                />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <label style={{ fontSize: "11px", color: muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>Top K</label>
                <select value={topK} onChange={e => setTopK(Number(e.target.value))}
                  style={{ background: surface, border: `1px solid ${border}`, borderRadius: "10px", padding: "10px 12px", fontSize: "14px", color: text, outline: "none", fontFamily: "inherit", cursor: "pointer" }}>
                  {[1, 3, 5, 10, 15, 20].map(k => <option key={k} value={k}>{k} results</option>)}
                </select>
              </div>
              <button
                onClick={handleTest}
                disabled={!query.trim() || loading}
                style={{ background: !query.trim() || loading ? (dark ? "#1f2937" : "#f3f4f6") : "#3b82f6", color: !query.trim() || loading ? muted : "white", border: "none", borderRadius: "10px", padding: "10px 20px", fontSize: "14px", fontWeight: 600, cursor: !query.trim() || loading ? "not-allowed" : "pointer", fontFamily: "inherit", whiteSpace: "nowrap", alignSelf: "flex-end" }}
              >
                {loading ? "Searching..." : "Search →"}
              </button>
            </div>
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: "20px 24px" }}>
            {loading && (
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#3b82f6", animation: "pulse 1s infinite" }} />
                  <span style={{ fontSize: "13px", color: muted }}>Embedding query and searching vector database...</span>
                </div>
                {[1, 2, 3].map(i => (
                  <div key={i} style={{ height: "100px", borderRadius: "12px", background: surface, border: `1px solid ${border}`, animation: "pulse 1.5s infinite" }} />
                ))}
              </div>
            )}

            {error && (
              <div style={{ padding: "16px 20px", borderRadius: "12px", background: dark ? "#1a0a0a" : "#fef2f2", border: `1px solid ${dark ? "#7f1d1d" : "#fecaca"}` }}>
                <p style={{ margin: "0 0 4px", fontSize: "13px", fontWeight: 600, color: "#ef4444" }}>Retrieval failed</p>
                <p style={{ margin: 0, fontSize: "12px", color: "#ef4444", opacity: 0.8 }}>{error}</p>
              </div>
            )}

            {response && !loading && (
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "16px", padding: "12px 16px", borderRadius: "10px", background: surface, border: `1px solid ${border}` }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "11px", color: muted, textTransform: "uppercase", letterSpacing: "0.05em" }}>Results</span>
                    <span style={{ fontSize: "18px", fontWeight: 700, color: "#3b82f6" }}>{response.results.length}</span>
                  </div>
                  <div style={{ width: "1px", height: "36px", background: border }} />
                  <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "11px", color: muted, textTransform: "uppercase", letterSpacing: "0.05em" }}>Latency</span>
                    <span style={{ fontSize: "18px", fontWeight: 700, color: text }}>{response.elapsed}ms</span>
                  </div>
                  <div style={{ width: "1px", height: "36px", background: border }} />
                  <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "11px", color: muted, textTransform: "uppercase", letterSpacing: "0.05em" }}>Model</span>
                    <span style={{ fontSize: "12px", fontWeight: 600, color: text, fontFamily: "monospace" }}>{response.model}</span>
                  </div>
                  <div style={{ width: "1px", height: "36px", background: border }} />
                  <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "11px", color: muted, textTransform: "uppercase", letterSpacing: "0.05em" }}>Collection</span>
                    <span style={{ fontSize: "12px", fontWeight: 600, color: text, fontFamily: "monospace" }}>{response.collection}</span>
                  </div>
                  <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: "6px" }}>
                    <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#22c55e" }} />
                    <span style={{ fontSize: "12px", color: "#22c55e", fontWeight: 600 }}>Retrieval working</span>
                  </div>
                </div>

                {response.results.length === 0 && (
                  <div style={{ padding: "40px", textAlign: "center", color: muted, fontSize: "14px" }}>
                    No chunks retrieved. Try a different query or check that documents are ingested.
                  </div>
                )}

                {response.results.map((result, i) => (
                  <div key={result.chunk_id} style={{ border: `1px solid ${border}`, borderRadius: "14px", overflow: "hidden" }}>
                    <div style={{ padding: "12px 16px", background: surface, borderBottom: `1px solid ${border}`, display: "flex", alignItems: "center", gap: "10px" }}>
                      <div style={{ width: "22px", height: "22px", borderRadius: "50%", background: "linear-gradient(135deg,#3b82f6,#8b5cf6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "11px", fontWeight: 700, color: "white", flexShrink: 0 }}>
                        {i + 1}
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "1px", flex: 1 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <span style={{ fontSize: "13px", fontWeight: 600, color: "#3b82f6" }}>{result.source}</span>
                          <span style={{ fontSize: "10px", color: muted, fontFamily: "monospace", padding: "1px 6px", background: dark ? "#1f2937" : "#f3f4f6", borderRadius: "4px" }}>
                            {result.chunk_id.slice(0, 24)}...
                          </span>
                        </div>
                        <div style={{ width: "200px" }}>
                          <ScoreBar score={result.score} dark={dark} />
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: "6px" }}>
                        <span style={{ fontSize: "11px", padding: "3px 8px", borderRadius: "6px", background: i === 0 ? (dark ? "#0f2a14" : "#f0fdf4") : (dark ? "#1f2937" : "#f3f4f6"), color: i === 0 ? "#22c55e" : muted, fontWeight: 600 }}>
                          {i === 0 ? "Best match" : `#${i + 1}`}
                        </span>
                      </div>
                    </div>
                    <div style={{ padding: "16px", background: dark ? "#0a0a0f" : "#ffffff" }}>
                      <CodeBlock content={result.content} dark={dark} />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {!loading && !response && !error && (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "300px", gap: "12px", textAlign: "center" }}>
                <span style={{ fontSize: "32px", opacity: 0.2 }}>◎</span>
                <p style={{ margin: 0, fontSize: "15px", fontWeight: 600, color: text }}>Test your retrieval pipeline</p>
                <p style={{ margin: 0, fontSize: "13px", color: muted, maxWidth: "360px", lineHeight: "1.6" }}>
                  Enter any query above to see exactly which chunks the AI agent would retrieve. This is the same process that runs on every user message.
                </p>
                <div style={{ marginTop: "8px", display: "flex", gap: "8px", flexWrap: "wrap", justifyContent: "center" }}>
                  {["What topics are covered?", "How does authentication work?", "Explain the main concepts"].map(s => (
                    <button key={s} onClick={() => setQuery(s)}
                      style={{ padding: "6px 12px", borderRadius: "20px", border: `1px solid ${border}`, background: surface, color: muted, fontSize: "12px", cursor: "pointer", fontFamily: "inherit" }}
                      onMouseEnter={e => { e.currentTarget.style.borderColor = "#3b82f6"; e.currentTarget.style.color = "#3b82f6"; }}
                      onMouseLeave={e => { e.currentTarget.style.borderColor = border; e.currentTarget.style.color = muted; }}
                    >{s}</button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div style={{ width: "260px", flexShrink: 0, borderLeft: `1px solid ${border}`, display: "flex", flexDirection: "column", background: surface, overflow: "hidden" }}>
          <div style={{ padding: "14px 16px", borderBottom: `1px solid ${border}` }}>
            <span style={{ fontSize: "12px", fontWeight: 600, color: text }}>Query history</span>
            <p style={{ margin: "2px 0 0", fontSize: "11px", color: muted }}>Last 10 searches this session</p>
          </div>
          <div style={{ flex: 1, overflowY: "auto", padding: "8px" }}>
            {history.length === 0 && (
              <p style={{ textAlign: "center", fontSize: "12px", color: muted, marginTop: "20px" }}>No searches yet</p>
            )}
            {history.map((h, i) => (
              <button
                key={i}
                onClick={() => setQuery(h.query)}
                style={{ width: "100%", textAlign: "left", padding: "8px 10px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", display: "flex", flexDirection: "column", gap: "3px", transition: "background 0.15s", fontFamily: "inherit" }}
                onMouseEnter={e => e.currentTarget.style.background = dark ? "#1f2937" : "#f3f4f6"}
                onMouseLeave={e => e.currentTarget.style.background = "none"}
              >
                <span style={{ fontSize: "12px", color: text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "block" }}>
                  {h.query}
                </span>
                <div style={{ display: "flex", gap: "8px" }}>
                  <span style={{ fontSize: "10px", color: "#22c55e" }}>{h.count} results</span>
                  <span style={{ fontSize: "10px", color: muted }}>{h.elapsed}ms</span>
                </div>
              </button>
            ))}
          </div>

          <div style={{ padding: "14px 16px", borderTop: `1px solid ${border}` }}>
            <p style={{ margin: "0 0 8px", fontSize: "11px", fontWeight: 600, color: text }}>How scores work</p>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              {[{ color: "#22c55e", label: "≥ 0.80", desc: "Excellent match" }, { color: "#f59e0b", label: "0.60–0.79", desc: "Moderate match" }, { color: "#ef4444", label: "< 0.60", desc: "Weak match" }].map(item => (
                <div key={item.label} style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: item.color, flexShrink: 0 }} />
                  <span style={{ fontSize: "11px", color: text, fontFamily: "monospace" }}>{item.label}</span>
                  <span style={{ fontSize: "11px", color: muted }}>{item.desc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <style>{`
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
        .hljs { background: transparent !important; }
      `}</style>
    </AdminLayout>
  );
}
