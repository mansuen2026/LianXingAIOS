export type WakeWordState =
  | "disabled"
  | "initializing"
  | "idle-listening"
  | "detected"
  | "paused"
  | "error";

export interface WakeWordConfiguration {
  enabled: boolean;
  wakePhrase: "憐星";
  sensitivity: number;
  cooldownMs: number;
  microphoneDeviceId: "default";
  bargeIn: boolean;
}

export interface WakeWordHealth {
  healthy: boolean;
  provider: string;
  message: string;
  recognizer: string | null;
  microphone: string | null;
  localOnly: true;
}

export interface WakeWordDetection {
  confidence: number;
  detectedAt: string;
}

export interface WakeWordSnapshot {
  state: WakeWordState;
  config: WakeWordConfiguration;
  health: WakeWordHealth | null;
  lastDetectedAt: string | null;
  error: string | null;
}

export type WakeWordProviderEvent =
  | { type: "detected"; detection: WakeWordDetection }
  | { type: "error"; message: string };

export type WakeWordProviderListener = (event: WakeWordProviderEvent) => void;

export interface WakeWordProvider {
  readonly name: string;
  initialize(config: WakeWordConfiguration): Promise<WakeWordHealth>;
  start(): Promise<void>;
  stop(): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  health(): Promise<WakeWordHealth>;
  subscribe(listener: WakeWordProviderListener): () => void;
  dispose(): Promise<void>;
}
