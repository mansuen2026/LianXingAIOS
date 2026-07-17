export type AgentMessageKind = "delegation" | "result" | "control";

export interface AgentMessage<T = unknown> {
  id: string;
  kind: AgentMessageKind;
  sender: "lianxing" | string;
  recipient: "lianxing" | string;
  payload: T;
  createdAt: string;
}

export function createAgentMessage<T>(kind: AgentMessageKind, sender: string, recipient: string, payload: T): AgentMessage<T> {
  return { id: crypto.randomUUID(), kind, sender, recipient, payload, createdAt: new Date().toISOString() };
}
