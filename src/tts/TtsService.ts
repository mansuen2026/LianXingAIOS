import type { SpeechProvider } from "./SpeechProvider";
import { TtsFactory } from "./TtsFactory";
import { TtsError } from "./TtsTypes";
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

  getProviderName() {
    return this.provider.name();
  }

  async speak(text: string): Promise<void> {
    try {
      await this.provider.speak(text);
    } catch (error) {
      if (error instanceof TtsError) throw error;
      const unsupported = !(await this.provider.health().catch(() => false));
      throw new TtsError(
        unsupported ? "VOICE_UNSUPPORTED" : "VOICE_PLAYBACK_FAILED",
        unsupported
          ? "Browser speech playback is not supported."
          : "The assistant response could not be spoken.",
      );
    }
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
