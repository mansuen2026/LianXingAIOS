import type { ContinuousSessionSnapshot } from "./ConversationSessionManager";

export type ConversationSessionEventType =
  | "ConversationSessionStarted" | "ConversationTurnStarted" | "ConversationTurnFinished"
  | "ConversationWaiting" | "ConversationTimeout" | "ConversationEnded"
  | "ConversationCancelled" | "ConversationRestarted" | "ConversationError";

export interface ConversationSessionEvent {
  type: ConversationSessionEventType;
  session: ContinuousSessionSnapshot;
  timestamp: string;
  reason?: string;
}

export type ConversationSessionEventListener = (event: ConversationSessionEvent) => void;
