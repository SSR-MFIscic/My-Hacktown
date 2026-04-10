import { useState, useEffect, useCallback } from "react";
import { AdminLayout } from "../components/AdminLayout";
import { AdminLogin } from "../components/AdminLogin";
import { useAdminAuth } from "../hooks/useAdminAuth";

const INGEST_SECRET = import.meta.env.VITE_INGEST_SECRET ?? "";

function useThemeDetect() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  useEffect(() => {
    const obs = new MutationObserver(() => setDark(document.documentElement.classList.contains("dark")));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);
  return dark;
}

interface Analytics {
  total: number;
  missRate: number;
  topQueries: { query: string; count: number }[];
  last30Days: Record<string, number>;
  recentMisses: { query: string; timestamp: string }[];
}

function MiniBarChart({ data, dark }: { data: Record<string, number>; dark: boolean }) {
  const entries = Object.entries(data).sort(([a], [b]) => a.localeCompare(b)).slice(-14);
  const max = Math.max(...entries.map(([, v]) => v), 1);
  const border = dark ? "#1f2937" : "#e5e7eb";
  const muted = dark ? "#6b7280" : "#9ca3af";

  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: "3px", height: "60px" }}>
      {entries.map(([day, count]) => (
        <div key={day} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", cursor: "default" }} title={`${day}: ${count} queries`}>
          <div style={{ width: "100%", background: count > 0 ? "#3b82f6" : (dark ? "#1f2937" : "#f3f4f6"), borderRadius: "3px 3px 0 0", height: `${Math.max(3, (count / max) * 52)}px`, transition: "height 0.3s ease", opacity: count > 0 ? 1 : 0.3 }} />
        </div>
      ))}
    </div>
  );
}

