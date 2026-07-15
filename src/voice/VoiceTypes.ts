export type VoiceInputState =
  | "idle"
  | "requesting_permission"
  | "ready"
  | "recording"
  | "processing"
  | "completed"
  | "cancelled"
  | "error"
  | "unsupported";

export type MicrophonePermissionState =
  | "granted"
  | "denied"
  | "prompt"
  | "unknown"
  | "unsupported";

export type AudioFormat =
  | "audio/webm;codecs=opus"
  | "audio/webm"
  | "audio/ogg;codecs=opus"
  | "unknown"
  | (string & {});

export interface MicrophoneDevice {
  deviceId: string;
  label: string;
  isDefault: boolean;
}

export interface RecordedAudio {
  blob: Blob;
  mimeType: AudioFormat;
  durationMs: number;
  sizeBytes: number;
  createdAt: string;
}

export interface SpeechToTextResult {
  transcript: string;
  provider: string;
  confidence: number | null;
}

export interface VoiceInputResult extends SpeechToTextResult {
  audio: RecordedAudio;
}

export interface VoiceInputStatus {
  state: VoiceInputState;
  permission: MicrophonePermissionState;
  durationMs: number;
  result: VoiceInputResult | null;
  error: {
    code: string;
    safeMessage: string;
    causeCategory: string;
  } | null;
}
