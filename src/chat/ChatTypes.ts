import type { ChatMessage, ProviderErrorCode } from "../providers/types";

export interface ChatSessionSnapshot {
  conversationId: string;
  messages: readonly ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface ChatSendResult {
  message: ChatMessage | null;
  error: ChatError | null;
}

export interface ChatError {
  code: ProviderErrorCode | "invalid_message" | "unknown";
  message: string;
}
