import { useRef, useState } from "react";
import homepageTitolo from "../assets/HOMEPAGE_TITOLO.png";
import MainVideo from "../assets/VIDEO.mp4";
import { Sidebar } from "../components/Sidebar";
import { useTheme } from "../hooks/useTheme";
import { usePersona } from "../hooks/usePersona";

function VideoCard({ src, title, dark, accent }: {
  src: string; title: string; dark: boolean; accent: string;
}) {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const ref = useRef<HTMLVideoElement>(null);
  const border = dark ? "#1f2937" : "#e5e7eb";
  const text = dark ? "#f3f4f6" : "#111827";

  const togglePlay = () => {
    if (!ref.current) return;
    if (playing) { ref.current.pause(); setPlaying(false); }
    else { ref.current.play(); setPlaying(true); }
  };

  return (
    <div style={{
      borderRadius: "16px", overflow: "hidden",
      border: `2px solid ${playing ? accent : border}`,
      background: "#000",
      boxShadow: playing ? `0 0 0 3px ${accent}20, 0 8px 32px ${accent}15` : "none",
      transition: "all 0.3s",
    }}>
      <div style={{ position: "relative", cursor: "pointer" }} onClick={togglePlay}>
        <video ref={ref} src={src}
          style={{ width: "100%", aspectRatio: "16/9", objectFit: "contain", display: "block", background: "#000" }}
          onTimeUpdate={() => { if (ref.current) { const p = (ref.current.currentTime / ref.current.duration) * 100; setProgress(isNaN(p) ? 0 : p); } }}
          onEnded={() => { setPlaying(false); setProgress(0); }}
        />
        {!playing && (
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.35)", backdropFilter: "blur(2px)" }}>
            <div style={{
              width: "68px", height: "68px", borderRadius: "50%",
              background: `radial-gradient(circle at 35% 35%, ${accent}ee, ${accent}99)`,
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: "26px", color: "white",
              boxShadow: `0 4px 24px ${accent}60, 0 0 48px ${accent}30`,
            }}>▶</div>
          </div>
        )}
        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: "3px", background: "rgba(255,255,255,0.1)" }}>
          <div style={{ height: "100%", background: accent, width: `${progress}%`, transition: "width 0.1s linear" }} />
        </div>
      </div>
      {title && (
        <div style={{ padding: "10px 16px", background: dark ? "#111118" : "#f9fafb" }}>
          <p style={{ margin: 0, fontSize: "13px", fontWeight: 600, color: text }}>{title}</p>
        </div>
      )}
    </div>
  );
}

export function OverviewPage() {
  const { mode, toggle } = useTheme();
  const persona = usePersona();
  const dark = mode === "dark";

  const text = dark ? "#f3f4f6" : "#111827";
  const muted = dark ? "#6b7280" : "#9ca3af";
  const border = dark ? "#1f2937" : "#e5e7eb";

  return (
    <div style={{ display: "flex", height: "100vh", overflow: "hidden", background: dark ? "#0a0a0f" : "#ffffff" }}>
      <Sidebar mode={mode} toggleTheme={toggle} persona={persona} />

      <div style={{ flex: 1, overflowY: "auto", background: dark ? "#0a0a0f" : "#ffffff" }}>

        {/* hero */}
        <div style={{ background: dark ? "#0d0d18" : "#eef2ff", borderBottom: `1px solid ${border}`, position: "relative", overflow: "hidden" }}>
          <div style={{ position: "absolute", top: "-60px", right: "-60px", width: "300px", height: "300px", borderRadius: "50%", background: `${persona.accentColor}15`, filter: "blur(60px)", pointerEvents: "none" }} />
          <div style={{ position: "absolute", bottom: "-40px", left: "20%", width: "200px", height: "200px", borderRadius: "50%", background: "#8b5cf620", filter: "blur(40px)", pointerEvents: "none" }} />
          
          <div style={{ position: "relative" }}>
            <img src={homepageTitolo} alt={persona.name}
              style={{ width: "100%", objectFit: "contain", display: "block" }} />
            <div style={{ padding: "12px 48px 24px", textAlign: "center" }}>
              <p style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: dark ? "#a5b4fc" : "#4f46e5", letterSpacing: "0.01em" }}>
                sfida 3: dagli oggetti racconto del Ciofs
              </p>
            </div>
          </div>
        </div>
        {/* main video */}
        <div style={{ maxWidth: "760px", margin: "0 auto", padding: "48px 48px 60px" }}>
          <div style={{ marginBottom: "16px" }}>
            <h2 style={{ margin: "0 0 4px", fontSize: "16px", fontWeight: 700, color: text }}>Video introduttivo</h2>
            <p style={{ margin: 0, fontSize: "13px", color: muted }}>Il video di presentazione del progetto</p>
          </div>
          <VideoCard src={MainVideo} title="" dark={dark} accent={persona.accentColor} />
        </div>
      </div>
    </div>
  );
}
