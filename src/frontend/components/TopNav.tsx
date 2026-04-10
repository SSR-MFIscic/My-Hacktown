import { useNavigate } from "react-router-dom";
import { ThemeToggle } from "./ThemeToggle";
import { usePersona } from "../hooks/usePersona";

interface Props {
  dark: boolean;
  mode: "light" | "dark";
  toggleTheme: () => void;
  activePage: "chat" | "overview" | "objects";
}

const PAGES = [
  { id: "chat", label: "Chat", path: "/" },
  { id: "overview", label: "Overview", path: "/overview" },
  { id: "objects", label: "Objects", path: "/objects" },
];

export function TopNav({ dark, mode, toggleTheme, activePage }: Props) {
  const navigate = useNavigate();
  const persona = usePersona();
  const border = dark ? "#1f2937" : "#e5e7eb";
  const text = dark ? "#f3f4f6" : "#111827";
  const muted = dark ? "#6b7280" : "#9ca3af";

  return (
    <header style={{ display: "flex", alignItems: "center", padding: "0 20px", height: "48px", borderBottom: `1px solid ${border}`, background: dark ? "#0a0a0f" : "#ffffff", flexShrink: 0, gap: "16px", zIndex: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: "8px", marginRight: "8px" }}>
        <div style={{ width: "24px", height: "24px", borderRadius: "7px", background: persona.accentColor, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: 800, color: "white" }}>
          {persona.avatar.length === 1 ? persona.avatar : "●"}
        </div>
        <span style={{ fontWeight: 700, fontSize: "14px", color: text }}>{persona.name}</span>
      </div>

      <div style={{ width: "1px", height: "18px", background: border }} />

      <nav style={{ display: "flex", gap: "2px" }}>
        {PAGES.map(page => {
          const active = activePage === page.id;
          return (
            <button key={page.id} onClick={() => navigate(page.path)}
              style={{ padding: "5px 12px", borderRadius: "7px", border: "none", background: active ? (dark ? "#1f2937" : "#f3f4f6") : "none", color: active ? text : muted, fontSize: "13px", fontWeight: active ? 600 : 400, cursor: "pointer", fontFamily: "inherit", transition: "all 0.15s" }}
              onMouseEnter={e => { if (!active) e.currentTarget.style.background = dark ? "#111118" : "#f9fafb"; }}
              onMouseLeave={e => { if (!active) e.currentTarget.style.background = "none"; }}>
              {page.label}
            </button>
          );
        })}
      </nav>

      <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: "8px" }}>
        <ThemeToggle mode={mode} toggle={toggleTheme} />
      </div>
    </header>
  );
}
