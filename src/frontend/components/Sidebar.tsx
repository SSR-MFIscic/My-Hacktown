import { useNavigate, useLocation } from "react-router-dom";
import { Session } from "../types";
import { PersonaConfig } from "../hooks/usePersona";
import { ThemeToggle } from "./ThemeToggle";

import avatarBtn from "../assets/BOTTONE_AVATAR.png";
import podcastBtn from "../assets/BOTTONE_INTERVISTE-PODCAST.png";
import homepageBtn from "../assets/HOMEPAGE_TITOLO.png";
import oggettiBtn from "../assets/BOTTONE_OGGETTI.png";

interface Props {
  sessions?: Session[];
  activeSessionId?: string;
  onSelectSession?: (id: string) => void;
  onNewSession?: () => void;
  mode: "light" | "dark";
  toggleTheme: () => void;
  persona: PersonaConfig;
}

const PAGES = [
  { id: "overview", path: "/",        image: homepageBtn,  label: "Home"      },
  { id: "chat",     path: "/chat",    image: avatarBtn,    label: "Chat"      },
  { id: "podcast",  path: "/podcast", image: podcastBtn,   label: "Interviste"},
  { id: "objects",  path: "/objects", image: oggettiBtn,   label: "Oggetti"   },
];

export function Sidebar({ sessions = [], activeSessionId, onSelectSession, onNewSession, mode, toggleTheme, persona }: Props) {
  const dark = mode === "dark";
  const navigate = useNavigate();
  const location = useLocation();

  const border = dark ? "#1f2937" : "#e5e7eb";
  const text = dark ? "#f3f4f6" : "#111827";
  const muted = dark ? "#6b7280" : "#9ca3af";
  const bg = dark ? "#0d0d14" : "#f0f4ff";

  const isChat = location.pathname === "/chat";

  return (
    <aside style={{
      width: "260px", flexShrink: 0, height: "100vh",
      display: "flex", flexDirection: "column",
      background: bg,
      borderRight: `1px solid ${border}`,
      overflow: "hidden",
    }}>

      {/* ── Branding ── */}
      <div style={{
        padding: "16px 20px 14px",
        borderBottom: `1px solid ${border}`,
        display: "flex", alignItems: "center", justifyContent: "space-between",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          {persona.avatarImage ? (
            <img src={persona.avatarImage} alt={persona.name}
              style={{ width: "36px", height: "36px", borderRadius: "50%", objectFit: "cover", flexShrink: 0, boxShadow: `0 2px 10px ${persona.accentColor}60` }} />
          ) : (
            <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: `linear-gradient(135deg, ${persona.accentColor}, #8b5cf6)`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "14px", fontWeight: 800, color: "white", flexShrink: 0 }}>
              {persona.avatar.length === 1 ? persona.avatar : "●"}
            </div>
          )}
          <span style={{ fontWeight: 800, fontSize: "15px", color: text, letterSpacing: "-0.3px" }}>{persona.name}</span>
        </div>
        <ThemeToggle mode={mode} toggle={toggleTheme} />
      </div>

      {/* ── Nav circles ── */}
      <nav style={{ padding: "20px 16px 16px", display: "flex", flexDirection: "column", gap: "4px", borderBottom: `1px solid ${border}` }}>
        {PAGES.map(page => {
          const active = location.pathname === page.path;
          return (
            <button key={page.path} onClick={() => navigate(page.path)}
              title={page.label}
              style={{
                display: "flex", flexDirection: "row", alignItems: "center", gap: "12px",
                padding: "8px 12px", borderRadius: "14px", border: "none",
                background: active
                  ? (dark ? "#1a1a3a" : "#e8eeff")
                  : "none",
                cursor: "pointer", fontFamily: "inherit", transition: "all 0.18s",
                outline: active ? `2px solid ${persona.accentColor}` : "2px solid transparent",
              }}
              onMouseEnter={e => {
                if (!active) e.currentTarget.style.background = dark ? "#1a1a2e" : "#eef1ff";
              }}
              onMouseLeave={e => {
                if (!active) e.currentTarget.style.background = "none";
              }}>

              {/* circular image badge */}
              <div style={{
                width: "44px", height: "44px", borderRadius: "50%",
                overflow: "hidden",
                border: active ? `3px solid ${persona.accentColor}` : `3px solid ${dark ? "#2d2d4a" : "#dde3ff"}`,
                boxShadow: active
                  ? `0 0 0 3px ${persona.accentColor}30, 0 4px 16px ${persona.accentColor}40`
                  : `0 2px 8px rgba(0,0,0,0.12)`,
                transition: "all 0.18s",
                background: dark ? "#1a1a2e" : "#ffffff",
                display: "flex", alignItems: "center", justifyContent: "center",
                flexShrink: 0,
              }}>
                <img src={page.image} alt={page.label}
                  style={{ width: "100%", height: "100%", objectFit: "cover", transition: "transform 0.18s", transform: active ? "scale(1.08)" : "scale(1)" }} />
              </div>

              <span style={{
                fontSize: "13px", fontWeight: active ? 700 : 500,
                color: active ? (dark ? "#a5b4fc" : persona.accentColor) : (dark ? "#d1d5db" : "#374151"),
                transition: "color 0.15s",
              }}>
                {page.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* ── Chat sessions ── */}
      {isChat && (
        <>
          {onNewSession && (
            <div style={{ padding: "10px 16px 4px" }}>
              <button onClick={onNewSession}
                style={{
                  width: "100%", display: "flex", alignItems: "center", gap: "8px",
                  padding: "8px 12px", borderRadius: "10px",
                  border: `1.5px dashed ${border}`,
                  background: "none", color: muted, fontSize: "12px",
                  cursor: "pointer", fontFamily: "inherit", transition: "all 0.15s",
                }}
                onMouseEnter={e => { e.currentTarget.style.background = dark ? "#1f2937" : "#f3f4f6"; e.currentTarget.style.color = text; }}
                onMouseLeave={e => { e.currentTarget.style.background = "none"; e.currentTarget.style.color = muted; }}>
                <span style={{ fontSize: "16px", lineHeight: 1 }}>+</span>
                Nuova chat
              </button>
            </div>
          )}
          <nav style={{ flex: 1, overflowY: "auto", padding: "4px 16px 8px", display: "flex", flexDirection: "column", gap: "1px" }}>
            {sessions.length > 0 && (
              <p style={{ fontSize: "10px", fontWeight: 700, color: muted, textTransform: "uppercase", letterSpacing: "0.08em", padding: "8px 4px 4px", margin: 0 }}>Recenti</p>
            )}
            {sessions.map(session => (
              <button key={session.id} onClick={() => onSelectSession?.(session.id)}
                style={{
                  width: "100%", textAlign: "left", padding: "7px 10px",
                  borderRadius: "8px", border: "none",
                  background: session.id === activeSessionId ? (dark ? "#1f2937" : "#e8eeff") : "none",
                  cursor: "pointer", color: session.id === activeSessionId ? text : muted,
                  fontSize: "12px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                  transition: "all 0.15s", fontFamily: "inherit",
                  borderLeft: session.id === activeSessionId ? `3px solid ${persona.accentColor}` : "3px solid transparent",
                }}
                onMouseEnter={e => { if (session.id !== activeSessionId) e.currentTarget.style.background = dark ? "#1a1a2e" : "#f3f4f6"; }}
                onMouseLeave={e => { if (session.id !== activeSessionId) e.currentTarget.style.background = "none"; }}>
                {session.title}
              </button>
            ))}
          </nav>
        </>
      )}

      {!isChat && <div style={{ flex: 1 }} />}

      {/* ── Admin ── */}
      <div style={{ padding: "10px 16px 14px", borderTop: `1px solid ${border}` }}>
        <button onClick={() => navigate("/admin")}
          style={{
            width: "100%", textAlign: "left", display: "flex", alignItems: "center", gap: "10px",
            padding: "8px 12px", borderRadius: "10px", border: "none",
            background: "none", color: muted, fontSize: "12px",
            cursor: "pointer", fontFamily: "inherit", transition: "all 0.15s",
          }}
          onMouseEnter={e => { e.currentTarget.style.background = dark ? "#1f2937" : "#f3f4f6"; e.currentTarget.style.color = text; }}
          onMouseLeave={e => { e.currentTarget.style.background = "none"; e.currentTarget.style.color = muted; }}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0 }}>
            <circle cx="8" cy="8" r="2.5" stroke="currentColor" strokeWidth="1.5"/>
            <path d="M8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M2.9 2.9l1.1 1.1M12 12l1.1 1.1M2.9 13.1l1.1-1.1M12 4l1.1-1.1" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
          </svg>
          Admin
        </button>
      </div>

    </aside>
  );
}
