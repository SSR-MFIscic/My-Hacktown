import { PersonaConfig } from "../hooks/usePersona";

interface Props {
  persona: PersonaConfig;
  size?: number;
  radius?: string;
}

export function AvatarImg({ persona, size = 28, radius = "50%" }: Props) {
  if (persona.avatarImage) {
    return (
      <img
        src={persona.avatarImage}
        alt={persona.name}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: radius,
          objectFit: "cover",
          flexShrink: 0,
          display: "block",
        }}
      />
    );
  }

  // fallback to colored circle with letter
  return (
    <div style={{
      width: `${size}px`,
      height: `${size}px`,
      borderRadius: radius,
      background: persona.accentColor,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontSize: `${Math.round(size * 0.4)}px`,
      fontWeight: 800,
      color: "white",
      flexShrink: 0,
    }}>
      {persona.avatar.length === 1 ? persona.avatar : "●"}
    </div>
  );
}
