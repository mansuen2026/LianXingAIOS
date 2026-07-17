import type { SpeechToTextProvider } from "./SpeechToTextProvider";
import type { SpeechToTextHealth } from "./SpeechToTextProvider";
import { VoiceError, normalizeVoiceError } from "./VoiceError";
import { VoiceRecorder } from "./VoiceRecorder";
import type {
  MicrophoneDevice,
  MicrophonePermissionState,
  RecordedAudio,
  VoiceInputResult,
  VoiceInputState,
  VoiceInputStatus,
} from "./VoiceTypes";

type StatusListener = (status: VoiceInputStatus) => void;

export class VoiceInputService {
  private status: VoiceInputStatus = {
    state: "idle",
    permission: "unknown",
    durationMs: 0,
    result: null,
    error: null,
  };
  private lastRecording: RecordedAudio | null = null;
  private readonly listeners = new Set<StatusListener>();
  private durationInterval: ReturnType<typeof setInterval> | null = null;
  private disposed = false;

  constructor(
    private readonly recorder: VoiceRecorder,
    private speechToText: SpeechToTextProvider,
  ) {}

  async initialize(): Promise<VoiceInputStatus> {
    if (!this.recorder.isSupported()) {
      return this.update({ state: "unsupported", permission: "unsupported" });
    }
    const permission = await this.recorder.getPermissionState();
    return this.update({
      state: permission === "granted" ? "ready" : "idle",
      permission,
    });
  }

  async requestPermission(): Promise<MicrophonePermissionState> {
    this.ensureNotDisposed();
    this.transition("requesting_permission", ["idle", "ready", "error", "cancelled", "completed"]);
    try {
      const permission = await this.recorder.requestPermission();
      this.update({ state: "ready", permission, error: null });
      return permission;
    } catch (error) {
      const normalized = normalizeVoiceError(error);
      this.fail(normalized);
      throw normalized;
    }
  }

  async listMicrophones(): Promise<MicrophoneDevice[]> {
    this.ensureNotDisposed();
    return this.recorder.listMicrophones();
  }

  async providerHealth(): Promise<boolean> {
    return this.speechToText.health();
  }

  setSpeechToTextProvider(provider: SpeechToTextProvider): void {
    if (this.status.state === "recording" || this.status.state === "processing") {
      throw new VoiceError(
        "RECORDING_ALREADY_ACTIVE",
        "Finish the current voice operation before changing providers.",
        "transcription",
      );
    }
    this.speechToText.cancel();
    this.speechToText = provider;
    this.clearResult();
  }

  async startRecording(): Promise<void> {
    this.ensureNotDisposed();
    if (this.status.state === "recording" || this.status.state === "processing") {
      throw new VoiceError(
        "RECORDING_ALREADY_ACTIVE",
        "A microphone recording is already active.",
        "recording",
      );
    }
    if (this.status.permission !== "granted") {
      await this.requestPermission();
    }

    this.lastRecording = null;
    this.transition("recording", ["ready", "completed", "cancelled", "error"]);
    try {
      await this.recorder.start(
        () => void this.completeRecording().catch(() => undefined),
        (error) => this.fail(error),
      );
      this.startDurationUpdates();
    } catch (error) {
      const normalized = normalizeVoiceError(error);
      this.fail(normalized);
      throw normalized;
    }
  }

  async stopRecording(): Promise<VoiceInputResult> {
    this.ensureNotDisposed();
    if (this.status.state !== "recording") {
      throw new VoiceError(
        "RECORDING_NOT_ACTIVE",
        "No microphone recording is active.",
        "recording",
      );
    }
    return this.completeRecording();
  }

  cancelRecording(): void {
    this.ensureNotDisposed();
    if (this.status.state !== "recording" && this.status.state !== "processing") return;
    this.stopDurationUpdates();
    this.recorder.cancel();
    this.speechToText.cancel();
    this.lastRecording = null;
    this.update({ state: "cancelled", durationMs: 0, result: null, error: null });
    this.update({ state: "ready" });
  }

  getProviderName() { return this.speechToText.name(); }

