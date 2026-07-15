import type { ConversationSessionSnapshot } from "./ConversationTypes";

export type ConversationEventType =
  | "ConversationStarted"
  | "UserSpeechStarted"
  | "UserSpeechFinished"
  | "ThinkingStarted"
  | "ThinkingFinished"
  | "AssistantSpeakingStarted"
  | "AssistantSpeakingFinished"
  | "ConversationCancelled"
  | "ConversationCompleted"
  | "ConversationError";

export interface ConversationEvent {
  type: ConversationEventType;
  session: ConversationSessionSnapshot;
  timestamp: string;
  message?: string;
}

export type ConversationEventListener = (event: ConversationEvent) => void;
