import type {
  SpeechPreferences,
  SpeechProviderName,
  SpeechState,
  SpeechStateListener,
  SpeechVoice,
} from "./TtsTypes";

export interface TextToSpeechProvider {
  name(): SpeechProviderName;
  health(): Promise<boolean>;
  speak(text: string): Promise<void>;
  pause(): void;
  resume(): void;
  stop(): void;
  getVoices(): Promise<SpeechVoice[]>;
  getStatus(): SpeechState;
  setPreferences(preferences: Partial<SpeechPreferences>): void;
  subscribe(listener: SpeechStateListener): () => void;
  dispose(): void;
}
