import { useState, useRef } from "react";
import { Sidebar } from "../components/Sidebar";
import { useTheme } from "../hooks/useTheme";
import { usePersona } from "../hooks/usePersona";
import { orologio, pc, chiesa, zaino, mappa, penna, biliardino, testa } from "./descriptions";

import orologioImg from "../assets/OGG_OROLOGIO.png";
import pcImg from "../assets/OGG_PC.png";
import chiesaImg from "../assets/OGG_CHIESA.png";
import zainoImg from "../assets/OGG_ZAINO.png";
import mappaImg from "../assets/OGG_MAPPA.png";
import biliordinoImg from "../assets/OGG_Biliardino.png";
import pennaImg from "../assets/OGG_PENNA.png";
import testaImg from "../assets/OGG_TESTINA.png";

import audioOrologio from "../assets/AUDIO_OROLOGIO.mp3";
import audioPc from "../assets/AUDIO_PC.mp3";
import audioChiesa from "../assets/AUDIO_CHIESA.mp3";
import audioZaino from "../assets/AUDIO_ZAINO.mp3";
import audioMappa from "../assets/AUDIO_MAPPA.mp3";
import audioBiliardino from "../assets/AUDIO_BILIARDINO.mp3";
import audioPenna from "../assets/AUDIO_PENNA.mp3";
import audioTesta from "../assets/AUDIO_MANICHINO.mp3";

const CARDS = [
  { image: orologioImg, title: "L'orologio della scuola", description: orologio,   audio: audioOrologio   },
  { image: pcImg,        title: "Il PC",                   description: pc,          audio: audioPc         },
  { image: chiesaImg,    title: "Chiesa di Don Bosco",      description: chiesa,      audio: audioChiesa     },
  { image: zainoImg,     title: "Lo zaino",                 description: zaino,       audio: audioZaino      },
  { image: mappaImg,     title: "La mappa del mondo",       description: mappa,       audio: audioMappa      },
  { image: biliordinoImg,title: "Il biliardino",            description: biliardino,  audio: audioBiliardino },
  { image: pennaImg,     title: "La penna",                 description: penna,       audio: audioPenna      },
  { image: testaImg,     title: "La testina",               description: testa,       audio: audioTesta      },
];

function AudioButton({ src, accentColor }: { src: string; accentColor: string }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);

  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      audio.currentTime = 0;
      setPlaying(false);
    } else {
      audio.play();
      setPlaying(true);
    }
  };

  return (
    <>
      <audio ref={audioRef} src={src} onEnded={() => setPlaying(false)} />
      <button
        onClick={toggle}
        title={playing ? "Pausa audio" : "Ascolta descrizione"}
        style={{
          width: "36px", height: "36px", borderRadius: "50%",
          border: `2px solid ${accentColor}`,
          background: playing ? accentColor : "transparent",
          color: playing ? "white" : accentColor,
          cursor: "pointer", display: "flex", alignItems: "center",
          justifyContent: "center", fontSize: "14px",
          transition: "all 0.2s",
          boxShadow: playing ? `0 0 12px ${accentColor}60` : "none",
          flexShrink: 0,
        }}
        onMouseEnter={e => {
          if (!playing) {
            e.currentTarget.style.background = `${accentColor}20`;
          }
        }}
        onMouseLeave={e => {
          if (!playing) {
            e.currentTarget.style.background = "transparent";
          }
        }}
      >
        {playing ? "■" : "▶"}
      </button>
    </>
  );
}

