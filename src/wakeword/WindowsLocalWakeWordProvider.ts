import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type {
  WakeWordConfiguration,
  WakeWordDetection,
  WakeWordHealth,
  WakeWordProvider,
  WakeWordProviderListener,
} from "./WakeWordTypes";

interface NativeDetection {
  confidence: number;
  detectedAt: string;
}

export class WindowsLocalWakeWordProvider implements WakeWordProvider {
  readonly name = "windows-local-speech";
  private config: WakeWordConfiguration | null = null;
  private unlisten: UnlistenFn | null = null;
  private unlistenError: UnlistenFn | null = null;
  private readonly listeners = new Set<WakeWordProviderListener>();

  async initialize(config: WakeWordConfiguration): Promise<WakeWordHealth> {
    this.config = config;
    const health = await this.health();
    if (!health.healthy) throw new Error(health.message);
    if (!this.unlisten) {
      this.unlisten = await listen<NativeDetection>("wakeword://detected", ({ payload }) => {
        const detection: WakeWordDetection = {
          confidence: payload.confidence,
          detectedAt: new Date(Number(payload.detectedAt)).toISOString(),
        };
        this.listeners.forEach((listener) => listener({ type: "detected", detection }));
      });
      this.unlistenError = await listen<string>("wakeword://error", ({ payload }) => {
        this.listeners.forEach((listener) => listener({ type: "error", message: payload }));
      });
    }
    return health;
  }

  start(): Promise<void> {
    if (!this.config) return Promise.reject(new Error("Wake-word provider is not initialized."));
    return invoke("wakeword_start", {
      sensitivity: this.config.sensitivity,
      microphoneDeviceId: this.config.microphoneDeviceId,
    });
  }

  stop(): Promise<void> {
    return invoke("wakeword_stop");
  }

  async pause(): Promise<void> {
    await this.stop();
  }

  async resume(): Promise<void> {
    await this.start();
  }

  health(): Promise<WakeWordHealth> {
    return invoke<WakeWordHealth>("wakeword_health");
  }

  subscribe(listener: WakeWordProviderListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async dispose(): Promise<void> {
    await this.stop().catch(() => undefined);
    this.unlisten?.();
    this.unlistenError?.();
    this.unlisten = null;
    this.unlistenError = null;
    this.listeners.clear();
  }
}
