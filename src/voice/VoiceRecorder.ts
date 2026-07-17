import { VoiceError, normalizeVoiceError } from "./VoiceError";
import type {
  AudioFormat,
  MicrophoneDevice,
  MicrophonePermissionState,
  RecordedAudio,
} from "./VoiceTypes";

export const MAX_RECORDING_DURATION_MS = 120_000;
export const MAX_AUDIO_SIZE_BYTES = 25 * 1024 * 1024;

const AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
};

const PREFERRED_FORMATS: readonly Exclude<AudioFormat, "unknown">[] = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/ogg;codecs=opus",
];

export class VoiceRecorder {
  private recorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private chunks: Blob[] = [];
  private startedAt = 0;
  private durationTimer: ReturnType<typeof setTimeout> | null = null;

  isSupported(): boolean {
    const hasMediaDevices =
      typeof navigator !== "undefined" &&
      navigator.mediaDevices !== undefined &&
      typeof navigator.mediaDevices.getUserMedia === "function";
    const hasMediaRecorder =
      typeof globalThis !== "undefined" &&
      typeof globalThis.MediaRecorder !== "undefined";
    return hasMediaDevices && hasMediaRecorder;
  }

  isRecording(): boolean {
    return this.recorder?.state === "recording";
  }

  getDurationMs(): number {
    return this.startedAt > 0 ? Math.min(Date.now() - this.startedAt, MAX_RECORDING_DURATION_MS) : 0;
  }

  getActiveStream(): MediaStream | null {
    return this.stream;
  }

  async getPermissionState(): Promise<MicrophonePermissionState> {
    if (!this.isSupported()) return "unsupported";
    if (!navigator.permissions?.query) return "unknown";

    try {
      const status = await navigator.permissions.query({ name: "microphone" as PermissionName });
      return status.state;
    } catch {
      return "unknown";
    }
  }

  async requestPermission(): Promise<MicrophonePermissionState> {
    this.assertSupported();
    let permissionStream: MediaStream | null = null;
    try {
      permissionStream = await getAudioStream();
      return "granted";
    } catch (error) {
      throw normalizeVoiceError(error);
    } finally {
      stopTracks(permissionStream);
    }
  }

  async listMicrophones(): Promise<MicrophoneDevice[]> {
    this.assertSupported();
    if (typeof navigator.mediaDevices.enumerateDevices !== "function") return [];
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices
        .filter(({ kind }) => kind === "audioinput")
        .map(({ deviceId, label }) => ({
          deviceId,
          label,
          isDefault: deviceId === "default",
        }));
    } catch (error) {
      throw normalizeVoiceError(error);
    }
  }

  async start(onMaximumDuration: () => void, onFailure: (error: VoiceError) => void): Promise<void> {
    this.assertSupported();
    if (this.isRecording() || this.recorder) {
      throw new VoiceError(
        "RECORDING_ALREADY_ACTIVE",
        "A microphone recording is already active.",
        "recording",
      );
    }

    try {
      this.stream = await getAudioStream();
      const mimeType = selectMimeType();
      this.recorder = mimeType
        ? new MediaRecorder(this.stream, { mimeType })
        : new MediaRecorder(this.stream);
      this.chunks = [];
      this.startedAt = Date.now();
      this.recorder.ondataavailable = ({ data }) => {
        if (data.size > 0) this.chunks.push(data);
      };
      this.recorder.onerror = () => {
        const error = new VoiceError(
          "RECORDING_FAILED",
          "The microphone recording failed.",
          "recording",
        );
        this.cleanup();
        onFailure(error);
      };
      this.recorder.start();
      this.durationTimer = setTimeout(onMaximumDuration, MAX_RECORDING_DURATION_MS);
    } catch (error) {
      this.cleanup();
      throw normalizeVoiceError(error);
    }
  }

  stop(): Promise<RecordedAudio> {
    const recorder = this.recorder;
    if (!recorder || recorder.state !== "recording") {
      return Promise.reject(
        new VoiceError(
          "RECORDING_NOT_ACTIVE",
          "No microphone recording is active.",
          "recording",
        ),
      );
    }

    if (this.durationTimer) clearTimeout(this.durationTimer);
    this.durationTimer = null;
    const durationMs = this.getDurationMs();
    const createdAt = new Date(this.startedAt).toISOString();
    return new Promise<RecordedAudio>((resolve, reject) => {
      recorder.onerror = () => {
        this.cleanup();
        reject(
          new VoiceError(
            "RECORDING_FAILED",
            "The microphone recording failed.",
            "recording",
          ),
        );
      };
      recorder.onstop = () => {
        const mimeType = toAudioFormat(recorder.mimeType || this.chunks[0]?.type);
        const blob = new Blob(this.chunks, {
          type: mimeType === "unknown" ? undefined : mimeType,
        });
        this.cleanup();

        if (blob.size === 0) {
          reject(new VoiceError("EMPTY_RECORDING", "No audio was recorded.", "audio"));
          return;
        }
        if (blob.size > MAX_AUDIO_SIZE_BYTES) {
          reject(
            new VoiceError(
              "AUDIO_TOO_LARGE",
              "The recording exceeds the allowed audio size.",
              "audio",
            ),
          );
          return;
        }
        resolve({ blob, mimeType, durationMs, sizeBytes: blob.size, createdAt });
      };
      recorder.stop();
    });
  }

  cancel(): void {
    const recorder = this.recorder;
    this.chunks = [];
    if (recorder && recorder.state !== "inactive") {
      recorder.ondataavailable = null;
      recorder.onerror = null;
      recorder.onstop = () => this.cleanup();
      recorder.stop();
    }
    this.cleanup();
  }

  dispose(): void {
    this.cancel();
  }

  private assertSupported(): void {
    if (!this.isSupported()) {
      throw new VoiceError(
        "VOICE_UNSUPPORTED",
        "Microphone recording is not supported in this environment.",
        "support",
      );
    }
  }

  private cleanup(): void {
    if (this.durationTimer) clearTimeout(this.durationTimer);
    stopTracks(this.stream);
    if (this.recorder) {
      this.recorder.ondataavailable = null;
      this.recorder.onerror = null;
      this.recorder.onstop = null;
    }
    this.durationTimer = null;
    this.recorder = null;
    this.stream = null;
    this.chunks = [];
    this.startedAt = 0;
  }
}

function selectMimeType(): string | undefined {
  return PREFERRED_FORMATS.find((format) => MediaRecorder.isTypeSupported?.(format));
}

function toAudioFormat(mimeType?: string): AudioFormat {
  return mimeType || "unknown";
}

function stopTracks(stream: MediaStream | null): void {
  stream?.getTracks().forEach((track) => track.stop());
}

async function getAudioStream(): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: AUDIO_CONSTRAINTS });
  } catch (error) {
    if (
      error instanceof TypeError ||
      (error instanceof DOMException && error.name === "OverconstrainedError")
    ) {
      return navigator.mediaDevices.getUserMedia({ audio: true });
    }
    throw error;
  }
}
