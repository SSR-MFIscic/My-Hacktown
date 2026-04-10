import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { PersonaContext } from './hooks/usePersona.ts'
import { usePersonaLoader } from './hooks/usePersona.ts'

function Root() {
  const { persona, loaded } = usePersonaLoader();
  if (!loaded) return null;
  return (
    <PersonaContext.Provider value={persona}>
      <App />
    </PersonaContext.Provider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