export function ObjectsPage() {
  const { mode, toggle } = useTheme();
  const persona = usePersona();
  const dark = mode === "dark";
  const [selected, setSelected] = useState<number | null>(null);

  const border = dark ? "#1f2937" : "#e5e7eb";
  const text = dark ? "#f3f4f6" : "#111827";
  const muted = dark ? "#6b7280" : "#9ca3af";

  const selectedCard = selected !== null ? CARDS[selected] : null;

  return (
    <div style={{ display: "flex", height: "100vh", overflow: "hidden", background: dark ? "#0a0a0f" : "#ffffff" }}>
      <Sidebar mode={mode} toggleTheme={toggle} persona={persona} />

      <div style={{ flex: 1, overflowY: "auto", padding: "32px 40px", background: dark ? "#0a0a0f" : "#ffffff" }}>
        <div style={{ maxWidth: "1000px", margin: "0 auto" }}>

          <div style={{ marginBottom: "32px" }}>
            <h1 style={{ margin: "0 0 6px", fontSize: "22px", fontWeight: 700, color: text, letterSpacing: "-0.4px" }}>Oggetti</h1>
            <p style={{ margin: 0, fontSize: "14px", color: muted }}>Clicca su un oggetto per scoprire la sua storia.</p>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "28px 20px", justifyItems: "center" }}>
            {CARDS.map((card, i) => (
              <div key={i} onClick={() => setSelected(i)}
                style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px", cursor: "pointer" }}>

                <div style={{
                  width: "140px", height: "140px", borderRadius: "50%",
                  border: `3px solid ${border}`,
                  background: dark ? "#111118" : "#f3f4f6",
                  overflow: "hidden",
                  transition: "border-color 0.2s, transform 0.2s, box-shadow 0.2s",
                  flexShrink: 0,
                }}
                  onMouseEnter={e => {
                    const el = e.currentTarget as HTMLDivElement;
                    el.style.borderColor = persona.accentColor;
                    el.style.transform = "scale(1.06)";
                    el.style.boxShadow = `0 8px 28px ${persona.accentColor}40`;
                  }}
                  onMouseLeave={e => {
                    const el = e.currentTarget as HTMLDivElement;
                    el.style.borderColor = border;
                    el.style.transform = "scale(1)";
                    el.style.boxShadow = "none";
                  }}
                >
                  <img src={card.image} alt={card.title}
                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                </div>

                <p style={{ margin: 0, fontSize: "12px", fontWeight: 600, color: text, textAlign: "center", maxWidth: "120px", lineHeight: "1.4" }}>
                  {card.title}
                </p>

                {/* audio button on card */}
                <AudioButton src={card.audio} accentColor={persona.accentColor} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* modal */}
      {selectedCard !== null && (
        <div onClick={() => setSelected(null)}
          style={{ position: "fixed", inset: 0, zIndex: 100, background: "rgba(0,0,0,0.65)", backdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", padding: "32px" }}>
          <div onClick={e => e.stopPropagation()}
            style={{ background: dark ? "#111118" : "#ffffff", borderRadius: "20px", border: `1px solid ${border}`, width: "100%", maxWidth: "720px", maxHeight: "88vh", overflow: "hidden", display: "flex", flexDirection: "column", boxShadow: "0 32px 80px rgba(0,0,0,0.4)" }}>

            <div style={{ padding: "28px 0 16px", display: "flex", justifyContent: "center", position: "relative", background: dark ? "#0d0d14" : "#f8faff" }}>
              <div style={{ width: "120px", height: "120px", borderRadius: "50%", overflow: "hidden", border: `3px solid ${persona.accentColor}`, boxShadow: `0 0 0 4px ${persona.accentColor}20` }}>
                <img src={selectedCard.image} alt={selectedCard.title}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              </div>
              <button onClick={() => setSelected(null)}
                style={{ position: "absolute", top: "12px", right: "12px", width: "32px", height: "32px", borderRadius: "50%", background: "rgba(0,0,0,0.4)", border: "none", color: "white", fontSize: "16px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>×</button>
            </div>

            <div style={{ padding: "20px 32px", overflowY: "auto", flex: 1 }}>
              <h2 style={{ margin: "0 0 10px", fontSize: "20px", fontWeight: 700, color: text, textAlign: "center" }}>{selectedCard.title}</h2>

              {/* audio button in modal */}
              <div style={{ display: "flex", justifyContent: "center", marginBottom: "16px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "8px 16px", borderRadius: "20px", background: dark ? "#1a1a2e" : "#f0f4ff", border: `1px solid ${dark ? "#2d2d4a" : "#dde3ff"}` }}>
                  <AudioButton src={selectedCard.audio} accentColor={persona.accentColor} />
                  <span style={{ fontSize: "12px", color: muted }}>Ascolta la descrizione</span>
                </div>
              </div>

              {selectedCard.description ? (
                <p style={{ margin: 0, fontSize: "15px", color: dark ? "#9ca3af" : "#4b5563", lineHeight: "1.8" }}>{selectedCard.description}</p>
              ) : (
                <p style={{ margin: 0, fontSize: "14px", color: muted, textAlign: "center", fontStyle: "italic" }}>Descrizione in arrivo...</p>
              )}
            </div>

            <div style={{ padding: "14px 32px 20px", borderTop: `1px solid ${border}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <button onClick={() => setSelected(s => s !== null && s > 0 ? s - 1 : CARDS.length - 1)}
                style={{ background: dark ? "#1f2937" : "#f3f4f6", border: `1px solid ${border}`, borderRadius: "8px", padding: "7px 16px", fontSize: "13px", color: text, cursor: "pointer", fontFamily: "inherit" }}>← Precedente</button>
              <span style={{ fontSize: "12px", color: muted }}>{selected !== null ? selected + 1 : 0} / {CARDS.length}</span>
              <button onClick={() => setSelected(s => s !== null && s < CARDS.length - 1 ? s + 1 : 0)}
                style={{ background: dark ? "#1f2937" : "#f3f4f6", border: `1px solid ${border}`, borderRadius: "8px", padding: "7px 16px", fontSize: "13px", color: text, cursor: "pointer", fontFamily: "inherit" }}>Successivo →</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
