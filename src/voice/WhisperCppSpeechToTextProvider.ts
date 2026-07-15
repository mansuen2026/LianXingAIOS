import { invoke } from "@tauri-apps/api/core";
import type {
  SpeechToTextProvider,
  SpeechToTextProviderName,
} from "./SpeechToTextProvider";
import { VoiceError } from "./VoiceError";
import type { RecordedAudio, SpeechToTextResult } from "./VoiceTypes";

interface WhisperHealthResponse {
  configured: boolean;
  message: string;
  provider: string;
}

interface WhisperTranscribeResponse {
  requestId: string;
  transcript: string;
  language?: string;
  durationMs?: number;
  provider: string;
}

interface WhisperBackendError {
  code: string;
  message: string;
  requestId: string;
}

export class WhisperCppSpeechToTextProvider implements SpeechToTextProvider {
  private activeRequestId: string | null = null;

  name(): SpeechToTextProviderName {
    return "whisper-cpp";
  }

  async health(): Promise<boolean> {
    try {
      const response = await invoke<WhisperHealthResponse>("whisper_health");
      return response.configured;
    } catch {
      return false;
    }
  }

  async transcribe(audio: RecordedAudio): Promise<SpeechToTextResult> {
    this.cancel();
    const requestId = crypto.randomUUID();
    this.activeRequestId = requestId;
    try {
      const bytes = Array.from(new Uint8Array(await audio.blob.arrayBuffer()));
      const response = await invoke<WhisperTranscribeResponse>("whisper_transcribe", {
        request: {
          requestId,
          audio: bytes,
          mimeType: audio.mimeType,
        },
      });
      if (!response.transcript.trim()) {
        throw new VoiceError(
          "TRANSCRIPTION_FAILED",
          "Local speech recognition returned no text.",
          "transcription",
        );
      }
      return {
        transcript: response.transcript.trim(),
        provider: this.name(),
        confidence: null,
      };
    } catch (error) {
      throw normalizeWhisperError(error);
    } finally {
      if (this.activeRequestId === requestId) this.activeRequestId = null;
    }
  }

  cancel(): void {
    const requestId = this.activeRequestId;
    if (!requestId) return;
    this.activeRequestId = null;
    void invoke("whisper_cancel", { requestId }).catch(() => undefined);
  }
}

function normalizeWhisperError(error: unknown): VoiceError {
  if (error instanceof VoiceError) return error;
  const backend = isBackendError(error) ? error : null;
  if (backend?.code === "CANCELLED") {
    return new VoiceError("CANCELLED", "Voice processing was cancelled.", "cancelled");
  }
  const safeMessages: Record<string, string> = {
    WHISPER_NOT_CONFIGURED: "Whisper.cpp is not configured.",
    WHISPER_EXECUTABLE_NOT_FOUND: "The Whisper.cpp executable was not found.",
    WHISPER_MODEL_NOT_FOUND: "The Whisper model was not found.",
    FFMPEG_NOT_FOUND: "FFmpeg is required for local speech recognition.",
    AUDIO_CONVERSION_FAILED: "The recorded audio could not be prepared.",
    TIMEOUT: "Local speech recognition took too long.",
    EMPTY_TRANSCRIPT: "Local speech recognition returned no text.",
    INVALID_AUDIO: "The recorded audio is not supported.",
  };
  return new VoiceError(
    "TRANSCRIPTION_FAILED",
    backend ? (safeMessages[backend.code] ?? "Local speech recognition failed.") : "Local speech recognition failed.",
    "transcription",
  );
}

function isBackendError(error: unknown): error is WhisperBackendError {
  return Boolean(
    error &&
      typeof error === "object" &&
      "code" in error &&
      typeof error.code === "string" &&
      "requestId" in error &&
      typeof error.requestId === "string",
  );
}
