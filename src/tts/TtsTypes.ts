export type SpeechProviderName = "mock-speech" | "system-speech";

export type SpeechStatus = "idle" | "speaking" | "paused" | "error" | "unsupported";

export interface SpeechVoice {
  id: string;
  name: string;
  language: string;
  default: boolean;
}

export interface SpeechPreferences {
  voice: string | null;
  language: string | null;
  rate: number;
  pitch: number;
  volume: number;
}

export interface SpeechState {
  status: SpeechStatus;
  error: string | null;
}

export type SpeechStateListener = (state: SpeechState) => void;

export const DEFAULT_SPEECH_PREFERENCES: SpeechPreferences = {
  voice: null,
  language: null,
  rate: 1,
  pitch: 1,
  volume: 1,
};
