import { useState, useEffect, useCallback } from "react";
import { AdminLayout } from "../components/AdminLayout";
import { AdminLogin } from "../components/AdminLogin";
import { useAdminAuth } from "../hooks/useAdminAuth";

const INGEST_SECRET = import.meta.env.VITE_INGEST_SECRET ?? "";
const LIMIT_OPTIONS = [10, 20, 50, 100];

interface Doc {
  chunk_id: string;
  source: string;
  content: string;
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

export function AdminDocsPage() {
  const { authed, login } = useAdminAuth();
  const dark = useThemeDetect();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [total, setTotal] = useState(0);
  const [limit, setLimit] = useState(20);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const border = dark ? "#1f2937" : "#e5e7eb";
  const text = dark ? "#f3f4f6" : "#111827";
  const muted = dark ? "#6b7280" : "#9ca3af";
  const surface = dark ? "#111118" : "#f9fafb";
  const surface2 = dark ? "#1a1a28" : "#f3f4f6";

  const fetchDocs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/docs?limit=${limit}&offset=${offset}`, {
        headers: { "x-ingest-secret": INGEST_SECRET },
      });
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setDocs(data.docs);
      setTotal(data.total);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [limit, offset]);

  useEffect(() => { if (authed) fetchDocs(); }, [authed, fetchDocs]);

  const handleDelete = async (source: string) => {
    setDeleting(source);
    setConfirmDelete(null);
    try {
      const res = await fetch("/api/admin/docs", {
        method: "DELETE",
        headers: { "Content-Type": "application/json", "x-ingest-secret": INGEST_SECRET },
        body: JSON.stringify({ source }),
      });
      if (!res.ok) throw new Error(await res.text());
      fetchDocs();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setDeleting(null);
    }
  };

  const filtered = search
    ? docs.filter(d => d.source.toLowerCase().includes(search.toLowerCase()) || d.content.toLowerCase().includes(search.toLowerCase()))
    : docs;
  const sources = [...new Set(docs.map(d => d.source))];
  const pages = Math.ceil(total / limit);
  const currentPage = Math.floor(offset / limit) + 1;

  if (!authed) return <AdminLogin dark={dark} onLogin={login} />;

  return (
    <AdminLayout dark={dark} docCount={total}>
      <div style={{ height: "100%", display: "flex", flexDirection: "column", overflow: "hidden" }}>

        <div style={{ padding: "16px 24px", borderBottom: `1px solid ${border}`, display: "flex", alignItems: "center", gap: "12px", flexShrink: 0, flexWrap: "wrap" }}>
          <div>
            <span style={{ fontSize: "16px", fontWeight: 700, color: text }}>Documents</span>
            <p style={{ margin: "2px 0 0", fontSize: "12px", color: muted }}>Browse and manage all chunks stored in the vector database</p>
          </div>
          <div style={{ marginLeft: "auto", display: "flex", gap: "8px", alignItems: "center" }}>
            <input
              placeholder="Search source or content..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{ background: surface, border: `1px solid ${border}`, borderRadius: "8px", padding: "7px 12px", fontSize: "13px", color: text, outline: "none", fontFamily: "inherit", width: "220px" }}
              onFocus={e => e.currentTarget.style.borderColor = "#3b82f6"}
              onBlur={e => e.currentTarget.style.borderColor = border}
            />
            <select value={limit} onChange={e => { setLimit(Number(e.target.value)); setOffset(0); }}
              style={{ background: surface, border: `1px solid ${border}`, borderRadius: "8px", padding: "7px 10px", fontSize: "13px", color: text, outline: "none", fontFamily: "inherit", cursor: "pointer" }}>
              {LIMIT_OPTIONS.map(l => <option key={l} value={l}>{l} per page</option>)}
            </select>
            <button onClick={fetchDocs}
              style={{ background: "#3b82f6", color: "white", border: "none", borderRadius: "8px", padding: "7px 14px", fontSize: "13px", fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
              Refresh
            </button>
          </div>
        </div>

        {sources.length > 0 && (
          <div style={{ padding: "10px 24px", borderBottom: `1px solid ${border}`, display: "flex", gap: "6px", flexWrap: "wrap", flexShrink: 0, alignItems: "center" }}>
            <span style={{ fontSize: "11px", color: muted }}>Sources:</span>
            {sources.map(src => (
              <div key={src} style={{ position: "relative" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "4px", padding: "2px 10px", borderRadius: "20px", background: surface2, border: `1px solid ${border}` }}>
                  <span style={{ fontSize: "11px", color: text }}>{src}</span>
                  <button
                    onClick={() => setConfirmDelete(confirmDelete === src ? null : src)}
                    style={{ background: "none", border: "none", color: muted, cursor: "pointer", fontSize: "13px", padding: "0 0 0 4px", lineHeight: 1 }}
                    onMouseEnter={e => e.currentTarget.style.color = "#ef4444"}
                    onMouseLeave={e => e.currentTarget.style.color = muted}
                  >×</button>
                </div>
                {confirmDelete === src && (
                  <div style={{
                    position: "absolute", top: "calc(100% + 6px)", left: 0, zIndex: 50,
                    background: dark ? "#1a1a28" : "#ffffff",
                    border: `1px solid ${dark ? "#7f1d1d" : "#fecaca"}`,
                    borderRadius: "10px", padding: "12px 14px",
                    boxShadow: "0 4px 20px rgba(0,0,0,0.15)",
                    width: "220px",
                  }}>
                    <p style={{ margin: "0 0 4px", fontSize: "12px", fontWeight: 600, color: "#ef4444" }}>Delete all chunks?</p>
                    <p style={{ margin: "0 0 10px", fontSize: "11px", color: muted, lineHeight: "1.5" }}>
                      This will permanently remove all chunks from <strong style={{ color: text }}>{src}</strong> from the vector database.
                    </p>
                    <div style={{ display: "flex", gap: "6px" }}>
                      <button
                        onClick={() => handleDelete(src)}
                        disabled={deleting === src}
                        style={{ flex: 1, background: "#ef4444", color: "white", border: "none", borderRadius: "7px", padding: "6px", fontSize: "12px", fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
                        {deleting === src ? "Deleting..." : "Delete"}
                      </button>
                      <button
                        onClick={() => setConfirmDelete(null)}
                        style={{ flex: 1, background: surface2, color: text, border: `1px solid ${border}`, borderRadius: "7px", padding: "6px", fontSize: "12px", cursor: "pointer", fontFamily: "inherit" }}>
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <div style={{ flex: 1, overflowY: "auto" }}>
          {loading && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "200px", gap: "10px" }}>
              <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#3b82f6", animation: "pulse 1s infinite" }} />
              <span style={{ fontSize: "13px", color: muted }}>Loading documents...</span>
            </div>
          )}
          {error && (
            <div style={{ margin: "24px", padding: "16px", borderRadius: "12px", background: dark ? "#1a0a0a" : "#fef2f2", border: `1px solid ${dark ? "#7f1d1d" : "#fecaca"}` }}>
              <p style={{ margin: 0, fontSize: "13px", color: "#ef4444" }}>Error: {error}</p>
            </div>
          )}
          {!loading && !error && (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
              <thead>
                <tr style={{ borderBottom: `1px solid ${border}`, position: "sticky", top: 0, background: dark ? "#0a0a0f" : "#ffffff", zIndex: 10 }}>
                  {["Source", "Chunk ID", "Preview", "Date ingested", "Actions"].map(h => (
                    <th key={h} style={{ padding: "10px 16px", textAlign: "left", fontWeight: 600, fontSize: "11px", color: muted, textTransform: "uppercase", letterSpacing: "0.05em", whiteSpace: "nowrap" }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ padding: "60px", textAlign: "center", color: muted, fontSize: "14px" }}>
                      {search ? "No chunks match your search" : "No documents found. Upload some files first."}
                    </td>
                  </tr>
                )}
                {filtered.map((doc, i) => {
                  const isExpanded = expanded === doc.chunk_id;
                  const chunkDate = doc.chunk_id.includes("_")
                    ? (() => { try { return new Date(Number(doc.chunk_id.split("_").pop())).toLocaleString(); } catch { return "—"; } })()
                    : "—";
                  return (
                    <tr key={doc.chunk_id} style={{ borderBottom: `1px solid ${border}`, background: i % 2 === 0 ? "transparent" : (dark ? "#0d0d14" : "#fafafa") }}>
                      <td style={{ padding: "10px 16px", whiteSpace: "nowrap" }}>
                        <span style={{ color: "#3b82f6", fontWeight: 500, maxWidth: "140px", overflow: "hidden", textOverflow: "ellipsis", display: "block" }} title={doc.source}>
                          {doc.source}
                        </span>
                      </td>
                      <td style={{ padding: "10px 16px", fontFamily: "monospace", fontSize: "11px", color: muted, whiteSpace: "nowrap" }}>
                        {doc.chunk_id.length > 20 ? doc.chunk_id.slice(0, 20) + "..." : doc.chunk_id}
                      </td>
                      <td style={{ padding: "10px 16px", maxWidth: "320px" }}>
                        <p style={{ margin: 0, color: text, lineHeight: "1.5", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: isExpanded ? "pre-wrap" : "nowrap" }}>
                          {isExpanded ? doc.content : doc.content.slice(0, 100) + (doc.content.length > 100 ? "..." : "")}
                        </p>
                        {doc.content.length > 100 && (
                          <button onClick={() => setExpanded(isExpanded ? null : doc.chunk_id)}
                            style={{ background: "none", border: "none", fontSize: "11px", color: "#3b82f6", cursor: "pointer", padding: "2px 0", fontFamily: "inherit" }}>
                            {isExpanded ? "Show less" : "Show more"}
                          </button>
                        )}
                      </td>
                      <td style={{ padding: "10px 16px", whiteSpace: "nowrap", color: muted, fontSize: "12px" }}>{chunkDate}</td>
                      <td style={{ padding: "10px 16px", whiteSpace: "nowrap", position: "relative" }}>
                        <div style={{ position: "relative", display: "inline-block" }}>
                          <button
                            onClick={() => setConfirmDelete(confirmDelete === `row-${doc.chunk_id}` ? null : `row-${doc.chunk_id}`)}
                            style={{ background: "none", border: `1px solid ${dark ? "#7f1d1d" : "#fecaca"}`, borderRadius: "6px", padding: "4px 10px", fontSize: "11px", color: "#ef4444", cursor: "pointer", fontFamily: "inherit" }}>
                            Delete source
                          </button>
                          {confirmDelete === `row-${doc.chunk_id}` && (
                            <div style={{ position: "absolute", bottom: "calc(100% + 6px)", right: 0, zIndex: 50, background: dark ? "#1a1a28" : "#ffffff", border: `1px solid ${dark ? "#7f1d1d" : "#fecaca"}`, borderRadius: "10px", padding: "12px 14px", boxShadow: "0 4px 20px rgba(0,0,0,0.15)", width: "200px" }}>
                              <p style={{ margin: "0 0 4px", fontSize: "12px", fontWeight: 600, color: "#ef4444" }}>Delete all chunks?</p>
                              <p style={{ margin: "0 0 10px", fontSize: "11px", color: muted, lineHeight: "1.5" }}>All chunks from <strong style={{ color: text }}>{doc.source}</strong> will be removed.</p>
                              <div style={{ display: "flex", gap: "6px" }}>
                                <button onClick={() => handleDelete(doc.source)} disabled={deleting === doc.source}
                                  style={{ flex: 1, background: "#ef4444", color: "white", border: "none", borderRadius: "7px", padding: "6px", fontSize: "12px", fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
                                  {deleting === doc.source ? "..." : "Delete"}
                                </button>
                                <button onClick={() => setConfirmDelete(null)}
                                  style={{ flex: 1, background: surface2, color: text, border: `1px solid ${border}`, borderRadius: "7px", padding: "6px", fontSize: "12px", cursor: "pointer", fontFamily: "inherit" }}>
                                  Cancel
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {!loading && pages > 1 && (
          <div style={{ padding: "12px 24px", borderTop: `1px solid ${border}`, display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }}>
            <span style={{ fontSize: "12px", color: muted }}>
              Showing {offset + 1}–{Math.min(offset + limit, total)} of {total.toLocaleString()} chunks
            </span>
            <div style={{ display: "flex", gap: "4px" }}>
              <button disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - limit))}
                style={{ background: surface, border: `1px solid ${border}`, borderRadius: "6px", padding: "5px 12px", fontSize: "12px", color: offset === 0 ? muted : text, cursor: offset === 0 ? "not-allowed" : "pointer", fontFamily: "inherit" }}>
                ← Prev
              </button>
              {Array.from({ length: Math.min(5, pages) }, (_, i) => {
                const page = i + Math.max(1, currentPage - 2);
                if (page > pages) return null;
                return (
                  <button key={page} onClick={() => setOffset((page - 1) * limit)}
                    style={{ background: page === currentPage ? "#3b82f6" : surface, border: `1px solid ${page === currentPage ? "#3b82f6" : border}`, borderRadius: "6px", padding: "5px 10px", fontSize: "12px", color: page === currentPage ? "white" : text, cursor: "pointer", fontFamily: "inherit" }}>
                    {page}
                  </button>
                );
              })}
              <button disabled={offset + limit >= total} onClick={() => setOffset(offset + limit)}
                style={{ background: surface, border: `1px solid ${border}`, borderRadius: "6px", padding: "5px 12px", fontSize: "12px", color: offset + limit >= total ? muted : text, cursor: offset + limit >= total ? "not-allowed" : "pointer", fontFamily: "inherit" }}>
                Next →
              </button>
            </div>
          </div>
        )}
      </div>
      <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }`}</style>
    </AdminLayout>
  );
}