  async providerHealthDetails(): Promise<SpeechToTextHealth> {
    if (this.speechToText.healthDetails) return this.speechToText.healthDetails();
    const healthy = await this.speechToText.health();
    return { healthy, provider: this.speechToText.name(), code: healthy ? null : "WHISPER_HEALTH_FAILED", component: "health", message: healthy ? "Speech recognition is available." : "Speech recognition is unavailable.", language: null, threads: null, timeoutMs: null, checks: [] };
  }

  async transcribeLastRecording(): Promise<VoiceInputResult> {
    this.ensureNotDisposed();
    if (!this.lastRecording) {
      throw new VoiceError("EMPTY_RECORDING", "No audio is available to process.", "audio");
    }
    this.update({ state: "processing", error: null });
    try {
      const transcription = await this.speechToText.transcribe(this.lastRecording);
      const result: VoiceInputResult = {
        audio: this.lastRecording,
        ...transcription,
      };
      this.update({ state: "completed", result, error: null });
      return result;
    } catch (error) {
      const normalized = normalizeTranscriptionError(error);
      this.fail(normalized);
      throw normalized;
    }
  }

  getStatus(): VoiceInputStatus {
    return { ...this.status };
  }

  getActiveAudioStream(): MediaStream | null {
    return this.recorder.getActiveStream();
  }

  clearError(): void {
    if (!this.status.error) return;
    this.update({
      state: this.status.permission === "granted" ? "ready" : "idle",
      error: null,
    });
  }

  clearResult(): void {
    this.lastRecording = null;
    this.update({
      state: this.recorder.isSupported() ? "ready" : "unsupported",
      durationMs: 0,
      result: null,
      error: null,
    });
  }

  subscribe(listener: StatusListener): () => void {
    this.listeners.add(listener);
    listener(this.getStatus());
    return () => this.listeners.delete(listener);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stopDurationUpdates();
    this.recorder.dispose();
    this.speechToText.cancel();
    this.lastRecording = null;
    this.listeners.clear();
  }

  private async completeRecording(): Promise<VoiceInputResult> {
    this.stopDurationUpdates();
    this.update({ state: "processing", durationMs: this.recorder.getDurationMs() });
    try {
      this.lastRecording = await this.recorder.stop();
      return await this.transcribeLastRecording();
    } catch (error) {
      const normalized = normalizeVoiceError(error);
      this.fail(normalized);
      throw normalized;
    }
  }

  private transition(next: VoiceInputState, allowed: readonly VoiceInputState[]): void {
    if (!allowed.includes(this.status.state)) {
      throw new VoiceError(
        "RECORDING_FAILED",
        "Voice input is not ready for that action.",
        "recording",
      );
    }
    this.update({ state: next, error: null });
  }

  private update(changes: Partial<VoiceInputStatus>): VoiceInputStatus {
    this.status = { ...this.status, ...changes };
    if (!this.disposed) {
      const snapshot = this.getStatus();
      this.listeners.forEach((listener) => listener(snapshot));
    }
    return this.getStatus();
  }

  private fail(error: VoiceError): void {
    this.stopDurationUpdates();
    this.recorder.cancel();
    this.update({
      state: error.code === "VOICE_UNSUPPORTED" ? "unsupported" : "error",
      permission: error.code === "PERMISSION_DENIED" ? "denied" : this.status.permission,
      error: {
        code: error.code,
        safeMessage: error.safeMessage,
        causeCategory: error.causeCategory,
      },
    });
  }

  private startDurationUpdates(): void {
    this.stopDurationUpdates();
    this.durationInterval = setInterval(() => {
      if (this.status.state === "recording") {
        this.update({ durationMs: this.recorder.getDurationMs() });
      }
    }, 250);
  }

  private stopDurationUpdates(): void {
    if (this.durationInterval) clearInterval(this.durationInterval);
    this.durationInterval = null;
  }

  private ensureNotDisposed(): void {
    if (this.disposed) {
      throw new VoiceError(
        "VOICE_UNSUPPORTED",
        "Voice input is no longer available.",
        "support",
      );
    }
  }
}

function normalizeTranscriptionError(error: unknown): VoiceError {
  if (error instanceof VoiceError) return error;
  const normalized = normalizeVoiceError(error);
  if (normalized.code === "CANCELLED" || normalized.code === "EMPTY_RECORDING") return normalized;
  return new VoiceError(
    "TRANSCRIPTION_FAILED",
    "The mock transcription could not be completed.",
    "transcription",
  );
}
