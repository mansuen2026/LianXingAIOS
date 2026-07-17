import type { RecordedAudio, SpeechToTextResult } from "./VoiceTypes";

export type SpeechToTextProviderName = "mock-stt" | "whisper-cpp";

export interface SpeechToTextHealth {
  healthy: boolean;
  provider: SpeechToTextProviderName;
  code: string | null;
  component: string;
  message: string;
  language: string | null;
  threads: number | null;
  timeoutMs: number | null;
  checks: SpeechToTextHealthCheck[];
}

export interface SpeechToTextHealthCheck {
  id: string;
  label: string;
  status: "PASS" | "WARNING" | "ERROR" | "UNKNOWN";
  message: string;
}

export interface SpeechToTextProvider {
  name(): SpeechToTextProviderName;
  health(): Promise<boolean>;
  healthDetails?(): Promise<SpeechToTextHealth>;
  transcribe(audio: RecordedAudio): Promise<SpeechToTextResult>;
  cancel(): void;
}
