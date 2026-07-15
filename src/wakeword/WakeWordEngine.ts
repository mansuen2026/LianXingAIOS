import { DEFAULT_WAKE_WORD_CONFIG, normalizeWakeWordConfig } from "./WakeWordConfig";
import { WakeWordDetector } from "./WakeWordDetector";
import type { WakeWordEvent, WakeWordEventListener, WakeWordEventType } from "./WakeWordEvents";
import type {
  ConversationStartTrigger,
  WakeWordAudioSource,
  WakeWordConfiguration,
  WakeWordSnapshot,
  WakeWordState,
} from "./WakeWordTypes";

export class WakeWordEngine {
  private config = { ...DEFAULT_WAKE_WORD_CONFIG };
  private state: WakeWordState = "disabled";
  private lastDetectedAt: string | null = null;
  private cooldownEndsAt: string | null = null;
  private error: string | null = null;
  private cooldownTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly listeners = new Set<WakeWordEventListener>();

  constructor(
    private readonly detector: WakeWordDetector,
    private readonly audioSource: WakeWordAudioSource,
    private readonly startConversation: ConversationStartTrigger,
  ) {}

  enable(config: Partial<WakeWordConfiguration> = {}): void {
    this.config = normalizeWakeWordConfig({ ...config, enabled: true }, this.config);
    this.state = "idle";
    this.error = null;
  }

  disable(): void {
    this.clearCooldown();
    if (this.state === "listening") {
      this.audioSource.cancel();
      this.state = "disabled";
      this.emit("WakeListeningStopped");
    } else {
      this.state = "disabled";
    }
    this.config = { ...this.config, enabled: false };
    this.cooldownEndsAt = null;
  }

  configure(config: Partial<WakeWordConfiguration>): void {
    this.config = normalizeWakeWordConfig(config, this.config);
  }

  async startListening(): Promise<void> {
    if (!this.config.enabled) throw new Error("Wake word is disabled.");
    if (this.state === "cooldown" || this.state === "listening") return;
    try {
      await this.audioSource.start();
      this.state = "listening";
      this.error = null;
      this.emit("WakeListeningStarted");
    } catch (error) {
      this.fail(error);
      throw error;
    }
  }

  stopListening(): void {
    if (this.state !== "listening") return;
    this.audioSource.cancel();
    this.state = this.config.enabled ? "idle" : "disabled";
    this.emit("WakeListeningStopped");
  }

  async evaluateListening(): Promise<boolean> {
    if (this.state !== "listening") return false;
    try {
      const transcript = await this.audioSource.stop();
      this.emit("WakeListeningStopped", transcript);
      return await this.processTranscript(transcript);
    } catch (error) {
      this.fail(error);
      return false;
    }
  }

  async processTranscript(transcript: string): Promise<boolean> {
    if (!this.config.enabled) return false;
    if (this.state === "cooldown") {
      this.emit("WakeIgnored", transcript);
      return false;
    }
    if (!this.detector.detect(transcript, this.config.wakePhrase, this.config.sensitivity)) {
      this.state = "idle";
      this.emit("WakeIgnored", transcript);
      return false;
    }
    this.state = "detected";
    this.lastDetectedAt = new Date().toISOString();
    this.emit("WakeDetected", transcript);
    if (this.config.autoStartConversation) {
      try {
        await this.startConversation();
      } catch (error) {
        this.fail(error);
        return false;
      }
    }
    this.beginCooldown();
    return true;
  }

  getSnapshot(): WakeWordSnapshot {
    return { state: this.state, config: { ...this.config }, lastDetectedAt: this.lastDetectedAt,
      cooldownEndsAt: this.cooldownEndsAt, error: this.error };
  }

  subscribe(listener: WakeWordEventListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  dispose(): void {
    this.disable();
    this.audioSource.dispose();
    this.listeners.clear();
  }

  private beginCooldown(): void {
    this.clearCooldown();
    this.state = "cooldown";
    this.cooldownEndsAt = new Date(Date.now() + this.config.cooldownMs).toISOString();
    this.emit("WakeCooldownStarted");
    this.cooldownTimer = setTimeout(() => {
      this.cooldownTimer = null;
      this.cooldownEndsAt = null;
      this.state = this.config.enabled ? "idle" : "disabled";
      this.emit("WakeCooldownFinished");
    }, this.config.cooldownMs);
  }

  private clearCooldown(): void {
    if (this.cooldownTimer) clearTimeout(this.cooldownTimer);
    this.cooldownTimer = null;
  }

  private fail(error: unknown): void {
    this.audioSource.cancel();
    this.state = "error";
    this.error = error instanceof Error ? error.message : "Wake word processing failed.";
    this.emit("WakeError");
  }

  private emit(type: WakeWordEventType, transcript?: string): void {
    const event: WakeWordEvent = { type, snapshot: this.getSnapshot(), timestamp: new Date().toISOString(), transcript };
    this.listeners.forEach((listener) => listener(event));
  }
}
