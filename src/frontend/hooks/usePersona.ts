import { useState, useEffect, createContext, useContext } from "react";
import logoImg from "../assets/AVATAR.png";

export interface PersonaConfig {
  name: string;
  avatar: string;
  avatarImage: string;
  systemPrompt: string;
  welcomeMessage: string;
  suggestedQuestions: string[];
  accentColor: string;
}

export const DEFAULT_PERSONA: PersonaConfig = {
  name: "HackAvventura",
  avatar: "H",
  systemPrompt: "Sei un assistente utile. Rispondi usando il contesto qui sotto.\nSe il contesto non contiene la risposta, rispondi con le tue conoscenze e segnalalo.",
  welcomeMessage: "Come posso aiutarti?",
  suggestedQuestions: [
    "Quali argomenti sono nella base di conoscenza?",
    "Dammi un riassunto di quello che sai",
    "A quali domande puoi rispondere?",
  ],
  accentColor: "#3b82f6",
  avatarImage: logoImg,
};

export const PersonaContext = createContext<PersonaConfig>(DEFAULT_PERSONA);

export function usePersona() {
  return useContext(PersonaContext);
}

export function usePersonaLoader() {
  const persona = DEFAULT_PERSONA;
  const loaded = true;
  const reload = () => {};
  return { persona, loaded, reload };
}
