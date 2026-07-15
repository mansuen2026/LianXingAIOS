import type { SpeechProvider } from "./SpeechProvider";
import { TtsFactory } from "./TtsFactory";
import type {
  SpeechPreferences,
  SpeechState,
  SpeechStateListener,
  SpeechVoice,
} from "./TtsTypes";

export class TtsService {
  constructor(private readonly provider: SpeechProvider = TtsFactory.createProvider()) {}

  health(): Promise<boolean> {
    return this.provider.health();
  }

  speak(text: string): Promise<void> {
    return this.provider.speak(text);
  }

  pause(): void {
    this.provider.pause();
  }

  resume(): void {
    this.provider.resume();
  }

  stop(): void {
    this.provider.stop();
  }

  getVoices(): Promise<SpeechVoice[]> {
    return this.provider.getVoices();
  }

  getStatus(): SpeechState {
    return this.provider.getStatus();
  }

  setPreferences(preferences: Partial<SpeechPreferences>): void {
    this.provider.setPreferences(preferences);
  }

  subscribe(listener: SpeechStateListener): () => void {
    return this.provider.subscribe(listener);
  }

  dispose(): void {
    this.provider.dispose();
  }
}
