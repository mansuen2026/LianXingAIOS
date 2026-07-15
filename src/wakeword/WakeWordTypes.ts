export type WakeWordState = "disabled" | "idle" | "listening" | "detected" | "cooldown" | "error";

export interface WakeWordConfiguration {
  wakePhrase: string;
  enabled: boolean;
  cooldownMs: number;
  sensitivity: number;
  autoStartConversation: boolean;
}

export interface WakeWordSnapshot {
  state: WakeWordState;
  config: WakeWordConfiguration;
  lastDetectedAt: string | null;
  cooldownEndsAt: string | null;
  error: string | null;
}

export interface WakeWordAudioSource {
  start(): Promise<void>;
  stop(): Promise<string>;
  cancel(): void;
  dispose(): void;
}

export type ConversationStartTrigger = () => Promise<void>;
