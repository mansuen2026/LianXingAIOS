import { invoke } from "@tauri-apps/api/core";
import type { SpeechProvider } from "./SpeechProvider";
import {
  DEFAULT_SPEECH_PREFERENCES,
  TtsError,
  type SpeechPreferences,
  type SpeechState,
  type SpeechStateListener,
  type SpeechVoice,
} from "./TtsTypes";

interface WindowsTtsHealth {
  healthy: boolean;
  message: string;
  voice: string | null;
  language: string | null;
}

export class WindowsSpeechProvider implements SpeechProvider {
  private state: SpeechState = { status: "idle", error: null };
  private preferences = { ...DEFAULT_SPEECH_PREFERENCES };
  private readonly listeners = new Set<SpeechStateListener>();
  private disposed = false;

  name() { return "windows-speech" as const; }
  async health(): Promise<boolean> { return (await this.healthDetails()).healthy; }

  async speak(text: string): Promise<void> {
    if (!text.trim()) return;
    if (this.disposed) throw new TtsError("VOICE_UNSUPPORTED", "Windows speech playback is unavailable.");
    await invoke("windows_tts_stop").catch(() => undefined);
    this.update({ status: "speaking", error: null });
    try {
      await invoke("windows_tts_speak", {
        text,
        language: this.preferences.language ?? "zh-CN",
        voice: this.preferences.voice,
        rate: Math.max(-10, Math.min(10, (this.preferences.rate - 1) * 4)),
        volume: this.preferences.volume,
      });
      this.update({ status: "idle", error: null });
    } catch {
      const message = "Windows Mandarin speech playback failed.";
      this.update({ status: "error", error: message });
      throw new TtsError("VOICE_PLAYBACK_FAILED", message);
    }
  }

  pause(): void {
    if (this.state.status !== "speaking") return;
    void invoke("windows_tts_stop");
    this.update({ status: "paused", error: null });
  }
  resume(): void {
    if (this.state.status === "paused") this.update({ status: "idle", error: null });
  }
  stop(): void {
    void invoke("windows_tts_stop").catch(() => undefined);
    if (!this.disposed) this.update({ status: "idle", error: null });
  }
  async getVoices(): Promise<SpeechVoice[]> {
    const health = await this.healthDetails();
    return health.healthy && health.voice && health.language
      ? [{ id: health.voice, name: health.voice, language: health.language, default: true }]
      : [];
  }
  getStatus(): SpeechState { return { ...this.state }; }
  setPreferences(preferences: Partial<SpeechPreferences>): void {
    this.preferences = {
      ...this.preferences,
      ...preferences,
      language: preferences.language ?? this.preferences.language ?? "zh-CN",
      rate: clamp(preferences.rate ?? this.preferences.rate, 0.1, 2),
      pitch: clamp(preferences.pitch ?? this.preferences.pitch, 0, 2),
      volume: clamp(preferences.volume ?? this.preferences.volume, 0, 1),
    };
  }
  subscribe(listener: SpeechStateListener): () => void {
    this.listeners.add(listener);
    listener(this.getStatus());
    return () => this.listeners.delete(listener);
  }
  dispose(): void {
    if (this.disposed) return;
    this.stop();
    this.disposed = true;
    this.listeners.clear();
  }
  private healthDetails(): Promise<WindowsTtsHealth> {
    return invoke<WindowsTtsHealth>("windows_tts_health").catch(() => ({
      healthy: false,
      message: "Windows speech playback is unavailable.",
      voice: null,
      language: null,
    }));
  }
  private update(state: SpeechState): void {
    this.state = state;
    const snapshot = this.getStatus();
    this.listeners.forEach((listener) => listener(snapshot));
  }
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}
