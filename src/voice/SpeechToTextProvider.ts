import type { RecordedAudio, SpeechToTextResult } from "./VoiceTypes";

export type SpeechToTextProviderName = "mock-stt" | "whisper-cpp";

export interface SpeechToTextProvider {
  name(): SpeechToTextProviderName;
  health(): Promise<boolean>;
  transcribe(audio: RecordedAudio): Promise<SpeechToTextResult>;
  cancel(): void;
}
