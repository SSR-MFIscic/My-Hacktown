export default interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

export default interface Session {
  id: string;
  title: string;
  createdAt: Date;
  messages: Message[];
}
