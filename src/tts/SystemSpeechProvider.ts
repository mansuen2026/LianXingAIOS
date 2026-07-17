import type { SpeechProvider } from "./SpeechProvider";
import {
  DEFAULT_SPEECH_PREFERENCES,
  TtsError,
  type SpeechPreferences,
  type SpeechState,
  type SpeechStateListener,
  type SpeechVoice,
} from "./TtsTypes";

const VOICE_LOAD_TIMEOUT_MS = 1_000;

export class SystemSpeechProvider implements SpeechProvider {
  private state: SpeechState = { status: "idle", error: null };
  private preferences: SpeechPreferences = { ...DEFAULT_SPEECH_PREFERENCES };
  private readonly listeners = new Set<SpeechStateListener>();
  private readonly pending = new Map<SpeechSynthesisUtterance, () => void>();
  private disposed = false;

  name() {
    return "browser-speech" as const;
  }

  async health(): Promise<boolean> {
    return this.synthesis() !== null && typeof globalThis.SpeechSynthesisUtterance === "function";
  }

  async speak(text: string): Promise<void> {
    const content = text.trim();
    if (!content) return;
    this.stop();
    const synthesis = this.requireSynthesis();
    const utterance = new SpeechSynthesisUtterance(content);
    this.configureUtterance(utterance, synthesis.getVoices());
    return new Promise<void>((resolve, reject) => {
      this.pending.set(utterance, resolve);
      utterance.onstart = () => this.update({ status: "speaking", error: null });
      utterance.onpause = () => this.update({ status: "paused", error: null });
      utterance.onresume = () => this.update({ status: "speaking", error: null });
      utterance.onend = () => {
        this.finish(utterance);
        resolve();
      };
      utterance.onerror = ({ error }) => {
        this.finish(utterance);
        if (error === "canceled" || error === "interrupted") {
          resolve();
          return;
        }
        const message = "Browser speech could not play this message.";
        this.update({ status: "error", error: message });
        reject(new TtsError("VOICE_PLAYBACK_FAILED", message));
      };
      synthesis.speak(utterance);
    });
  }

  pause(): void {
    const synthesis = this.synthesis();
    if (!synthesis?.speaking || synthesis.paused) return;
    synthesis.pause();
    this.update({ status: "paused", error: null });
  }

  resume(): void {
    const synthesis = this.synthesis();
    if (!synthesis?.paused) return;
    synthesis.resume();
    this.update({ status: "speaking", error: null });
  }

  stop(): void {
    this.synthesis()?.cancel();
    this.pending.forEach((resolve, utterance) => {
      this.clearHandlers(utterance);
      resolve();
    });
    this.pending.clear();
    this.update({ status: this.synthesis() ? "idle" : "unsupported", error: null });
  }

  async getVoices(): Promise<SpeechVoice[]> {
    const synthesis = this.synthesis();
    if (!synthesis) return [];
    const initial = synthesis.getVoices();
    if (initial.length > 0) return initial.map(toSpeechVoice);

    return new Promise((resolve) => {
      let completed = false;
      const finish = () => {
        if (completed) return;
        completed = true;
        clearTimeout(timeout);
        synthesis.removeEventListener("voiceschanged", finish);
        resolve(synthesis.getVoices().map(toSpeechVoice));
      };
      const timeout = setTimeout(finish, VOICE_LOAD_TIMEOUT_MS);
      synthesis.addEventListener("voiceschanged", finish, { once: true });
    });
  }

  getStatus(): SpeechState {
    return { ...this.state };
  }

  setPreferences(preferences: Partial<SpeechPreferences>): void {
    this.preferences = {
      ...this.preferences,
      ...preferences,
      rate: clamp(preferences.rate ?? this.preferences.rate, 0.1, 10),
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
    this.disposed = true;
    this.stop();
    this.listeners.clear();
  }

  private synthesis(): SpeechSynthesis | null {
    return typeof window !== "undefined" && "speechSynthesis" in window
      ? window.speechSynthesis
      : null;
  }

  private requireSynthesis(): SpeechSynthesis {
    const synthesis = this.synthesis();
    if (!synthesis || typeof globalThis.SpeechSynthesisUtterance !== "function") {
      const message = "Browser speech is not supported.";
      this.update({ status: "unsupported", error: message });
      throw new TtsError("VOICE_UNSUPPORTED", message);
    }
    if (this.disposed) throw new Error("System speech is no longer available.");
    return synthesis;
  }

  private configureUtterance(
    utterance: SpeechSynthesisUtterance,
    voices: SpeechSynthesisVoice[],
  ): void {
    const selectedVoice = voices.find((voice) => voice.voiceURI === this.preferences.voice);
    const requestedLanguage = this.preferences.language?.toLocaleLowerCase();
    const languageVoice = requestedLanguage
      ? voices.find((voice) => voice.lang.toLocaleLowerCase() === requestedLanguage)
        ?? voices.find((voice) => voice.lang.toLocaleLowerCase().startsWith(`${requestedLanguage.split("-")[0]}-`))
      : undefined;
    if (selectedVoice ?? languageVoice) utterance.voice = selectedVoice ?? languageVoice!;
    if (this.preferences.language) utterance.lang = this.preferences.language;
    utterance.rate = this.preferences.rate;
    utterance.pitch = this.preferences.pitch;
    utterance.volume = this.preferences.volume;
  }

  private finish(utterance: SpeechSynthesisUtterance): void {
    this.clearHandlers(utterance);
    this.pending.delete(utterance);
    if (this.pending.size === 0) this.update({ status: "idle", error: null });
  }

  private clearHandlers(utterance: SpeechSynthesisUtterance): void {
    utterance.onstart = null;
    utterance.onpause = null;
    utterance.onresume = null;
    utterance.onend = null;
    utterance.onerror = null;
  }

  private update(state: SpeechState): void {
    this.state = state;
    if (this.disposed) return;
    const snapshot = this.getStatus();
    this.listeners.forEach((listener) => listener(snapshot));
  }
}

function toSpeechVoice(voice: SpeechSynthesisVoice): SpeechVoice {
  return {
    id: voice.voiceURI,
    name: voice.name,
    language: voice.lang,
    default: voice.default,
  };
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}
