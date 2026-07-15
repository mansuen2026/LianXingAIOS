import type { WakeWordSnapshot } from "./WakeWordTypes";

export type WakeWordEventType =
  | "WakeListeningStarted"
  | "WakeListeningStopped"
  | "WakeDetected"
  | "WakeIgnored"
  | "WakeCooldownStarted"
  | "WakeCooldownFinished"
  | "WakeError";

export interface WakeWordEvent {
  type: WakeWordEventType;
  snapshot: WakeWordSnapshot;
  timestamp: string;
  transcript?: string;
}

export type WakeWordEventListener = (event: WakeWordEvent) => void;
