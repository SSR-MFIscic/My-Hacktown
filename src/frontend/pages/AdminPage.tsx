import { useState, useEffect, useRef, useCallback } from "react";
import { AdminLayout } from "../components/AdminLayout";
import { AdminLogin } from "../components/AdminLogin";
import { useAdminAuth } from "../hooks/useAdminAuth";

const INGEST_SECRET = import.meta.env.VITE_INGEST_SECRET ?? "";

interface LogEntry {
  id: string;
  message: string;
  type: "info" | "success" | "error" | "system";
  time: string;
}

interface IngestState {
  status: "idle" | "processing" | "done" | "error";
  step: string;
  pct: number;
  inserted: number;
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

export function AdminPage() {
  const { authed, login } = useAdminAuth();
  const dark = useThemeDetect();
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [ingest, setIngest] = useState<IngestState>({ status: "idle", step: "", pct: 0, inserted: 0 });
  const [docCount, setDocCount] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [totalIngested, setTotalIngested] = useState(0);
  const [textInput, setTextInput] = useState("");
  const [textTitle, setTextTitle] = useState("");
  const [activeTab, setActiveTab] = useState<"files" | "text">("files");
  const logsEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const border = dark ? "#1f2937" : "#e5e7eb";
  const text = dark ? "#f3f4f6" : "#111827";
  const muted = dark ? "#6b7280" : "#9ca3af";
  const surface = dark ? "#111118" : "#f9fafb";

  const addLog = useCallback((message: string, type: LogEntry["type"] = "info") => {
    setLogs(prev => [...prev, {
      id: Math.random().toString(36).slice(2) + Date.now().toString(36), message, type,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
    }]);
  }, []);

  useEffect(() => { logsEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [logs]);

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/documents", { headers: { "x-ingest-secret": INGEST_SECRET } });
      const data = await res.json();
      setDocCount(data.count);
    } catch { setDocCount(null); }
  }, []);

  useEffect(() => {
    if (authed) {
      addLog("Admin panel ready", "system");
      addLog("Connected to vector database", "success");
      fetchStats();
    }
  }, [authed, addLog, fetchStats]);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const dropped = Array.from(e.dataTransfer.files).filter(f => f.type === "text/plain" || f.name.endsWith(".md") || f.name.endsWith(".txt"));
    setFiles(prev => [...prev, ...dropped]);
    dropped.forEach(f => addLog(`Added: ${f.name} (${(f.size / 1024).toFixed(1)} KB)`, "info"));
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    setFiles(prev => [...prev, ...selected]);
    selected.forEach(f => addLog(`Added: ${f.name} (${(f.size / 1024).toFixed(1)} KB)`, "info"));
    e.target.value = "";
  };

  const removeFile = (idx: number) => {
    const f = files[idx];
    setFiles(prev => prev.filter((_, i) => i !== idx));
    addLog(`Removed: ${f.name}`, "info");
  };

  const handleIngest = async () => {
    if (files.length === 0) return;
    const filesToProcess = [...files];
    setIngest({ status: "processing", step: "reading", pct: 0, inserted: 0 });
    setFiles([]);
    addLog(`Starting ingestion of ${filesToProcess.length} file(s)...`, "system");

    try {
      const documents = await Promise.all(filesToProcess.map(async f => ({ name: f.name, content: await f.text() })));
      const res = await fetch("/api/admin/ingest-stream", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-ingest-secret": INGEST_SECRET },
        body: JSON.stringify({ documents }),
      });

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

          if (event === "log") addLog(data.message, data.type ?? "info");
          if (event === "progress") setIngest(p => ({ ...p, step: data.step, pct: data.pct }));
          if (event === "done") {
            setIngest({ status: "done", step: "done", pct: 100, inserted: data.inserted });
            setTotalIngested(p => p + data.inserted);
            addLog(`Done — ${data.inserted} chunks stored`, "success");
            fetchStats();
          }
          if (event === "error") {
            setIngest(p => ({ ...p, status: "error" }));
            addLog(`Failed: ${data.message}`, "error");
          }
        }
      }
    } catch (err: any) {
      setIngest(p => ({ ...p, status: "error" }));
      addLog(`Unexpected error: ${err.message}`, "error");
    }
  };

  const handleIngestText = async () => {
    if (!textInput.trim()) return;
    const name = textTitle.trim() || "manual-text";
    setIngest({ status: "processing", step: "reading", pct: 0, inserted: 0 });
    addLog(`Starting ingestion of text: "${name}"...`, "system");

    try {
      const res = await fetch("/api/admin/ingest-stream", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-ingest-secret": INGEST_SECRET },
        body: JSON.stringify({ documents: [{ name: name + ".txt", content: textInput }] }),
      });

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

          if (event === "log") addLog(data.message, data.type ?? "info");
          if (event === "progress") setIngest(p => ({ ...p, step: data.step, pct: data.pct }));
          if (event === "done") {
            setIngest({ status: "done", step: "done", pct: 100, inserted: data.inserted });
            setTotalIngested(p => p + data.inserted);
            addLog(`Done — ${data.inserted} chunks stored`, "success");
            setTextInput("");
            setTextTitle("");
            fetchStats();
          }
          if (event === "error") {
            setIngest(p => ({ ...p, status: "error" }));
            addLog(`Failed: ${data.message}`, "error");
          }
        }
      }
    } catch (err: any) {
      setIngest(p => ({ ...p, status: "error" }));
      addLog(`Unexpected error: ${err.message}`, "error");
    }
  };

  const STEPS = ["reading", "splitting", "embedding", "inserting"];
  const stepIdx = STEPS.indexOf(ingest.step);

  if (!authed) return <AdminLogin dark={dark} onLogin={login} />;

  return (
    <AdminLayout dark={dark} docCount={docCount}>
      <div style={{ height: "100%", display: "flex", overflow: "hidden" }}>
        <div style={{ flex: 1, padding: "24px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "20px" }}>

          <div>
            <span style={{ fontSize: "16px", fontWeight: 700, color: text }}>Ingest documents</span>
            <p style={{ margin: "4px 0 0", fontSize: "12px", color: muted }}>
              Add content to the knowledge base via file upload or by typing text directly.
            </p>
          </div>

          {/* ── Tabs ── */}
          <div style={{ display: "flex", gap: "4px", padding: "4px", background: surface, borderRadius: "10px", border: `1px solid ${border}`, width: "fit-content" }}>
            {(["files", "text"] as const).map(tab => (
              <button key={tab} onClick={() => setActiveTab(tab)}
                style={{ padding: "6px 16px", borderRadius: "7px", border: "none", background: activeTab === tab ? (dark ? "#1f2937" : "#ffffff") : "none", color: activeTab === tab ? text : muted, fontSize: "13px", fontWeight: activeTab === tab ? 600 : 400, cursor: "pointer", fontFamily: "inherit", transition: "all 0.15s", boxShadow: activeTab === tab ? "0 1px 4px rgba(0,0,0,0.1)" : "none" }}>
                {tab === "files" ? "📄 Files" : "✏️ Text"}
              </button>
            ))}
          </div>

          {totalIngested > 0 && ingest.status !== "processing" && (
            <div style={{ padding: "10px 14px", borderRadius: "10px", background: dark ? "#0a2a1a" : "#f0fdf4", border: `1px solid ${dark ? "#14532d" : "#bbf7d0"}`, display: "flex", alignItems: "center", gap: "10px" }}>
              <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#22c55e" }} />
              <span style={{ fontSize: "12px", color: dark ? "#86efac" : "#15803d" }}>
                {totalIngested.toLocaleString()} chunks ingested this session
              </span>
            </div>
          )}

          {activeTab === "files" && <div
            onDragOver={e => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => ingest.status !== "processing" && fileInputRef.current?.click()}
            style={{
              border: `2px dashed ${dragging ? "#3b82f6" : ingest.status === "processing" ? (dark ? "#1f2937" : "#e5e7eb") : border}`,
              borderRadius: "16px", padding: "32px 24px", textAlign: "center",
              cursor: ingest.status === "processing" ? "not-allowed" : "pointer",
              background: dragging ? (dark ? "#0f1a2e" : "#eff6ff") : surface,
              opacity: ingest.status === "processing" ? 0.5 : 1,
              transition: "all 0.2s",
            }}
          >
            <input ref={fileInputRef} type="file" multiple accept=".txt,.md" onChange={handleFileInput} style={{ display: "none" }} />
            <div style={{ fontSize: "24px", marginBottom: "8px", opacity: 0.3 }}>⬆</div>
            <p style={{ margin: "0 0 4px", fontSize: "14px", fontWeight: 600, color: text }}>
              {ingest.status === "processing" ? "Processing in progress..." : "Drop files here or click to browse"}
            </p>
            <p style={{ margin: 0, fontSize: "12px", color: muted }}>Supports .txt and .md files · Multiple files allowed</p>
          </div>
          }
          {files.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: "1px", border: `1px solid ${border}`, borderRadius: "12px", overflow: "hidden" }}>
              <div style={{ padding: "10px 14px", background: surface, borderBottom: `1px solid ${border}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontSize: "12px", fontWeight: 600, color: text }}>{files.length} file{files.length > 1 ? "s" : ""} queued</span>
                <button onClick={() => setFiles([])} style={{ background: "none", border: "none", fontSize: "12px", color: muted, cursor: "pointer", fontFamily: "inherit" }}>Clear all</button>
              </div>
              {files.map((f, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 14px", background: i % 2 === 0 ? "transparent" : (dark ? "#0d0d14" : "#fafafa") }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <span style={{ fontSize: "13px", opacity: 0.35, fontFamily: "monospace" }}>◈</span>
                    <div>
                      <p style={{ margin: 0, fontSize: "13px", fontWeight: 500, color: text }}>{f.name}</p>
                      <p style={{ margin: 0, fontSize: "11px", color: muted }}>{(f.size / 1024).toFixed(1)} KB · {f.type || "text"}</p>
                    </div>
                  </div>
                  <button onClick={() => removeFile(i)}
                    style={{ background: "none", border: "none", color: muted, cursor: "pointer", fontSize: "16px", padding: "4px 8px" }}
                    onMouseEnter={e => e.currentTarget.style.color = "#ef4444"}
                    onMouseLeave={e => e.currentTarget.style.color = muted}>×</button>
                </div>
              ))}
            </div>
          )}

          

          {/* ── Text input tab ── */}
          {activeTab === "text" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <input
                placeholder="Title / source name (e.g. 'school-rules', 'about-page')"
                value={textTitle}
                onChange={e => setTextTitle(e.target.value)}
                disabled={ingest.status === "processing"}
                style={{ background: surface, border: `1px solid ${border}`, borderRadius: "10px", padding: "10px 14px", fontSize: "13px", color: text, outline: "none", fontFamily: "inherit", transition: "border-color 0.15s" }}
                onFocus={e => e.currentTarget.style.borderColor = "#3b82f6"}
                onBlur={e => e.currentTarget.style.borderColor = border}
              />
              <textarea
                placeholder="Paste or type your text here. This will be chunked and embedded into the knowledge base..."
                value={textInput}
                onChange={e => setTextInput(e.target.value)}
                disabled={ingest.status === "processing"}
                rows={12}
                style={{ background: surface, border: `1px solid ${border}`, borderRadius: "10px", padding: "12px 14px", fontSize: "13px", color: text, outline: "none", fontFamily: "inherit", resize: "vertical", lineHeight: "1.6", transition: "border-color 0.15s" }}
                onFocus={e => e.currentTarget.style.borderColor = "#3b82f6"}
                onBlur={e => e.currentTarget.style.borderColor = border}
              />
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontSize: "11px", color: muted }}>
                  {textInput.length > 0 ? `${textInput.length.toLocaleString()} characters · ~${Math.ceil(textInput.length / 400)} chunks` : "No text yet"}
                </span>
                <button
                  onClick={() => { setTextInput(""); setTextTitle(""); }}
                  style={{ background: "none", border: "none", fontSize: "11px", color: muted, cursor: "pointer", fontFamily: "inherit" }}>
                  Clear
                </button>
              </div>
            </div>
          )}

          {ingest.status === "processing" && (
            <div style={{ background: surface, border: `1px solid ${border}`, borderRadius: "16px", padding: "20px", display: "flex", flexDirection: "column", gap: "18px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#3b82f6", animation: "pulse 1s infinite" }} />
                <span style={{ fontSize: "13px", fontWeight: 600, color: text }}>Processing...</span>
                <span style={{ fontSize: "12px", color: muted, marginLeft: "auto" }}>{ingest.pct}%</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "0" }}>
                {STEPS.map((step, i) => {
                  const done = i < stepIdx;
                  const active = i === stepIdx;
                  return (
                    <div key={step} style={{ display: "flex", alignItems: "center", flex: i < STEPS.length - 1 ? 1 : "none" }}>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "5px" }}>
                        <div style={{ width: "26px", height: "26px", borderRadius: "50%", background: done ? "#22c55e" : active ? "#3b82f6" : (dark ? "#1f2937" : "#f3f4f6"), border: `2px solid ${done ? "#22c55e" : active ? "#3b82f6" : border}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", color: done || active ? "white" : muted, animation: active ? "pulse 1s infinite" : "none", transition: "all 0.3s" }}>
                          {done ? "✓" : i + 1}
                        </div>
                        <span style={{ fontSize: "10px", color: active ? "#3b82f6" : done ? "#22c55e" : muted, textTransform: "capitalize", whiteSpace: "nowrap" }}>{step}</span>
                      </div>
                      {i < STEPS.length - 1 && <div style={{ flex: 1, height: "2px", background: done ? "#22c55e" : (dark ? "#1f2937" : "#f3f4f6"), margin: "0 4px", marginBottom: "16px", transition: "background 0.3s" }} />}
                    </div>
                  );
                })}
              </div>
              <div style={{ height: "5px", borderRadius: "10px", background: dark ? "#1f2937" : "#f3f4f6", overflow: "hidden" }}>
                <div style={{ height: "100%", borderRadius: "10px", background: "linear-gradient(90deg,#3b82f6,#8b5cf6)", width: `${ingest.pct}%`, transition: "width 0.4s ease" }} />
              </div>
            </div>
          )}

          {ingest.status === "done" && (
            <div style={{ padding: "14px 16px", borderRadius: "12px", background: dark ? "#0a2a1a" : "#f0fdf4", border: `1px solid ${dark ? "#14532d" : "#bbf7d0"}`, display: "flex", alignItems: "center", gap: "12px" }}>
              <div style={{ width: "28px", height: "28px", borderRadius: "50%", background: "#22c55e", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", color: "white", flexShrink: 0 }}>✓</div>
              <div>
                <p style={{ margin: "0 0 1px", fontSize: "13px", fontWeight: 600, color: dark ? "#86efac" : "#15803d" }}>
                  Batch complete — {ingest.inserted} chunks stored
                </p>
                <p style={{ margin: 0, fontSize: "11px", color: dark ? "#4ade80" : "#16a34a" }}>
                  Drop more files above to ingest another batch
                </p>
              </div>
              <button
                onClick={() => setIngest({ status: "idle", step: "", pct: 0, inserted: 0 })}
                style={{ marginLeft: "auto", background: "none", border: `1px solid ${dark ? "#14532d" : "#bbf7d0"}`, borderRadius: "7px", padding: "5px 12px", fontSize: "11px", color: dark ? "#86efac" : "#15803d", cursor: "pointer", fontFamily: "inherit" }}>
                Dismiss
              </button>
            </div>
          )}

          {ingest.status === "error" && (
            <div style={{ padding: "14px 16px", borderRadius: "12px", background: dark ? "#1a0a0a" : "#fef2f2", border: `1px solid ${dark ? "#7f1d1d" : "#fecaca"}`, display: "flex", alignItems: "center", gap: "12px" }}>
              <div style={{ width: "28px", height: "28px", borderRadius: "50%", background: "#ef4444", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", color: "white", flexShrink: 0 }}>✕</div>
              <div>
                <p style={{ margin: "0 0 1px", fontSize: "13px", fontWeight: 600, color: "#ef4444" }}>Ingestion failed</p>
                <p style={{ margin: 0, fontSize: "11px", color: "#ef4444", opacity: 0.8 }}>Check the activity log for details</p>
              </div>
              <button
                onClick={() => setIngest({ status: "idle", step: "", pct: 0, inserted: 0 })}
                style={{ marginLeft: "auto", background: "none", border: `1px solid ${dark ? "#7f1d1d" : "#fecaca"}`, borderRadius: "7px", padding: "5px 12px", fontSize: "11px", color: "#ef4444", cursor: "pointer", fontFamily: "inherit" }}>
                Retry
              </button>
            </div>
          )}

          {(ingest.status === "idle" || ingest.status === "done" || ingest.status === "error") && activeTab === "files" && files.length > 0 && (
            <button onClick={handleIngest}
              style={{ background: "#3b82f6", color: "white", border: "none", borderRadius: "12px", padding: "13px", fontSize: "14px", fontWeight: 600, cursor: "pointer", fontFamily: "inherit", transition: "background 0.2s" }}
              onMouseEnter={e => e.currentTarget.style.background = "#2563eb"}
              onMouseLeave={e => e.currentTarget.style.background = "#3b82f6"}>
              Ingest {files.length} file{files.length > 1 ? "s" : ""} →
            </button>
          )}

          {(ingest.status === "idle" || ingest.status === "done" || ingest.status === "error") && activeTab === "text" && textInput.trim().length > 0 && (
            <button onClick={handleIngestText}
              style={{ background: "#3b82f6", color: "white", border: "none", borderRadius: "12px", padding: "13px", fontSize: "14px", fontWeight: 600, cursor: "pointer", fontFamily: "inherit", transition: "background 0.2s" }}
              onMouseEnter={e => e.currentTarget.style.background = "#2563eb"}
              onMouseLeave={e => e.currentTarget.style.background = "#3b82f6"}>
              Ingest text → {Math.ceil(textInput.length / 400)} chunk{Math.ceil(textInput.length / 400) !== 1 ? "s" : ""}
            </button>
          )}
        </div>

        <div style={{ width: "300px", flexShrink: 0, borderLeft: `1px solid ${border}`, display: "flex", flexDirection: "column", background: surface }}>
          <div style={{ padding: "12px 16px", borderBottom: `1px solid ${border}`, display: "flex", alignItems: "center", gap: "8px" }}>
            <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#22c55e" }} />
            <span style={{ fontSize: "12px", fontWeight: 600, color: text }}>Activity log</span>
            <button onClick={() => setLogs([])} style={{ marginLeft: "auto", background: "none", border: "none", fontSize: "11px", color: muted, cursor: "pointer", fontFamily: "inherit" }}>Clear</button>
          </div>
          <div style={{ flex: 1, overflowY: "auto", padding: "8px", fontFamily: "monospace" }}>
            {logs.length === 0 && <p style={{ textAlign: "center", fontSize: "12px", color: muted, marginTop: "20px" }}>No activity yet</p>}
            {logs.map(log => (
              <div key={log.id} style={{ display: "flex", gap: "8px", padding: "5px 8px", borderRadius: "5px", marginBottom: "1px" }}>
                <span style={{ fontSize: "10px", color: muted, whiteSpace: "nowrap", marginTop: "1px" }}>{log.time}</span>
                <span style={{ fontSize: "11px", lineHeight: "1.5", color: log.type === "success" ? "#22c55e" : log.type === "error" ? "#ef4444" : log.type === "system" ? "#8b5cf6" : muted }}>
                  {log.type === "success" ? "✓ " : log.type === "error" ? "✕ " : log.type === "system" ? "◈ " : "· "}{log.message}
                </span>
              </div>
            ))}
            <div ref={logsEndRef} />
          </div>
        </div>
      </div>
      <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }`}</style>
    </AdminLayout>
  );
}
