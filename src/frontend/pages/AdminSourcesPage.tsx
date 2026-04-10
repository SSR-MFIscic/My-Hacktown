import { useState, useEffect, useCallback, useRef } from "react";
import { AdminLayout } from "../components/AdminLayout";
import { AdminLogin } from "../components/AdminLogin";
import { useAdminAuth } from "../hooks/useAdminAuth";

const INGEST_SECRET = import.meta.env.VITE_INGEST_SECRET ?? "";

interface LogEntry { id: string; message: string; type: string; time: string; }
interface Source { id: string; type: string; url?: string; notionPageId?: string; label: string; lastCrawled?: string; chunkCount?: number; schedule?: string; }

function useThemeDetect() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  useEffect(() => {
    const obs = new MutationObserver(() => setDark(document.documentElement.classList.contains("dark")));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);
  return dark;
}

function LogPane({ logs, dark, onClear }: { logs: LogEntry[]; dark: boolean; onClear: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.scrollIntoView({ behavior: "smooth" }); }, [logs]);
  const border = dark ? "#1f2937" : "#e5e7eb";
  const text = dark ? "#f3f4f6" : "#111827";
  const muted = dark ? "#6b7280" : "#9ca3af";
  const surface = dark ? "#111118" : "#f9fafb";
  return (
    <div style={{ width: "280px", flexShrink: 0, borderLeft: `1px solid ${border}`, display: "flex", flexDirection: "column", background: surface }}>
      <div style={{ padding: "10px 14px", borderBottom: `1px solid ${border}`, display: "flex", alignItems: "center", gap: "8px" }}>
        <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#22c55e" }} />
        <span style={{ fontSize: "12px", fontWeight: 600, color: text }}>Activity</span>
        <button onClick={onClear} style={{ marginLeft: "auto", background: "none", border: "none", fontSize: "11px", color: muted, cursor: "pointer", fontFamily: "inherit" }}>Clear</button>
      </div>
      <div style={{ flex: 1, overflowY: "auto", padding: "8px", fontFamily: "monospace" }}>
        {logs.length === 0 && <p style={{ textAlign: "center", fontSize: "12px", color: muted, marginTop: "16px" }}>No activity yet</p>}
        {logs.map(log => (
          <div key={log.id} style={{ display: "flex", gap: "6px", padding: "4px 6px", borderRadius: "4px", marginBottom: "1px" }}>
            <span style={{ fontSize: "10px", color: muted, whiteSpace: "nowrap", marginTop: "1px" }}>{log.time}</span>
            <span style={{ fontSize: "11px", lineHeight: "1.5", color: log.type === "success" ? "#22c55e" : log.type === "error" ? "#ef4444" : log.type === "system" ? "#8b5cf6" : muted }}>
              {log.type === "success" ? "✓ " : log.type === "error" ? "✕ " : "· "}{log.message}
            </span>
          </div>
        ))}
        <div ref={ref} />
      </div>
    </div>
  );
}

function ProgressBar({ pct, dark }: { pct: number; dark: boolean }) {
  return (
    <div style={{ height: "4px", borderRadius: "4px", background: dark ? "#1f2937" : "#f3f4f6", overflow: "hidden" }}>
      <div style={{ height: "100%", borderRadius: "4px", background: "linear-gradient(90deg,#3b82f6,#8b5cf6)", width: `${pct}%`, transition: "width 0.4s ease" }} />
    </div>
  );
}

