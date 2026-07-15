import type { SpeechProvider } from "./SpeechProvider";
import type {
  SpeechPreferences,
  SpeechState,
  SpeechStateListener,
  SpeechVoice,
} from "./TtsTypes";

export class MockSpeechProvider implements SpeechProvider {
  private state: SpeechState = { status: "idle", error: null };
  private readonly listeners = new Set<SpeechStateListener>();

  name() {
    return "mock-speech" as const;
  }

  async health(): Promise<boolean> {
    return true;
  }

  async speak(text: string): Promise<void> {
    if (!text.trim()) return;
    this.update({ status: "speaking", error: null });
    await Promise.resolve();
    this.update({ status: "idle", error: null });
  }

  pause(): void {
    if (this.state.status === "speaking") this.update({ status: "paused", error: null });
  }

  resume(): void {
    if (this.state.status === "paused") this.update({ status: "speaking", error: null });
  }

  stop(): void {
    this.update({ status: "idle", error: null });
  }

  async getVoices(): Promise<SpeechVoice[]> {
    return [];
  }

  getStatus(): SpeechState {
    return { ...this.state };
  }

  setPreferences(_preferences: Partial<SpeechPreferences>): void {}

  subscribe(listener: SpeechStateListener): () => void {
    this.listeners.add(listener);
    listener(this.getStatus());
    return () => this.listeners.delete(listener);
  }

  dispose(): void {
    this.stop();
    this.listeners.clear();
  }

  private update(state: SpeechState): void {
    this.state = state;
    const snapshot = this.getStatus();
    this.listeners.forEach((listener) => listener(snapshot));
  }
}
