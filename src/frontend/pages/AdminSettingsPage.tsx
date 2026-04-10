import { useState, useEffect, useCallback } from "react";
import { AdminLayout } from "../components/AdminLayout";
import { AdminLogin } from "../components/AdminLogin";
import { useAdminAuth } from "../hooks/useAdminAuth";
import { PersonaConfig, DEFAULT_PERSONA } from "../hooks/usePersona";

const INGEST_SECRET = import.meta.env.VITE_INGEST_SECRET ?? "";

const ACCENT_PRESETS = [
  { label: "Blue", value: "#3b82f6" },
  { label: "Purple", value: "#8b5cf6" },
  { label: "Teal", value: "#14b8a6" },
  { label: "Green", value: "#22c55e" },
  { label: "Rose", value: "#f43f5e" },
  { label: "Orange", value: "#f97316" },
  { label: "Indigo", value: "#6366f1" },
  { label: "Cyan", value: "#06b6d4" },
];

function useThemeDetect() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  useEffect(() => {
    const obs = new MutationObserver(() => setDark(document.documentElement.classList.contains("dark")));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);
  return dark;
}

export function AdminSettingsPage() {
  const { authed, login } = useAdminAuth();
  const dark = useThemeDetect();
  const [form, setForm] = useState<PersonaConfig>(DEFAULT_PERSONA);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [newQuestion, setNewQuestion] = useState("");

  const border = dark ? "#1f2937" : "#e5e7eb";
  const text = dark ? "#f3f4f6" : "#111827";
  const muted = dark ? "#6b7280" : "#9ca3af";
  const surface = dark ? "#111118" : "#f9fafb";
  const surface2 = dark ? "#1a1a28" : "#f3f4f6";

  const fetchPersona = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/persona");
      const data = await res.json();
      setForm({ ...DEFAULT_PERSONA, ...data });
    } catch { } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (authed) fetchPersona(); }, [authed, fetchPersona]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await fetch("/api/admin/persona", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-ingest-secret": INGEST_SECRET },
        body: JSON.stringify(form),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => setForm(DEFAULT_PERSONA);

  const addQuestion = () => {
    if (!newQuestion.trim()) return;
    setForm(f => ({ ...f, suggestedQuestions: [...f.suggestedQuestions, newQuestion.trim()] }));
    setNewQuestion("");
  };

  const removeQuestion = (i: number) =>
    setForm(f => ({ ...f, suggestedQuestions: f.suggestedQuestions.filter((_, idx) => idx !== i) }));

  const inputStyle: React.CSSProperties = {
    background: surface, border: `1px solid ${border}`, borderRadius: "10px",
    padding: "10px 14px", fontSize: "14px", color: text, outline: "none",
    fontFamily: "inherit", width: "100%", transition: "border-color 0.2s",
    boxSizing: "border-box",
  };

  const labelStyle: React.CSSProperties = {
    fontSize: "12px", fontWeight: 600, color: text,
    textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "6px", display: "block",
  };

  const hintStyle: React.CSSProperties = {
    fontSize: "11px", color: muted, marginTop: "4px", lineHeight: "1.5",
  };

  if (!authed) return <AdminLogin dark={dark} onLogin={login} />;

  return (
    <AdminLayout dark={dark}>
      <div style={{ height: "100%", display: "flex", overflow: "hidden" }}>

        <div style={{ flex: 1, overflowY: "auto", padding: "24px" }}>
          {loading ? (
            <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "40px 0", justifyContent: "center" }}>
              <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#3b82f6", animation: "pulse 1s infinite" }} />
              <span style={{ fontSize: "13px", color: muted }}>Loading persona...</span>
            </div>
          ) : (
            <div style={{ maxWidth: "600px", display: "flex", flexDirection: "column", gap: "28px" }}>

              <div>
                <span style={{ fontSize: "16px", fontWeight: 700, color: text }}>AI persona</span>
                <p style={{ margin: "4px 0 0", fontSize: "12px", color: muted }}>
                  Customize how the AI assistant presents itself to users. Changes take effect immediately after saving.
                </p>
              </div>

              <div style={{ padding: "20px", borderRadius: "14px", border: `1px solid ${border}`, background: surface, display: "flex", flexDirection: "column", gap: "20px" }}>
                <p style={{ margin: 0, fontSize: "12px", fontWeight: 600, color: muted, textTransform: "uppercase", letterSpacing: "0.06em" }}>Identity</p>

                <div>
                  <label style={labelStyle}>Assistant name</label>
                  <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                    placeholder="e.g. Hacktown, Aria, Assistant"
                    style={inputStyle}
                    onFocus={e => e.currentTarget.style.borderColor = form.accentColor}
                    onBlur={e => e.currentTarget.style.borderColor = border}
                  />
                  <p style={hintStyle}>This name appears in the sidebar, chat header, and message bubbles.</p>
                </div>

                <div>
                  <label style={labelStyle}>Avatar letter</label>
                  <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                    <input value={form.avatar} onChange={e => setForm(f => ({ ...f, avatar: e.target.value.slice(0, 2) }))}
                      placeholder="H"
                      style={{ ...inputStyle, width: "80px", textAlign: "center", fontSize: "18px", fontWeight: 700 }}
                      onFocus={e => e.currentTarget.style.borderColor = form.accentColor}
                      onBlur={e => e.currentTarget.style.borderColor = border}
                    />
                    <div style={{ width: "44px", height: "44px", borderRadius: "50%", background: form.accentColor, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "18px", fontWeight: 800, color: "white", flexShrink: 0 }}>
                      {form.avatar || "?"}
                    </div>
                    <p style={{ ...hintStyle, margin: 0 }}>1–2 characters shown in the avatar circle.</p>
                  </div>
                </div>

                <div>
                  <label style={labelStyle}>Accent color</label>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    {ACCENT_PRESETS.map(p => (
                      <button key={p.value} onClick={() => setForm(f => ({ ...f, accentColor: p.value }))} title={p.label}
                        style={{ width: "32px", height: "32px", borderRadius: "50%", background: p.value, border: form.accentColor === p.value ? `3px solid ${dark ? "#fff" : "#111"}` : "3px solid transparent", cursor: "pointer", transition: "transform 0.15s", transform: form.accentColor === p.value ? "scale(1.15)" : "scale(1)" }}
                      />
                    ))}
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <input type="color" value={form.accentColor} onChange={e => setForm(f => ({ ...f, accentColor: e.target.value }))}
                        style={{ width: "32px", height: "32px", borderRadius: "50%", border: "none", cursor: "pointer", background: "none", padding: 0 }}
                      />
                      <span style={{ fontSize: "11px", color: muted, fontFamily: "monospace" }}>{form.accentColor}</span>
                    </div>
                  </div>
                  <p style={hintStyle}>Used for the avatar, send button, active states, and user message bubbles.</p>
                </div>
              </div>

              <div style={{ padding: "20px", borderRadius: "14px", border: `1px solid ${border}`, background: surface, display: "flex", flexDirection: "column", gap: "20px" }}>
                <p style={{ margin: 0, fontSize: "12px", fontWeight: 600, color: muted, textTransform: "uppercase", letterSpacing: "0.06em" }}>Behavior</p>

                <div>
                  <label style={labelStyle}>System prompt</label>
                  <textarea value={form.systemPrompt} onChange={e => setForm(f => ({ ...f, systemPrompt: e.target.value }))}
                    rows={6}
                    placeholder="You are a helpful assistant..."
                    style={{ ...inputStyle, resize: "vertical", lineHeight: "1.6" }}
                    onFocus={e => e.currentTarget.style.borderColor = form.accentColor}
                    onBlur={e => e.currentTarget.style.borderColor = border}
                  />
                  <p style={hintStyle}>
                    This is sent to the LLM as the system instruction on every request. The retrieved context is automatically appended after this prompt — don't include a "Context:" placeholder.
                  </p>
                </div>

                <div>
                  <label style={labelStyle}>Welcome message</label>
                  <input value={form.welcomeMessage} onChange={e => setForm(f => ({ ...f, welcomeMessage: e.target.value }))}
                    placeholder="How can I help you?"
                    style={inputStyle}
                    onFocus={e => e.currentTarget.style.borderColor = form.accentColor}
                    onBlur={e => e.currentTarget.style.borderColor = border}
                  />
                  <p style={hintStyle}>The headline shown on the empty chat screen before the user sends their first message.</p>
                </div>
              </div>

              <div style={{ padding: "20px", borderRadius: "14px", border: `1px solid ${border}`, background: surface, display: "flex", flexDirection: "column", gap: "16px" }}>
                <div>
                  <p style={{ margin: "0 0 4px", fontSize: "12px", fontWeight: 600, color: muted, textTransform: "uppercase", letterSpacing: "0.06em" }}>Suggested questions</p>
                  <p style={hintStyle}>Shown as clickable prompts on the empty chat screen. Max 5 recommended.</p>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  {form.suggestedQuestions.map((q, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px 12px", borderRadius: "8px", background: surface2, border: `1px solid ${border}` }}>
                      <span style={{ fontSize: "12px", opacity: 0.4 }}>◇</span>
                      <span style={{ flex: 1, fontSize: "13px", color: text }}>{q}</span>
                      <button onClick={() => removeQuestion(i)}
                        style={{ background: "none", border: "none", color: muted, cursor: "pointer", fontSize: "15px", padding: "2px 6px", lineHeight: 1 }}
                        onMouseEnter={e => e.currentTarget.style.color = "#ef4444"}
                        onMouseLeave={e => e.currentTarget.style.color = muted}>×</button>
                    </div>
                  ))}
                </div>

                <div style={{ display: "flex", gap: "8px" }}>
                  <input value={newQuestion} onChange={e => setNewQuestion(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && addQuestion()}
                    placeholder="Add a suggested question..."
                    style={{ ...inputStyle, flex: 1 }}
                    onFocus={e => e.currentTarget.style.borderColor = form.accentColor}
                    onBlur={e => e.currentTarget.style.borderColor = border}
                  />
                  <button onClick={addQuestion} disabled={!newQuestion.trim()}
                    style={{ background: form.accentColor, color: "white", border: "none", borderRadius: "10px", padding: "10px 16px", fontSize: "13px", fontWeight: 600, cursor: newQuestion.trim() ? "pointer" : "not-allowed", fontFamily: "inherit", opacity: newQuestion.trim() ? 1 : 0.5, flexShrink: 0 }}>
                    Add
                  </button>
                </div>
              </div>

              <div style={{ display: "flex", gap: "10px" }}>
                <button onClick={handleSave} disabled={saving}
                  style={{ flex: 1, background: saved ? "#22c55e" : form.accentColor, color: "white", border: "none", borderRadius: "12px", padding: "13px", fontSize: "14px", fontWeight: 600, cursor: saving ? "not-allowed" : "pointer", fontFamily: "inherit", transition: "background 0.3s" }}>
                  {saving ? "Saving..." : saved ? "✓ Saved" : "Save persona"}
                </button>
                <button onClick={handleReset}
                  style={{ background: "none", border: `1px solid ${border}`, borderRadius: "12px", padding: "13px 20px", fontSize: "14px", color: muted, cursor: "pointer", fontFamily: "inherit" }}
                  onMouseEnter={e => e.currentTarget.style.borderColor = "#ef4444"}
                  onMouseLeave={e => e.currentTarget.style.borderColor = border}>
                  Reset
                </button>
              </div>

            </div>
          )}
        </div>

        <div style={{ width: "320px", flexShrink: 0, borderLeft: `1px solid ${border}`, display: "flex", flexDirection: "column", background: surface, overflow: "hidden" }}>
          <div style={{ padding: "14px 16px", borderBottom: `1px solid ${border}` }}>
            <span style={{ fontSize: "12px", fontWeight: 600, color: text }}>Live preview</span>
            <p style={{ margin: "3px 0 0", fontSize: "11px", color: muted }}>How the chat will look to users</p>
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "12px", background: dark ? "#0a0a0f" : "#ffffff" }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px", padding: "20px 0", textAlign: "center" }}>
              <div style={{ width: "44px", height: "44px", borderRadius: "14px", background: form.accentColor, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "18px", fontWeight: 800, color: "white", boxShadow: `0 6px 16px ${form.accentColor}40` }}>
                {form.avatar || "?"}
              </div>
              <p style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: dark ? "#f9fafb" : "#111827" }}>{form.welcomeMessage || "How can I help you?"}</p>
            </div>

            {form.suggestedQuestions.slice(0, 3).map((q, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 12px", borderRadius: "10px", border: `1px solid ${dark ? "#1f2937" : "#e5e7eb"}`, background: dark ? "#0f0f18" : "#fafafa" }}>
                <span style={{ fontSize: "12px", opacity: 0.4 }}>◇</span>
                <span style={{ fontSize: "12px", color: dark ? "#9ca3af" : "#6b7280" }}>{q}</span>
              </div>
            ))}

            <div style={{ marginTop: "8px", display: "flex", flexDirection: "column", gap: "12px" }}>
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <div style={{ padding: "8px 12px", borderRadius: "14px 14px 4px 14px", background: form.accentColor, color: "white", fontSize: "12px", maxWidth: "200px" }}>
                  Hello, what can you help with?
                </div>
              </div>
              <div style={{ display: "flex", gap: "8px" }}>
                <div style={{ width: "22px", height: "22px", borderRadius: "50%", background: form.accentColor, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "9px", fontWeight: 800, color: "white", flexShrink: 0 }}>
                  {form.avatar || "?"}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                  <span style={{ fontSize: "11px", fontWeight: 600, color: dark ? "#f3f4f6" : "#111827" }}>{form.name || "Assistant"}</span>
                  <div style={{ padding: "8px 12px", borderRadius: "14px 14px 14px 4px", background: dark ? "#1f2937" : "#f3f4f6", color: dark ? "#e5e7eb" : "#374151", fontSize: "12px", maxWidth: "200px", lineHeight: "1.5" }}>
                    I'm here to help! I have access to a curated knowledge base and can answer your questions.
                  </div>
                </div>
              </div>
            </div>

            <div style={{ marginTop: "auto", padding: "10px 12px", background: dark ? "#111118" : "#ffffff", borderRadius: "12px", border: `1px solid ${dark ? "#1f2937" : "#e5e7eb"}`, display: "flex", alignItems: "center", gap: "8px" }}>
              <span style={{ fontSize: "12px", color: dark ? "#4b5563" : "#d1d5db", flex: 1 }}>Message {form.name || "Assistant"}...</span>
              <div style={{ width: "26px", height: "26px", borderRadius: "8px", background: form.accentColor, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "14px", color: "white" }}>↑</div>
            </div>
          </div>
        </div>
      </div>
      <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }`}</style>
    </AdminLayout>
  );
}
