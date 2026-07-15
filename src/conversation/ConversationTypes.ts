import type { ChatMessage, ProviderName } from "../providers/types";

export type ConversationState =
  | "idle"
  | "listening"
  | "processing"
  | "thinking"
  | "speaking"
  | "paused"
  | "cancelled"
  | "completed"
  | "error";

export interface ConversationSessionSnapshot {
  sessionId: string;
  conversationId: string;
  startedAt: string;
  lastActivity: string;
  currentState: ConversationState;
  turnCount: number;
}

export interface ConversationTurnResult {
  userText: string;
  assistantMessage: ChatMessage | null;
  error: string | null;
}

export interface ConversationOptions {
  providerName?: ProviderName;
  timeoutMs?: number;
}

export interface ConversationFutureHooks {
  onTurnCompleted?: (result: ConversationTurnResult) => void;
}
