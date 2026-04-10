import { Sidebar } from "../components/Sidebar";
import { ChatWindow } from "../components/ChatWindow";
import { useChat } from "../hooks/useChat";
import { useTheme } from "../hooks/useTheme";
import { usePersona } from "../hooks/usePersona";

export function ChatPage() {
  const { sessions, activeSession, activeSessionId, loading, streamingId, newSession, sendMessage, sendReaction, setActiveSessionId } = useChat();
  const { mode, toggle } = useTheme();
  const persona = usePersona();
  const dark = mode === "dark";

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh", overflow: "hidden" }}>
      <div style={{ display: "flex", flex: 1, overflow: "hidden", minHeight: 0 }}>
        <Sidebar
          sessions={sessions}
          activeSessionId={activeSessionId}
          onSelectSession={setActiveSessionId}
          onNewSession={newSession}
          mode={mode}
          toggleTheme={toggle}
          persona={persona}
        />
        <div style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column", minWidth: 0 }}>
          <ChatWindow
            session={activeSession}
            loading={loading}
            streamingId={streamingId}
            onSend={sendMessage}
            onReact={sendReaction}
            dark={dark}
            persona={persona}
          />
        </div>
      </div>
    </div>
  );
}