export function AdminAnalyticsPage() {
  const { authed, login } = useAdminAuth();
  const dark = useThemeDetect();
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(false);

  const border = dark ? "#1f2937" : "#e5e7eb";
  const text = dark ? "#f3f4f6" : "#111827";
  const muted = dark ? "#6b7280" : "#9ca3af";
  const surface = dark ? "#111118" : "#f9fafb";
  const surface2 = dark ? "#1a1a28" : "#f3f4f6";

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/analytics", { headers: { "x-ingest-secret": INGEST_SECRET } });
      setData(await res.json());
    } catch { } finally { setLoading(false); }
  }, []);

  useEffect(() => { if (authed) fetchAnalytics(); }, [authed, fetchAnalytics]);

  if (!authed) return <AdminLogin dark={dark} onLogin={login} />;

  const totalLast14 = data ? Object.values(data.last30Days).slice(-14).reduce((a, b) => a + b, 0) : 0;

  return (
    <AdminLayout dark={dark}>
      <div style={{ height: "100%", overflowY: "auto", padding: "24px" }}>
        <div style={{ maxWidth: "900px", display: "flex", flexDirection: "column", gap: "20px" }}>

          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
            <div>
              <span style={{ fontSize: "16px", fontWeight: 700, color: text }}>Analytics</span>
              <p style={{ margin: "4px 0 0", fontSize: "12px", color: muted }}>Query volume, top questions and knowledge base gaps</p>
            </div>
            <button onClick={fetchAnalytics} style={{ background: "#3b82f6", color: "white", border: "none", borderRadius: "8px", padding: "7px 14px", fontSize: "13px", fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
              Refresh
            </button>
          </div>

          {loading && (
            <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "40px 0", justifyContent: "center" }}>
              <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#3b82f6", animation: "pulse 1s infinite" }} />
              <span style={{ fontSize: "13px", color: muted }}>Loading analytics...</span>
            </div>
          )}

          {!loading && data && (
            <>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "12px" }}>
                {[
                  { label: "Total queries", value: data.total.toLocaleString(), sub: "all time", color: text },
                  { label: "Last 14 days", value: totalLast14.toLocaleString(), sub: "queries", color: text },
                  { label: "Miss rate", value: `${data.missRate}%`, sub: "no docs retrieved", color: data.missRate > 30 ? "#ef4444" : data.missRate > 15 ? "#f59e0b" : "#22c55e" },
                  { label: "Top query freq", value: data.topQueries[0]?.count.toString() ?? "—", sub: data.topQueries[0]?.query.slice(0, 20) ?? "no queries yet", color: text },
                ].map(stat => (
                  <div key={stat.label} style={{ padding: "16px", borderRadius: "12px", background: surface, border: `1px solid ${border}`, display: "flex", flexDirection: "column", gap: "4px" }}>
                    <span style={{ fontSize: "11px", color: muted, textTransform: "uppercase", letterSpacing: "0.05em" }}>{stat.label}</span>
                    <span style={{ fontSize: "24px", fontWeight: 700, color: stat.color }}>{stat.value}</span>
                    <span style={{ fontSize: "11px", color: muted }}>{stat.sub}</span>
                  </div>
                ))}
              </div>

              <div style={{ padding: "20px", borderRadius: "12px", background: surface, border: `1px solid ${border}` }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
                  <span style={{ fontSize: "13px", fontWeight: 600, color: text }}>Queries per day</span>
                  <span style={{ fontSize: "11px", color: muted }}>Last 14 days</span>
                </div>
                <MiniBarChart data={data.last30Days} dark={dark} />
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: "6px" }}>
                  <span style={{ fontSize: "10px", color: muted }}>
                    {Object.keys(data.last30Days).sort()[Math.max(0, Object.keys(data.last30Days).length - 14)]}
                  </span>
                  <span style={{ fontSize: "10px", color: muted }}>Today</span>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                <div style={{ padding: "20px", borderRadius: "12px", background: surface, border: `1px solid ${border}` }}>
                  <span style={{ fontSize: "13px", fontWeight: 600, color: text, display: "block", marginBottom: "14px" }}>Top questions</span>
                  {data.topQueries.length === 0 && <p style={{ margin: 0, fontSize: "12px", color: muted }}>No queries yet</p>}
                  {data.topQueries.slice(0, 10).map((q, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "7px 0", borderBottom: i < 9 ? `1px solid ${border}` : "none" }}>
                      <span style={{ fontSize: "11px", color: muted, width: "16px", flexShrink: 0 }}>{i + 1}</span>
                      <span style={{ flex: 1, fontSize: "12px", color: text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{q.query}</span>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
                        <div style={{ height: "4px", borderRadius: "2px", background: "#3b82f6", width: `${Math.max(8, (q.count / data.topQueries[0].count) * 60)}px` }} />
                        <span style={{ fontSize: "11px", fontWeight: 600, color: muted, minWidth: "20px", textAlign: "right" }}>{q.count}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div style={{ padding: "20px", borderRadius: "12px", background: surface, border: `1px solid ${data.recentMisses.length > 0 ? (dark ? "#7f1d1d" : "#fecaca") : border}` }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "14px" }}>
                    <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: data.recentMisses.length > 0 ? "#ef4444" : "#22c55e" }} />
                    <span style={{ fontSize: "13px", fontWeight: 600, color: text }}>Knowledge gaps</span>
                    <span style={{ fontSize: "11px", color: muted }}>(no docs retrieved)</span>
                  </div>
                  {data.recentMisses.length === 0 && (
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "10px 0" }}>
                      <span style={{ fontSize: "13px", color: "#22c55e" }}>✓</span>
                      <span style={{ fontSize: "12px", color: muted }}>No gaps detected — your knowledge base is covering all queries.</span>
                    </div>
                  )}
                  {data.recentMisses.map((miss, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: "8px", padding: "7px 0", borderBottom: i < data.recentMisses.length - 1 ? `1px solid ${border}` : "none" }}>
                      <span style={{ fontSize: "12px", color: "#ef4444", flexShrink: 0, marginTop: "1px" }}>✕</span>
                      <div style={{ flex: 1 }}>
                        <p style={{ margin: "0 0 2px", fontSize: "12px", color: text }}>{miss.query}</p>
                        <span style={{ fontSize: "10px", color: muted }}>{new Date(miss.timestamp).toLocaleString()}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {!loading && !data && (
            <div style={{ textAlign: "center", padding: "60px 0", color: muted }}>
              <p style={{ fontSize: "14px" }}>No analytics data yet. Start by asking questions in the chat.</p>
            </div>
          )}
        </div>
      </div>
      <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }`}</style>
    </AdminLayout>
  );
}
