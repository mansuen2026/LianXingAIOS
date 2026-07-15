export type VoiceErrorCode =
  | "VOICE_UNSUPPORTED"
  | "PERMISSION_DENIED"
  | "PERMISSION_DISMISSED"
  | "NO_MICROPHONE"
  | "DEVICE_UNAVAILABLE"
  | "RECORDING_ALREADY_ACTIVE"
  | "RECORDING_NOT_ACTIVE"
  | "RECORDING_FAILED"
  | "EMPTY_RECORDING"
  | "AUDIO_TOO_LARGE"
  | "CANCELLED"
  | "TRANSCRIPTION_FAILED"
  | "UNKNOWN_VOICE_ERROR";

export type VoiceErrorCauseCategory =
  | "support"
  | "permission"
  | "device"
  | "recording"
  | "audio"
  | "transcription"
  | "cancelled"
  | "unknown";

export class VoiceError extends Error {
  constructor(
    public readonly code: VoiceErrorCode,
    public readonly safeMessage: string,
    public readonly causeCategory: VoiceErrorCauseCategory,
  ) {
    super(safeMessage);
    this.name = "VoiceError";
  }
}

export function normalizeVoiceError(error: unknown): VoiceError {
  if (error instanceof VoiceError) return error;
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError") {
      return new VoiceError(
        "PERMISSION_DENIED",
        "Microphone permission was denied. Enable it in system settings to retry.",
        "permission",
      );
    }
    if (error.name === "AbortError") {
      return new VoiceError(
        "PERMISSION_DISMISSED",
        "The microphone permission request was dismissed.",
        "permission",
      );
    }
    if (error.name === "NotFoundError") {
      return new VoiceError(
        "NO_MICROPHONE",
        "No microphone is available.",
        "device",
      );
    }
    if (error.name === "NotReadableError" || error.name === "OverconstrainedError") {
      return new VoiceError(
        "DEVICE_UNAVAILABLE",
        "The microphone is currently unavailable.",
        "device",
      );
    }
  }
  return new VoiceError(
    "UNKNOWN_VOICE_ERROR",
    "Voice input could not be completed.",
    "unknown",
  );
}
