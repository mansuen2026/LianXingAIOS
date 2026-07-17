import { invoke } from "@tauri-apps/api/core";
import type {
  SpeechToTextProvider,
  SpeechToTextHealth,
  SpeechToTextProviderName,
} from "./SpeechToTextProvider";
import { VoiceError } from "./VoiceError";
import type { RecordedAudio, SpeechToTextResult } from "./VoiceTypes";

interface WhisperHealthResponse {
  configured: boolean;
  message: string;
  provider: string;
  code?: string;
  component: string;
  language?: string;
  threads?: number;
  timeoutMs?: number;
  checks?: Array<{ id: string; label: string; status: string; message: string }>;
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
    return (await this.healthDetails()).healthy;
  }

  async healthDetails(): Promise<SpeechToTextHealth> {
    try {
      const response = await invoke<WhisperHealthResponse>("whisper_health");
      const health = {
        healthy: response.configured,
        provider: this.name(),
        code: response.code ?? null,
        component: response.component,
        message: response.message,
        language: response.language ?? null,
        threads: response.threads ?? null,
        timeoutMs: response.timeoutMs ?? null,
        checks: (response.checks ?? []).map((check) => ({
          id: check.id,
          label: check.label,
          status: normalizeHealthStatus(check.status),
          message: check.message,
        })),
      };
      if (isDevelopmentRuntime()) console.info("Whisper health result", health.code ?? "healthy");
      return health;
    } catch (error) {
      if (isDevelopmentRuntime()) console.error("Whisper health request failed");
      return {
        healthy: false,
        provider: this.name(),
        code: "WHISPER_HEALTH_FAILED",
        component: "health",
        message: "Whisper health validation failed.",
        language: null,
        threads: null,
        timeoutMs: null,
        checks: [],
      };
    }
  }

  async transcribe(audio: RecordedAudio): Promise<SpeechToTextResult> {
    this.cancel();
    const requestId = crypto.randomUUID();
    this.activeRequestId = requestId;
    try {
      if (isDevelopmentRuntime()) console.info("Whisper transcription invoked");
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

function normalizeHealthStatus(value: string): "PASS" | "WARNING" | "ERROR" | "UNKNOWN" {
  return value === "PASS" || value === "WARNING" || value === "ERROR" || value === "UNKNOWN"
    ? value
    : "UNKNOWN";
}

function isDevelopmentRuntime(): boolean {
  return typeof location !== "undefined" && location.hostname === "localhost" && Boolean(location.port);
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
    WHISPER_TIMEOUT: "Local speech recognition took too long.",
    WHISPER_EXECUTION_FAILED: "Whisper.cpp could not transcribe the recording.",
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
