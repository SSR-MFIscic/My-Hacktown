import { useState, useRef } from "react";
import { Sidebar } from "../components/Sidebar";
import { useTheme } from "../hooks/useTheme";
import { usePersona } from "../hooks/usePersona";

import GraficaVideo from "../assets/Int_prof_Grafica.mp4";
import RosasstellaVideo from "../assets/Int_Coordinatrice_Rosastella.mp4";
import PresideVideo from "../assets/Int_Preside.mp4";
import SuoraVideo from "../assets/Int_Suora.mp4";

import AntonioAudio from "../assets/PODCAST_6Antonio.mp3";
import GiadaAudio from "../assets/PODCAST_2giad1.mp3";
import LucaAudio from "../assets/PODCAST_3sally.mp3";
import MariaAudio from "../assets/PODCAST_4Maria.mp3";
import MariannaAudio from "../assets/PODCAST_7Luca.mp3";
import NocerinoAudio from "../assets/PODCAST_1.mp3";
import SallyAudio from "../assets/PODCAST_1marianna.mp3";

import Stud1 from "../assets/POD_STUD1.png";
import Stud2 from "../assets/POD_STUD2.png";
import Stud3 from "../assets/POD_STUD3.png";
import Stud4 from "../assets/POD_STUD4.png";
import Stud5 from "../assets/POD_STUD5.png";
import Stud6 from "../assets/POD_STUD6.png";
import Stud7 from "../assets/POD_STUD7.png";

const VIDEOS = [
  { src: PresideVideo, title: "Intervista Preside", guest: "Preside" },
  { src: GraficaVideo, title: "Professoressa", guest: "Professoressa"},
  { src: RosasstellaVideo, title: "Coordinatrice del Corso", guest: "Coordinatrice del Corso" },
  { src: SuoraVideo, title: "Intervista Suora", guest: "Suor Anna" },
];

const AUDIOS = [
  { src: AntonioAudio, title: "", image: Stud1 },
  { src: GiadaAudio, title: "", image: Stud2 },
  { src: LucaAudio, title: "", image: Stud3 },
  { src: MariaAudio, title: "", image: Stud4 },
  { src: MariannaAudio, title: "", image: Stud5 },
  { src: NocerinoAudio, title: "", image: Stud6 },
  { src: SallyAudio, title: "", image: Stud7 },
];

function PortraitPlayer({ src, title, image, dark, accent }: {
  src: string; title: string; image: string; dark: boolean; accent: string;
}) {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState("0:00");
  const [totalTime, setTotalTime] = useState("0:00");
  const ref = useRef<HTMLAudioElement>(null);
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

  const toggle = () => {
    if (!ref.current) return;
    if (playing) { ref.current.pause(); setPlaying(false); }
    else { ref.current.play(); setPlaying(true); }
  };

  const onTimeUpdate = () => {
    if (!ref.current) return;
    const pct = (ref.current.currentTime / ref.current.duration) * 100;
    setProgress(isNaN(pct) ? 0 : pct);
    setCurrentTime(fmt(ref.current.currentTime));
  };

  const circumference = 2 * Math.PI * 56;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  const text = dark ? "#f3f4f6" : "#111827";
  const muted = dark ? "#6b7280" : "#9ca3af";

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px" }}>
      <audio ref={ref} src={src} onTimeUpdate={onTimeUpdate}
        onLoadedMetadata={() => { if (ref.current) setTotalTime(fmt(ref.current.duration)); }}
        onEnded={() => { setPlaying(false); setProgress(0); setCurrentTime("0:00"); }} />

      {/* portrait orb */}
      <div style={{ position: "relative", width: "128px", height: "128px", cursor: "pointer" }} onClick={toggle}>

        {/* progress ring */}
        <svg width="128" height="128" style={{ position: "absolute", inset: 0, transform: "rotate(-90deg)", zIndex: 2 }}>
          <circle cx="64" cy="64" r="56" fill="none"
            stroke={dark ? "#1f2937" : "#e5e7eb"} strokeWidth="4" />
          <circle cx="64" cy="64" r="56" fill="none"
            stroke={accent} strokeWidth="4"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            style={{ transition: "stroke-dashoffset 0.1s linear" }} />
        </svg>

        {/* spinning ring when playing */}
        {playing && (
          <svg width="128" height="128" style={{ position: "absolute", inset: 0, zIndex: 3, animation: "spin 3s linear infinite" }}>
            <circle cx="64" cy="64" r="56" fill="none"
              stroke={accent} strokeWidth="2" strokeDasharray="8 16"
              strokeLinecap="round" opacity="0.4" />
          </svg>
        )}

        {/* portrait image */}
        <div style={{
          position: "absolute", inset: "8px", borderRadius: "50%",
          overflow: "hidden",
          boxShadow: playing
            ? `0 0 0 2px ${accent}, 0 0 20px ${accent}60, 0 0 40px ${accent}30`
            : "none",
          transition: "box-shadow 0.4s ease",
        }}>
          <img src={image} alt={title}
            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block",
              filter: playing ? "none" : "brightness(0.85) saturate(0.8)",
              transition: "filter 0.3s",
            }} />

          {/* play/pause overlay */}
          <div style={{
            position: "absolute", inset: 0,
            background: playing ? "transparent" : "rgba(0,0,0,0.25)",
            display: "flex", alignItems: "center", justifyContent: "center",
            transition: "background 0.3s",
          }}>
            {!playing && (
              <div style={{
                width: "36px", height: "36px", borderRadius: "50%",
                background: `${accent}dd`,
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: "14px", color: "white",
                boxShadow: `0 2px 12px ${accent}80`,
              }}>▶</div>
            )}
          </div>
        </div>

        {/* equalizer bars when playing */}
        {playing && (
          <div style={{
            position: "absolute", bottom: "6px", left: "50%", transform: "translateX(-50%)",
            display: "flex", gap: "2px", alignItems: "flex-end", zIndex: 4,
          }}>
            {[0, 100, 200, 300].map(d => (
              <div key={d} style={{
                width: "3px", borderRadius: "2px", background: accent,
                animation: `equalizer 0.6s ${d}ms ease-in-out infinite alternate`,
                transformOrigin: "bottom",
              }} />
            ))}
          </div>
        )}
      </div>

      {/* name + time */}
      <div style={{ textAlign: "center" }}>
        <p style={{ margin: "0 0 2px", fontSize: "13px", fontWeight: 700, color: text }}>{title}</p>
        <p style={{ margin: 0, fontSize: "10px", color: muted, fontFamily: "monospace" }}>
          {playing ? `${currentTime} / ${totalTime}` : totalTime || "—"}
        </p>
      </div>
    </div>
  );
}

