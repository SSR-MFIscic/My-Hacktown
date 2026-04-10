import { useNavigate, useLocation } from "react-router-dom";

interface Props {
  dark: boolean;
  children: React.ReactNode;
  docCount?: number | null;
}

const NAV = [
  { path: "/admin", label: "Ingest", icon: "⬆" },
  { path: "/admin/sources", label: "Sources", icon: "🌐" },
  { path: "/admin/docs", label: "Documents", icon: "◈" },
  { path: "/admin/test", label: "Test", icon: "◎" },
  { path: "/admin/analytics", label: "Analytics", icon: "📊" },
  { path: "/admin/feedback", label: "Feedback", icon: "💬" },
  { path: "/admin/settings", label: "Persona", icon: "✦" },
];

export function AdminLayout({ dark, children, docCount }: Props) {
  const navigate = useNavigate();
  const location = useLocation();
  const border = dark ? "#1f2937" : "#e5e7eb";
  const text = dark ? "#f3f4f6" : "#111827";
  const muted = dark ? "#6b7280" : "#9ca3af";
  const surface = dark ? "#111118" : "#f9fafb";

  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column", background: dark ? "#0a0a0f" : "#ffffff", overflow: "hidden" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 24px", borderBottom: `1px solid ${border}`, flexShrink: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <div style={{ width: "26px", height: "26px", borderRadius: "7px", background: "linear-gradient(135deg,#3b82f6,#8b5cf6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "11px", fontWeight: 800, color: "white" }}>H</div>
            <span style={{ fontWeight: 700, fontSize: "13px", color: text }}>Admin</span>
          </div>
          <div style={{ width: "1px", height: "18px", background: border }} />
          <nav style={{ display: "flex", gap: "1px" }}>
            {NAV.map(item => {
              const active = location.pathname === item.path;
              return (
                <button key={item.path} onClick={() => navigate(item.path)}
                  style={{ display: "flex", alignItems: "center", gap: "5px", padding: "5px 10px", borderRadius: "7px", border: "none", background: active ? (dark ? "#1f2937" : "#f3f4f6") : "none", color: active ? text : muted, fontSize: "12px", fontWeight: active ? 600 : 400, cursor: "pointer", fontFamily: "inherit", transition: "all 0.15s" }}
                  onMouseEnter={e => { if (!active) e.currentTarget.style.background = dark ? "#111118" : "#f9fafb"; }}
                  onMouseLeave={e => { if (!active) e.currentTarget.style.background = "none"; }}>
                  <span style={{ fontSize: "11px" }}>{item.icon}</span>
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          {docCount !== null && docCount !== undefined && (
            <span style={{ fontSize: "11px", padding: "2px 8px", borderRadius: "20px", background: surface, border: `1px solid ${border}`, color: muted }}>
              {docCount.toLocaleString()} chunks
            </span>
          )}
          <button onClick={() => navigate("/")} style={{ background: "none", border: `1px solid ${border}`, borderRadius: "7px", padding: "5px 12px", fontSize: "12px", color: muted, cursor: "pointer", fontFamily: "inherit" }}>
            ← Chat
          </button>
        </div>
      </div>
      <div style={{ flex: 1, overflow: "hidden" }}>{children}</div>
    </div>
  );
}
