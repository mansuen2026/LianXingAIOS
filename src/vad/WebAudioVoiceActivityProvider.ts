import type {
  VoiceActivityEvent,
  VoiceActivityHealth,
  VoiceActivityListener,
  VoiceActivityProvider,
  VoiceActivitySample,
} from "./VoiceActivityTypes";

const CALIBRATION_MS = 350;
const SPEECH_CONFIRM_MS = 120;
const SPEECH_END_SILENCE_MS = 350;
const MINIMUM_ENERGY = 0.035;

export class WebAudioVoiceActivityProvider implements VoiceActivityProvider {
  readonly name = "web-audio-vad";
  private stream: MediaStream | null = null;
  private context: AudioContext | null = null;
  private frame: number | null = null;
  private readonly listeners = new Set<VoiceActivityListener>();
  private speechStartedAt: number | null = null;
  private lastSpeechAt: number | null = null;
  private startedAt = 0;
  private noiseFloor = 0.01;
  private speaking = false;
  private ownsStream = false;

  async health(): Promise<VoiceActivityHealth> {
    const healthy = typeof navigator !== "undefined"
      && Boolean(navigator.mediaDevices?.getUserMedia)
      && typeof globalThis.AudioContext === "function";
    return {
      healthy,
      provider: this.name,
      message: healthy ? "Local Web Audio voice activity detection is available." : "Web Audio microphone analysis is unavailable.",
      localOnly: true,
    };
  }

  async start(sharedStream?: MediaStream): Promise<void> {
    if (this.stream) return;
    const health = await this.health();
    if (!health.healthy) throw new Error(health.message);
    try {
      this.ownsStream = !sharedStream;
      this.stream = sharedStream ?? await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
      this.context = new AudioContext();
      const source = this.context.createMediaStreamSource(this.stream);
      const analyser = this.context.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.2;
      source.connect(analyser);
      this.startedAt = performance.now();
      const samples = new Float32Array(analyser.fftSize);
      const analyze = () => {
        if (!this.stream) return;
        analyser.getFloatTimeDomainData(samples);
        this.process(rms(samples), performance.now());
        this.frame = requestAnimationFrame(analyze);
      };
      analyze();
    } catch {
      await this.stop();
      this.emit({ type: "error", message: "Local voice activity detection could not access the microphone." });
      throw new Error("Local voice activity detection could not access the microphone.");
    }
  }

  async stop(): Promise<void> {
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
    if (this.ownsStream) this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    this.ownsStream = false;
    await this.context?.close().catch(() => undefined);
    this.context = null;
    this.speechStartedAt = null;
    this.lastSpeechAt = null;
    this.speaking = false;
  }

  subscribe(listener: VoiceActivityListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async dispose(): Promise<void> {
    await this.stop();
    this.listeners.clear();
  }

  private process(energy: number, now: number): void {
    const calibrating = now - this.startedAt < CALIBRATION_MS;
    if (calibrating || (!this.speaking && energy < this.noiseFloor * 2)) {
      this.noiseFloor = this.noiseFloor * 0.95 + energy * 0.05;
    }
    const threshold = Math.max(MINIMUM_ENERGY, this.noiseFloor * 3.5);
    const active = !calibrating && energy >= threshold;
    const confidence = Math.min(1, Math.max(0, (energy - threshold) / Math.max(threshold, 0.001)));

    if (active) {
      this.lastSpeechAt = now;
      this.speechStartedAt ??= now;
      if (!this.speaking && now - this.speechStartedAt >= SPEECH_CONFIRM_MS) {
        this.speaking = true;
        this.emit({ type: "speech-started", sample: sample(energy, confidence, 0) });
      }
    } else if (!this.speaking) {
      this.speechStartedAt = null;
    }

    const silenceDurationMs = this.lastSpeechAt === null ? Math.max(0, now - this.startedAt) : Math.max(0, now - this.lastSpeechAt);
    this.emit({ type: "activity", sample: sample(energy, confidence, silenceDurationMs) });
    if (this.speaking && silenceDurationMs >= SPEECH_END_SILENCE_MS) {
      this.speaking = false;
      this.speechStartedAt = null;
      this.emit({ type: "speech-ended", sample: sample(energy, confidence, silenceDurationMs) });
    }
  }

  private emit(event: VoiceActivityEvent): void {
    this.listeners.forEach((listener) => listener(event));
  }
}

function rms(samples: Float32Array): number {
  let sum = 0;
  for (const value of samples) sum += value * value;
  return Math.sqrt(sum / samples.length);
}

function sample(energy: number, confidence: number, silenceDurationMs: number): VoiceActivitySample {
  return { energy, confidence, silenceDurationMs };
}