export function AdminSourcesPage() {
  const { authed, login } = useAdminAuth();
  const dark = useThemeDetect();
  const [tab, setTab] = useState<"url" | "pdf" | "notion">("url");
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [pct, setPct] = useState(0);
  const [status, setStatus] = useState<"idle" | "processing" | "done" | "error">("idle");
  const [sources, setSources] = useState<Source[]>([]);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const pdfRef = useRef<HTMLInputElement>(null);

  const [urlForm, setUrlForm] = useState({ url: "", label: "", maxPages: 10, maxDepth: 2 });
  const [notionForm, setNotionForm] = useState({ token: "", pageId: "", label: "" });
  const [pdfFiles, setPdfFiles] = useState<File[]>([]);

  const border = dark ? "#1f2937" : "#e5e7eb";
  const text = dark ? "#f3f4f6" : "#111827";
  const muted = dark ? "#6b7280" : "#9ca3af";
  const surface = dark ? "#111118" : "#f9fafb";
  const surface2 = dark ? "#1a1a28" : "#f3f4f6";

  const addLog = useCallback((message: string, type = "info") => {
    setLogs(prev => [...prev, { id: Math.random().toString(36).slice(2) + Date.now().toString(36), message, type, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) }]);
  }, []);

  const fetchSources = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/sources", { headers: { "x-ingest-secret": INGEST_SECRET } });
      const data = await res.json();
      setSources(data.sources ?? []);
    } catch { }
  }, []);

  useEffect(() => { if (authed) fetchSources(); }, [authed, fetchSources]);

  const streamProcess = async (url: string, options: RequestInit) => {
    setStatus("processing"); setPct(0);
    addLog("Starting...", "system");
    try {
      const res = await fetch(url, options);
      const reader = res.body!.getReader();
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
          if (event === "log") addLog(data.message, data.type);
          if (event === "progress") setPct(data.pct);
          if (event === "done") { setStatus("done"); fetchSources(); }
          if (event === "error") { setStatus("error"); addLog(`Error: ${data.message}`, "error"); }
        }
      }
    } catch (err: any) {
      setStatus("error"); addLog(`Failed: ${err.message}`, "error");
    }
  };

  const handleUrlScrape = () => {
    if (!urlForm.url.trim()) return;
    streamProcess("/api/admin/scrape", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-ingest-secret": INGEST_SECRET },
      body: JSON.stringify(urlForm),
    });
  };

  const handlePdfIngest = () => {
    if (!pdfFiles.length) return;
    const form = new FormData();
    pdfFiles.forEach(f => form.append("files", f));
    streamProcess("/api/admin/ingest-pdf", {
      method: "POST",
      headers: { "x-ingest-secret": INGEST_SECRET },
      body: form,
    });
  };

  const handleNotionSync = () => {
    if (!notionForm.token || !notionForm.pageId) return;
    streamProcess("/api/admin/notion-sync", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-ingest-secret": INGEST_SECRET },
      body: JSON.stringify(notionForm),
    });
  };

  const handleDeleteSource = async (id: string) => {
    try {
      await fetch(`/api/admin/sources/${id}`, { method: "DELETE", headers: { "x-ingest-secret": INGEST_SECRET } });
      setConfirmDelete(null);
      fetchSources();
    } catch (err: any) { addLog(`Delete failed: ${err.message}`, "error"); }
  };

  const inputStyle: React.CSSProperties = { background: surface, border: `1px solid ${border}`, borderRadius: "8px", padding: "9px 12px", fontSize: "13px", color: text, outline: "none", fontFamily: "inherit", width: "100%", boxSizing: "border-box", transition: "border-color 0.2s" };

  if (!authed) return <AdminLogin dark={dark} onLogin={login} />;

  return (
    <AdminLayout dark={dark}>
      <div style={{ height: "100%", display: "flex", overflow: "hidden" }}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>

          <div style={{ padding: "16px 24px", borderBottom: `1px solid ${border}`, flexShrink: 0 }}>
            <span style={{ fontSize: "16px", fontWeight: 700, color: text }}>Sources</span>
            <p style={{ margin: "4px 0 0", fontSize: "12px", color: muted }}>Scrape websites, ingest PDFs, or sync Notion pages into the knowledge base</p>
          </div>

          <div style={{ display: "flex", gap: "0", padding: "0 24px", borderBottom: `1px solid ${border}`, flexShrink: 0 }}>
            {(["url", "pdf", "notion"] as const).map(t => (
              <button key={t} onClick={() => setTab(t)}
                style={{ padding: "10px 16px", border: "none", borderBottom: `2px solid ${tab === t ? "#3b82f6" : "transparent"}`, background: "none", color: tab === t ? "#3b82f6" : muted, fontSize: "13px", fontWeight: tab === t ? 600 : 400, cursor: "pointer", fontFamily: "inherit", transition: "all 0.15s" }}>
                {t === "url" ? "🌐 URL scraper" : t === "pdf" ? "📄 PDF upload" : "📝 Notion sync"}
              </button>
            ))}
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: "24px", display: "flex", flexDirection: "column", gap: "16px" }}>

            {tab === "url" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "14px", maxWidth: "560px" }}>
                <div>
                  <label style={{ fontSize: "11px", fontWeight: 600, color: muted, textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: "6px" }}>Website URL</label>
                  <input value={urlForm.url} onChange={e => setUrlForm(f => ({ ...f, url: e.target.value }))} placeholder="https://docs.example.com" style={inputStyle}
                    onFocus={e => e.currentTarget.style.borderColor = "#3b82f6"} onBlur={e => e.currentTarget.style.borderColor = border} />
                  <p style={{ margin: "4px 0 0", fontSize: "11px", color: muted }}>The crawler will follow links on the same domain up to the depth you specify.</p>
                </div>
                <div>
                  <label style={{ fontSize: "11px", fontWeight: 600, color: muted, textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: "6px" }}>Label (optional)</label>
                  <input value={urlForm.label} onChange={e => setUrlForm(f => ({ ...f, label: e.target.value }))} placeholder="e.g. Product docs" style={inputStyle}
                    onFocus={e => e.currentTarget.style.borderColor = "#3b82f6"} onBlur={e => e.currentTarget.style.borderColor = border} />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                  <div>
                    <label style={{ fontSize: "11px", fontWeight: 600, color: muted, textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: "6px" }}>Max pages</label>
                    <select value={urlForm.maxPages} onChange={e => setUrlForm(f => ({ ...f, maxPages: Number(e.target.value) }))} style={{ ...inputStyle, cursor: "pointer" }}>
                      {[5, 10, 20, 50, 100].map(v => <option key={v} value={v}>{v} pages</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: "11px", fontWeight: 600, color: muted, textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: "6px" }}>Crawl depth</label>
                    <select value={urlForm.maxDepth} onChange={e => setUrlForm(f => ({ ...f, maxDepth: Number(e.target.value) }))} style={{ ...inputStyle, cursor: "pointer" }}>
                      {[1, 2, 3, 4].map(v => <option key={v} value={v}>Depth {v}</option>)}
                    </select>
                  </div>
                </div>
                <button onClick={handleUrlScrape} disabled={!urlForm.url.trim() || status === "processing"}
                  style={{ background: !urlForm.url.trim() || status === "processing" ? (dark ? "#1f2937" : "#f3f4f6") : "#3b82f6", color: !urlForm.url.trim() || status === "processing" ? muted : "white", border: "none", borderRadius: "10px", padding: "12px", fontSize: "14px", fontWeight: 600, cursor: !urlForm.url.trim() || status === "processing" ? "not-allowed" : "pointer", fontFamily: "inherit" }}>
                  {status === "processing" ? "Crawling..." : "Start crawl →"}
                </button>
              </div>
            )}

            {tab === "pdf" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "14px", maxWidth: "560px" }}>
                <div onClick={() => pdfRef.current?.click()}
                  style={{ border: `2px dashed ${border}`, borderRadius: "12px", padding: "32px", textAlign: "center", cursor: "pointer", background: surface, transition: "all 0.2s" }}
                  onMouseEnter={e => e.currentTarget.style.borderColor = "#3b82f6"}
                  onMouseLeave={e => e.currentTarget.style.borderColor = border}>
                  <input ref={pdfRef} type="file" multiple accept=".pdf" onChange={e => setPdfFiles(prev => [...prev, ...Array.from(e.target.files ?? [])])} style={{ display: "none" }} />
                  <div style={{ fontSize: "24px", marginBottom: "8px", opacity: 0.3 }}>📄</div>
                  <p style={{ margin: "0 0 4px", fontSize: "14px", fontWeight: 600, color: text }}>Click to select PDF files</p>
                  <p style={{ margin: 0, fontSize: "12px", color: muted }}>Multiple files supported · Max 20MB per file</p>
                </div>
                {pdfFiles.length > 0 && (
                  <div style={{ border: `1px solid ${border}`, borderRadius: "10px", overflow: "hidden" }}>
                    {pdfFiles.map((f, i) => (
                      <div key={i} style={{ display: "flex", alignItems: "center", padding: "9px 12px", borderBottom: i < pdfFiles.length - 1 ? `1px solid ${border}` : "none", gap: "10px" }}>
                        <span style={{ fontSize: "13px", opacity: 0.4 }}>📄</span>
                        <span style={{ flex: 1, fontSize: "13px", color: text }}>{f.name}</span>
                        <span style={{ fontSize: "11px", color: muted }}>{(f.size / 1024 / 1024).toFixed(1)} MB</span>
                        <button onClick={() => setPdfFiles(prev => prev.filter((_, idx) => idx !== i))}
                          style={{ background: "none", border: "none", color: muted, cursor: "pointer", fontSize: "16px" }}
                          onMouseEnter={e => e.currentTarget.style.color = "#ef4444"}
                          onMouseLeave={e => e.currentTarget.style.color = muted}>×</button>
                      </div>
                    ))}
                  </div>
                )}
                <button onClick={handlePdfIngest} disabled={!pdfFiles.length || status === "processing"}
                  style={{ background: !pdfFiles.length || status === "processing" ? (dark ? "#1f2937" : "#f3f4f6") : "#3b82f6", color: !pdfFiles.length || status === "processing" ? muted : "white", border: "none", borderRadius: "10px", padding: "12px", fontSize: "14px", fontWeight: 600, cursor: !pdfFiles.length || status === "processing" ? "not-allowed" : "pointer", fontFamily: "inherit" }}>
                  {status === "processing" ? "Processing..." : `Ingest ${pdfFiles.length} PDF${pdfFiles.length !== 1 ? "s" : ""} →`}
                </button>
              </div>
            )}

            {tab === "notion" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "14px", maxWidth: "560px" }}>
                <div style={{ padding: "14px 16px", borderRadius: "10px", background: dark ? "#0f1a2e" : "#eff6ff", border: `1px solid ${dark ? "#1e3a5f" : "#bfdbfe"}` }}>
                  <p style={{ margin: "0 0 6px", fontSize: "12px", fontWeight: 600, color: dark ? "#93c5fd" : "#1d4ed8" }}>Setup required</p>
                  <p style={{ margin: 0, fontSize: "11px", color: dark ? "#60a5fa" : "#2563eb", lineHeight: "1.6" }}>
                    1. Go to notion.so/my-integrations → New integration<br />
                    2. Copy the Internal Integration Token<br />
                    3. Share your page with the integration (open page → ··· → Connections)<br />
                    4. Copy the page ID from the URL (32-char string after the last /)
                  </p>
                </div>
                {[
                  { key: "token", label: "Integration token", placeholder: "secret_xxxxxxxxxxxx", type: "password" },
                  { key: "pageId", label: "Page ID", placeholder: "32-character page ID from URL", type: "text" },
                  { key: "label", label: "Label (optional)", placeholder: "e.g. Product wiki", type: "text" },
                ].map(field => (
                  <div key={field.key}>
                    <label style={{ fontSize: "11px", fontWeight: 600, color: muted, textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: "6px" }}>{field.label}</label>
                    <input
                      type={field.type}
                      value={(notionForm as any)[field.key]}
                      onChange={e => setNotionForm(f => ({ ...f, [field.key]: e.target.value }))}
                      placeholder={field.placeholder}
                      style={inputStyle}
                      onFocus={e => e.currentTarget.style.borderColor = "#3b82f6"}
                      onBlur={e => e.currentTarget.style.borderColor = border}
                    />
                  </div>
                ))}
                <button onClick={handleNotionSync} disabled={!notionForm.token || !notionForm.pageId || status === "processing"}
                  style={{ background: !notionForm.token || !notionForm.pageId || status === "processing" ? (dark ? "#1f2937" : "#f3f4f6") : "#3b82f6", color: !notionForm.token || !notionForm.pageId || status === "processing" ? muted : "white", border: "none", borderRadius: "10px", padding: "12px", fontSize: "14px", fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
                  {status === "processing" ? "Syncing..." : "Sync Notion page →"}
                </button>
              </div>
            )}

            {status === "processing" && <ProgressBar pct={pct} dark={dark} />}

            {status === "done" && (
              <div style={{ padding: "12px 16px", borderRadius: "10px", background: dark ? "#0a2a1a" : "#f0fdf4", border: `1px solid ${dark ? "#14532d" : "#bbf7d0"}`, display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ color: "#22c55e" }}>✓</span>
                <span style={{ fontSize: "13px", color: dark ? "#86efac" : "#15803d" }}>Done! Source ingested successfully.</span>
                <button onClick={() => setStatus("idle")} style={{ marginLeft: "auto", background: "none", border: "none", fontSize: "12px", color: dark ? "#4ade80" : "#16a34a", cursor: "pointer", fontFamily: "inherit" }}>Dismiss</button>
              </div>
            )}

            {sources.length > 0 && (
              <div style={{ marginTop: "8px" }}>
                <p style={{ margin: "0 0 10px", fontSize: "13px", fontWeight: 600, color: text }}>Registered sources</p>
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  {sources.map(src => (
                    <div key={src.id} style={{ display: "flex", alignItems: "center", gap: "12px", padding: "10px 14px", borderRadius: "10px", background: surface, border: `1px solid ${border}` }}>
                      <span style={{ fontSize: "16px" }}>{src.type === "url" ? "🌐" : src.type === "notion" ? "📝" : "📄"}</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ margin: "0 0 2px", fontSize: "13px", fontWeight: 500, color: text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{src.label}</p>
                        <p style={{ margin: 0, fontSize: "11px", color: muted }}>
                          {src.chunkCount} chunks · Last synced {src.lastCrawled ? new Date(src.lastCrawled).toLocaleDateString() : "never"}
                        </p>
                      </div>
                      <div style={{ position: "relative" }}>
                        <button onClick={() => setConfirmDelete(confirmDelete === src.id ? null : src.id)}
                          style={{ background: "none", border: `1px solid ${dark ? "#7f1d1d" : "#fecaca"}`, borderRadius: "6px", padding: "4px 10px", fontSize: "11px", color: "#ef4444", cursor: "pointer", fontFamily: "inherit" }}>
                          Remove
                        </button>
                        {confirmDelete === src.id && (
                          <div style={{ position: "absolute", bottom: "calc(100% + 6px)", right: 0, zIndex: 50, background: dark ? "#1a1a28" : "#ffffff", border: `1px solid ${dark ? "#7f1d1d" : "#fecaca"}`, borderRadius: "10px", padding: "12px 14px", boxShadow: "0 4px 20px rgba(0,0,0,0.15)", width: "180px" }}>
                            <p style={{ margin: "0 0 8px", fontSize: "12px", fontWeight: 600, color: "#ef4444" }}>Remove source?</p>
                            <p style={{ margin: "0 0 10px", fontSize: "11px", color: muted }}>This removes the registry entry only — chunks in the DB are not deleted.</p>
                            <div style={{ display: "flex", gap: "6px" }}>
                              <button onClick={() => handleDeleteSource(src.id)} style={{ flex: 1, background: "#ef4444", color: "white", border: "none", borderRadius: "6px", padding: "5px", fontSize: "11px", fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>Remove</button>
                              <button onClick={() => setConfirmDelete(null)} style={{ flex: 1, background: surface2, color: text, border: `1px solid ${border}`, borderRadius: "6px", padding: "5px", fontSize: "11px", cursor: "pointer", fontFamily: "inherit" }}>Cancel</button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <LogPane logs={logs} dark={dark} onClear={() => setLogs([])} />
      </div>
    </AdminLayout>
  );
}
