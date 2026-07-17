import { DEFAULT_WAKE_WORD_CONFIG, normalizeWakeWordConfig } from "./WakeWordConfig";
import type { WakeWordEvent, WakeWordEventListener } from "./WakeWordEvents";
import { WakeWordStateMachine } from "./WakeWordStateMachine";
import type {
  WakeWordConfiguration,
  WakeWordDetection,
  WakeWordHealth,
  WakeWordProvider,
  WakeWordSnapshot,
} from "./WakeWordTypes";

export class WakeWordService {
  private readonly machine = new WakeWordStateMachine();
  private config = { ...DEFAULT_WAKE_WORD_CONFIG };
  private healthResult: WakeWordHealth | null = null;
  private lastDetectedAt: string | null = null;
  private error: string | null = null;
  private generation = 0;
  private cooldownUntil = 0;
  private ttsSpeaking = false;
  private conversationOwnsMicrophone = false;
  private readonly listeners = new Set<WakeWordEventListener>();
  private readonly unsubscribeProvider: () => void;

  constructor(
    private readonly provider: WakeWordProvider,
    private readonly acknowledge: () => Promise<void>,
  ) {
    this.unsubscribeProvider = provider.subscribe((event) => {
      if (event.type === "detected") void this.onDetected(event.detection);
      else this.fail(event.message);
    });
  }

  async enable(input: Partial<WakeWordConfiguration> = {}): Promise<void> {
    const generation = ++this.generation;
    this.config = normalizeWakeWordConfig({ ...input, enabled: true }, this.config);
    this.error = null;
    this.move("initialize");
    try {
      const health = await this.provider.initialize(this.config);
      if (generation !== this.generation) return;
      this.healthResult = health;
      await this.provider.start();
      if (generation !== this.generation) {
        await this.provider.stop();
        return;
      }
      this.move("listen");
    } catch (error) {
      if (generation === this.generation) this.fail(messageOf(error));
      throw error;
    }
  }

  async disable(): Promise<void> {
    ++this.generation;
    this.config = { ...this.config, enabled: false };
    await this.provider.stop().catch(() => undefined);
    this.move("disable");
  }

  async pause(): Promise<void> {
    if (this.machine.getState() !== "idle-listening") return;
    ++this.generation;
    this.move("pause");
    try {
      await this.provider.pause();
    } catch (error) {
      this.fail(messageOf(error));
    }
  }

  async resume(): Promise<void> {
    if (!this.config.enabled || this.machine.getState() !== "paused") return;
    const generation = ++this.generation;
    try {
      await this.provider.resume();
      if (generation === this.generation) this.move("resume");
    } catch (error) {
      if (generation === this.generation) this.fail(messageOf(error));
    }
  }

  async configure(input: Partial<WakeWordConfiguration>): Promise<void> {
    const wasEnabled = this.config.enabled;
    this.config = normalizeWakeWordConfig(input, this.config);
    if (wasEnabled) {
      await this.disable();
      await this.enable(this.config);
    } else {
      this.emitState();
    }
  }

  async test(): Promise<void> {
    if (!this.healthResult?.healthy) this.healthResult = await this.provider.health();
    if (!this.healthResult.healthy) throw new Error(this.healthResult.message);
    await this.activate({ confidence: 1, detectedAt: new Date().toISOString() }, true);
  }

  setTtsSpeaking(speaking: boolean): void {
    this.ttsSpeaking = speaking;
    if (!this.config.enabled || this.config.bargeIn) return;
    if (speaking) void this.pause();
    else if (!this.conversationOwnsMicrophone && this.machine.getState() === "paused") void this.resume();
  }

  async claimForConversation(): Promise<void> {
    this.conversationOwnsMicrophone = true;
    await this.provider.pause();
    if (this.machine.getState() === "idle-listening") this.move("pause");
  }

  async releaseFromConversation(): Promise<void> {
    this.conversationOwnsMicrophone = false;
    if (this.config.enabled && !this.ttsSpeaking && this.machine.getState() === "paused") {
      await this.resume();
    }
  }

  getSnapshot(): WakeWordSnapshot {
    return {
      state: this.machine.getState(),
      config: { ...this.config },
      health: this.healthResult,
      lastDetectedAt: this.lastDetectedAt,
      error: this.error,
    };
  }

  subscribe(listener: WakeWordEventListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async dispose(): Promise<void> {
    ++this.generation;
    this.unsubscribeProvider();
    this.listeners.clear();
    await this.provider.dispose();
  }

  private async onDetected(detection: WakeWordDetection): Promise<void> {
    if (!this.config.enabled || this.machine.getState() !== "idle-listening") return;
    if (this.ttsSpeaking && !this.config.bargeIn) return;
    if (Date.now() < this.cooldownUntil) return;
    await this.activate(detection, false);
  }

  private async activate(detection: WakeWordDetection, test: boolean): Promise<void> {
    this.cooldownUntil = Date.now() + this.config.cooldownMs;
    this.lastDetectedAt = detection.detectedAt;
    if (!test) this.move("detect");
    const event: WakeWordEvent = { type: "WakeActivated", snapshot: this.getSnapshot(), detection };
    this.listeners.forEach((listener) => listener(event));
    await this.provider.pause().catch(() => undefined);
    try {
      await this.acknowledge();
    } finally {
      const remaining = Math.max(0, this.cooldownUntil - Date.now());
      setTimeout(() => {
        if (!this.config.enabled || this.ttsSpeaking || this.conversationOwnsMicrophone) {
          if (this.machine.getState() === "detected") this.move("pause");
          return;
        }
        void this.provider.resume().then(() => {
          if (this.machine.getState() === "detected") this.move("listen");
        }).catch((error) => this.fail(messageOf(error)));
      }, remaining);
    }
  }

  private move(action: Parameters<WakeWordStateMachine["transition"]>[0]): void {
    this.machine.transition(action);
    this.emitState();
  }

  private fail(message: string): void {
    this.error = message;
    try { this.move("fail"); } catch { this.emitState(); }
  }

  private emitState(): void {
    const event: WakeWordEvent = { type: "WakeStateChanged", snapshot: this.getSnapshot() };
    this.listeners.forEach((listener) => listener(event));
  }
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "Local wake-word engine is unavailable.";
}
