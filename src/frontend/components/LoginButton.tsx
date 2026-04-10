import { useNavigate } from "react-router-dom";

interface Props { dark: boolean; }

  const navigate = useNavigate();
  return (
    <button
      onClick={() => navigate("/admin")}
      aria-label="Maintainer login"
      style={{
        position: "fixed",
        bottom: "20px",
        right: "20px",
        width: "32px",
        height: "32px",
        borderRadius: "50%",
        background: dark ? "#111118" : "#ffffff",
        border: `1px solid ${dark ? "#1f2937" : "#e5e7eb"}`,
        color: dark ? "#374151" : "#d1d5db",
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "13px",
        zIndex: 100,
        transition: "all 0.2s",
        boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
      }}
      onMouseEnter={e => {
        e.currentTarget.style.color = "#3b82f6";
        e.currentTarget.style.borderColor = "#3b82f6";
      }}
      onMouseLeave={e => {
        e.currentTarget.style.color = dark ? "#374151" : "#d1d5db";
        e.currentTarget.style.borderColor = dark ? "#1f2937" : "#e5e7eb";
      }}
    >
      ⚙
    </button>
  );
}
