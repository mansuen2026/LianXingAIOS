export type SpeechProviderName = "mock-speech" | "browser-speech" | "windows-speech";
export type TtsErrorCode =
  | "VOICE_PLAYBACK_FAILED"
  | "VOICE_UNSUPPORTED"
  | "VOICE_INTERRUPTED"
  | "UNKNOWN_VOICE_ERROR";

export class TtsError extends Error {
  constructor(
    readonly code: TtsErrorCode,
    readonly safeMessage: string,
  ) {
    super(safeMessage);
    this.name = "TtsError";
  }
}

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
  language: "zh-CN",
  rate: 1,
  pitch: 1,
  volume: 1,
};
