import { useState } from "react";
import { useNavigate } from "react-router-dom";

interface Props {
  dark: boolean;
  onLogin: (password: string) => boolean;
}

export function AdminLogin({ dark, onLogin }: Props) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const border = dark ? "#1f2937" : "#e5e7eb";
  const text = dark ? "#f3f4f6" : "#111827";
  const muted = dark ? "#6b7280" : "#9ca3af";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onLogin(password)) {
      setError("Incorrect password");
      setPassword("");
    }
  };

  return (
    <div style={{ height: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: dark ? "#0a0a0f" : "#f9fafb" }}>
      <form onSubmit={handleSubmit} style={{ width: "100%", maxWidth: "340px", display: "flex", flexDirection: "column", gap: "14px", padding: "0 24px" }}>
        <div style={{ marginBottom: "8px" }}>
          <h1 style={{ margin: "0 0 4px", fontSize: "20px", fontWeight: 700, color: text }}>Sign in</h1>
          <p style={{ margin: 0, fontSize: "13px", color: muted }}>Maintainer access only</p>
        </div>
        <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus
          style={{ background: dark ? "#111118" : "#ffffff", border: `1px solid ${border}`, borderRadius: "10px", padding: "11px 14px", fontSize: "14px", color: text, outline: "none", fontFamily: "inherit" }}
          onFocus={e => e.currentTarget.style.borderColor = "#3b82f6"}
          onBlur={e => e.currentTarget.style.borderColor = border}
        />
        {error && <p style={{ margin: 0, fontSize: "12px", color: "#ef4444" }}>{error}</p>}
        <button type="submit" style={{ background: "#3b82f6", color: "#fff", border: "none", borderRadius: "10px", padding: "11px", fontSize: "14px", fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
          Continue
        </button>
        <button type="button" onClick={() => navigate("/")} style={{ background: "none", border: "none", fontSize: "13px", color: muted, cursor: "pointer", fontFamily: "inherit" }}>
          ← Back to chat
        </button>
      </form>
    </div>
  );
}
