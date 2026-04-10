interface Props {
  mode: "light" | "dark";
  toggle: () => void;
}

export function ThemeToggle({ mode, toggle }: Props) {
  return (
    <button
      onClick={toggle}
      aria-label="Toggle theme"
      style={{
        background: "none",
        border: "none",
        cursor: "pointer",
        width: "32px",
        height: "32px",
        borderRadius: "8px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "14px",
        color: mode === "dark" ? "#9ca3af" : "#6b7280",
        transition: "background 0.2s",
      }}
      onMouseEnter={e => (e.currentTarget.style.background = mode === "dark" ? "#1f2937" : "#f3f4f6")}
      onMouseLeave={e => (e.currentTarget.style.background = "none")}
    >
      {mode === "dark" ? "☀" : "☾"}
    </button>
  );
}
