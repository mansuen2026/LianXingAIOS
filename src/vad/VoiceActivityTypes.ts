export interface VoiceActivityHealth {
  healthy: boolean;
  provider: string;
  message: string;
  localOnly: true;
}

export interface VoiceActivitySample {
  energy: number;
  confidence: number;
  silenceDurationMs: number;
}

export type VoiceActivityEvent =
  | { type: "speech-started"; sample: VoiceActivitySample }
  | { type: "speech-ended"; sample: VoiceActivitySample }
  | { type: "activity"; sample: VoiceActivitySample }
  | { type: "error"; message: string };

export type VoiceActivityListener = (event: VoiceActivityEvent) => void;

export interface VoiceActivityProvider {
  readonly name: string;
  health(): Promise<VoiceActivityHealth>;
  start(stream?: MediaStream): Promise<void>;
  stop(): Promise<void>;
  subscribe(listener: VoiceActivityListener): () => void;
  dispose(): Promise<void>;
}
