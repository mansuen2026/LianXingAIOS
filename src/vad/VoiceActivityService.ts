import type {
  VoiceActivityEvent,
  VoiceActivityHealth,
  VoiceActivityListener,
  VoiceActivityProvider,
  VoiceActivitySample,
} from "./VoiceActivityTypes";

export class VoiceActivityService {
  private active = false;
  private latest: VoiceActivitySample = { energy: 0, confidence: 0, silenceDurationMs: 0 };
  private readonly listeners = new Set<VoiceActivityListener>();
  private readonly unsubscribe: () => void;

  constructor(private readonly provider: VoiceActivityProvider) {
    this.unsubscribe = provider.subscribe((event) => {
      if ("sample" in event) this.latest = event.sample;
      this.listeners.forEach((listener) => listener(event));
    });
  }

  health(): Promise<VoiceActivityHealth> { return this.provider.health(); }
  getSample(): VoiceActivitySample { return { ...this.latest }; }
  isActive(): boolean { return this.active; }

  async start(stream?: MediaStream): Promise<void> {
    if (this.active) return;
    await this.provider.start(stream);
    this.active = true;
  }

  async stop(): Promise<void> {
    if (!this.active) return;
    this.active = false;
    await this.provider.stop();
  }

  subscribe(listener: VoiceActivityListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async dispose(): Promise<void> {
    this.unsubscribe();
    this.listeners.clear();
    await this.provider.dispose();
  }
}