function VideoCard({ src, title, guest, dark, accent }: {
  src: string; title: string; guest: string; dark: boolean; accent: string;
}) {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const ref = useRef<HTMLVideoElement>(null);
  const border = dark ? "#1f2937" : "#e5e7eb";
  const text = dark ? "#f3f4f6" : "#111827";
  const muted = dark ? "#6b7280" : "#9ca3af";

  const togglePlay = () => {
    if (!ref.current) return;
    if (playing) { ref.current.pause(); setPlaying(false); }
    else { ref.current.play(); setPlaying(true); }
  };

  return (
    <div style={{
      borderRadius: "16px", overflow: "hidden",
      border: `2px solid ${playing ? accent : border}`,
      background: dark ? "#111118" : "#ffffff",
      boxShadow: playing ? `0 0 0 3px ${accent}20, 0 8px 32px ${accent}15` : (dark ? "none" : "0 2px 12px rgba(0,0,0,0.06)"),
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
            <div style={{ width: "60px", height: "60px", borderRadius: "50%", background: `radial-gradient(circle at 35% 35%, ${accent}ee, ${accent}aa)`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "22px", color: "white", boxShadow: `0 4px 20px ${accent}60` }}>▶</div>
          </div>
        )}
        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: "3px", background: "rgba(0,0,0,0.3)" }}>
          <div style={{ height: "100%", background: accent, width: `${progress}%`, transition: "width 0.1s linear" }} />
        </div>
      </div>
      <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <p style={{ margin: "0 0 2px", fontSize: "13px", fontWeight: 700, color: text }}>{title}</p>
          <p style={{ margin: 0, fontSize: "11px", color: muted }}>con {guest}</p>
        </div>
        {playing && (
          <div style={{ display: "flex", gap: "3px", alignItems: "flex-end", height: "20px" }}>
            {[0, 120, 240].map(d => (
              <div key={d} style={{ width: "3px", borderRadius: "2px", background: accent, animation: `equalizer 0.8s ${d}ms ease-in-out infinite alternate`, transformOrigin: "bottom" }} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function PodcastPage() {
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

        <div style={{ padding: "40px 48px 36px", borderBottom: `1px solid ${border}`, background: dark ? "#0d0d18" : "#f8faff" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div style={{ width: "44px", height: "44px", borderRadius: "12px", background: `linear-gradient(135deg, ${persona.accentColor}, #8b5cf6)`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "22px" }}>🎙</div>
            <div>
              <h1 style={{ margin: 0, fontSize: "24px", fontWeight: 800, color: text, letterSpacing: "-0.4px" }}>Podcast</h1>
              <p style={{ margin: 0, fontSize: "13px", color: muted }}>Interviste video e registrazioni audio del progetto</p>
            </div>
          </div>
        </div>

        <div style={{ maxWidth: "800px", margin: "0 auto", padding: "40px 48px 60px", display: "flex", flexDirection: "column", gap: "52px" }}>

          {/* videos */}
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div style={{ paddingBottom: "12px", borderBottom: `1px solid ${border}` }}>
              <h2 style={{ margin: "0 0 4px", fontSize: "16px", fontWeight: 700, color: text }}>🎬 Interviste video</h2>
              <p style={{ margin: 0, fontSize: "13px", color: muted }}>{VIDEOS.length} episodi</p>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
              {VIDEOS.map((v, i) => (
                <VideoCard key={i} src={v.src} title={v.title} guest={v.guest} dark={dark} accent={persona.accentColor} />
              ))}
            </div>
          </div>

          {/* portrait audio players */}
          <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
            <div style={{ paddingBottom: "12px", borderBottom: `1px solid ${border}` }}>
              <h2 style={{ margin: "0 0 4px", fontSize: "16px", fontWeight: 700, color: text }}>🎙 Interviste audio</h2>
              <p style={{ margin: 0, fontSize: "13px", color: muted }}>Clicca sul ritratto per ascoltare</p>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "32px 16px", justifyItems: "center" }}>
              {AUDIOS.map((a, i) => (
                <PortraitPlayer key={i} src={a.src} title={a.title} image={a.image} dark={dark} accent={persona.accentColor} />
              ))}
            </div>
          </div>

        </div>
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes equalizer { from { height: 3px; } to { height: 16px; } }
      `}</style>
    </div>
  );
}
