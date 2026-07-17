import type { ChatMessage, ProviderName } from "../providers/types";
import type { ToolRouter } from "../tools/ToolRouter";
import type { ToolResult } from "../tools/ToolResult";
import type { ToolRequest } from "../tools/ToolTypes";
import type { KnowledgeEngine } from "../knowledge/KnowledgeEngine";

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

export interface ConversationTranscription {
  transcript: string;
  confidence: number | null;
}

export interface ConversationOptions {
  providerName?: ProviderName;
  timeoutMs?: number;
  toolRouter?: ToolRouter;
  knowledge?: Promise<KnowledgeEngine>;
  privateSession?: boolean;
  projectId?: string;
}

export interface ConversationFutureHooks {
  onTurnCompleted?: (result: ConversationTurnResult) => void;
  onToolCompleted?: (request: ToolRequest, result: ToolResult) => void;
}
