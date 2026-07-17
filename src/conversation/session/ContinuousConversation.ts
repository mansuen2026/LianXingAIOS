import { ConversationLifecycle } from "./ConversationLifecycle";
import type { ConversationSessionEvent, ConversationSessionEventListener, ConversationSessionEventType } from "./ConversationSessionEvents";
import { ConversationSessionManager, type ContinuousSessionSnapshot } from "./ConversationSessionManager";
import { ConversationTimeout } from "./ConversationTimeout";
import type { VoiceActivityService } from "../../vad/VoiceActivityService";

const CAPTURE_WINDOW_MS = 7_000;
const MINIMUM_CONFIDENCE = 0.35;
const POST_TTS_GUARD_MS = 550;
const ECHO_SIMILARITY_THRESHOLD = 0.82;

export class ContinuousConversation {
  private readonly listeners = new Set<ConversationSessionEventListener>();
  private generation = 0;
  private captureTimer: ReturnType<typeof setTimeout> | null = null;
  private lastAssistantText = "";
  private lastVadEmitAt = 0;
  private interrupted = false;
  private readonly unsubscribeVad: () => void;

  constructor(
    private readonly sessions: ConversationSessionManager,
    private readonly timeout: ConversationTimeout,
    private readonly lifecycle: ConversationLifecycle,
    private readonly vad: VoiceActivityService,
  ) {
    this.unsubscribeVad = vad.subscribe((event) => {
      if ("sample" in event) {
        this.sessions.setVad(event.sample.energy, event.sample.confidence, event.sample.silenceDurationMs);
        if (performance.now() - this.lastVadEmitAt >= 200) {
          this.lastVadEmitAt = performance.now();
          this.emit("VoiceConversationStateChanged");
        }
      }
      if (event.type === "speech-started" && this.getSession().state === "speaking") void this.interrupt();
      if (event.type === "speech-ended" && this.getSession().state === "recording") void this.finishUserTurn();
      if (event.type === "error" && this.isActive()) void this.fail(new Error(event.message));
    });
  }

  startFromWake(): Promise<void> { return this.start(); }
  startSession(): Promise<void> { return this.start(); }

  async finishUserTurn(): Promise<void> {
    if (this.getSession().state !== "recording") return;
    this.clearCaptureTimer();
    await this.processCapture(this.generation);
  }

  async end(): Promise<void> { await this.shutdown("manual"); }

  async mute(muted: boolean): Promise<void> {
    this.sessions.setMuted(muted);
    if (muted && this.getSession().state === "recording") {
      this.clearCaptureTimer();
      this.lifecycle.cancelRecording();
      this.move("followUp");
    } else if (muted && this.getSession().state === "speaking") {
      await this.vad.stop();
      this.emit("VoiceConversationStateChanged");
    } else if (!muted && this.getSession().state === "speaking") {
      await this.vad.start();
    } else if (!muted && this.getSession().state === "waiting-for-follow-up") {
      await this.listen(this.generation);
    } else {
      this.emit("VoiceConversationStateChanged");
    }
  }

  async setAutomaticListening(enabled: boolean): Promise<void> {
    this.sessions.setAutomaticListening(enabled);
    if (!enabled && this.getSession().state === "recording") {
      this.clearCaptureTimer();
      this.lifecycle.cancelRecording();
      this.move("followUp");
    } else if (!enabled && this.getSession().state === "speaking") {
      await this.vad.stop();
      this.emit("VoiceConversationStateChanged");
    } else if (enabled && !this.getSession().microphoneMuted && this.getSession().state === "speaking") {
      await this.vad.start();
    } else if (enabled && !this.getSession().microphoneMuted && this.getSession().state === "waiting-for-follow-up") {
      await this.listen(this.generation);
    } else {
      this.emit("VoiceConversationStateChanged");
    }
  }

  async stopSpeech(): Promise<void> {
    if (this.getSession().state !== "speaking") return;
    ++this.generation;
    this.lifecycle.stopSpeech();
    await this.vad.stop();
    this.sessions.setOutputSpeaking(false);
    await delay(POST_TTS_GUARD_MS);
    this.move("followUp");
    this.timeout.resume(() => void this.onTimeout());
    await this.listen(this.generation);
  }

  extend(): void {
    if (!this.isActive()) return;
    this.sessions.extend();
    this.timeout.extend(() => void this.onTimeout());
    this.emit("VoiceConversationStateChanged");
  }

  getSession(): ContinuousSessionSnapshot { return this.sessions.snapshot(); }
  remainingMs(): number { return this.timeout.remainingMs(); }
  subscribe(listener: ConversationSessionEventListener): () => void { this.listeners.add(listener); return () => this.listeners.delete(listener); }

  dispose(): void {
    ++this.generation;
    this.clearCaptureTimer();
    this.timeout.clear();
    void this.vad.dispose();
    this.unsubscribeVad();
    this.lifecycle.cancelAll();
    this.listeners.clear();
  }

  private async start(): Promise<void> {
    if (this.isActive()) return;
    const generation = ++this.generation;
    this.sessions.start();
    this.emit("VoiceConversationStarted");
    try {
      await this.lifecycle.claimMicrophone();
      this.assertCurrent(generation);
      const vadHealth = await this.vad.health();
      this.sessions.setVadHealth(vadHealth.healthy ? "healthy" : "error");
      if (!vadHealth.healthy) throw new Error(vadHealth.message);
      this.timeout.reset(() => void this.onTimeout());
      await this.listen(generation);
    } catch (error) {
      await this.fail(error);
    }
  }

  private async listen(generation: number): Promise<void> {
    this.assertCurrent(generation);
    const snapshot = this.getSession();
    if (snapshot.microphoneMuted || !snapshot.automaticListening) return;
    this.move("listen");
    await this.lifecycle.startRecording();
    this.assertCurrent(generation);
    this.move("record");
    await this.vad.start(this.lifecycle.getRecordingStream() ?? undefined);
    this.captureTimer = setTimeout(() => void this.processCapture(generation), CAPTURE_WINDOW_MS);
  }

  private async processCapture(generation: number): Promise<void> {
    if (generation !== this.generation || this.getSession().state !== "recording") return;
    this.clearCaptureTimer();
    await this.vad.stop();
    this.timeout.pause();
    this.move("transcribe");
    try {
      const result = await this.lifecycle.transcribe();
      this.assertCurrent(generation);
      if (
        !result.transcript
        || (result.confidence !== null && result.confidence < MINIMUM_CONFIDENCE)
        || isEcho(result.transcript, this.lastAssistantText)
      ) {
        this.move("followUp");
        this.timeout.resume(() => void this.onTimeout());
        await this.listen(generation);
        return;
      }
      this.sessions.setTranscript(result.transcript);
      this.timeout.reset(() => void this.onTimeout());
      this.timeout.pause();
      this.move("think");
      const turn = await this.lifecycle.think(result.transcript);
      this.assertCurrent(generation);
      if (turn.error || !turn.assistantMessage) throw new Error(turn.error ?? "The chat provider returned no response.");
      this.lastAssistantText = turn.assistantMessage.content;
      this.move("speak");
      this.sessions.setOutputSpeaking(true);
      await this.vad.start();
      await this.lifecycle.speak(turn.assistantMessage.content);
      this.assertCurrent(generation);
      await this.vad.stop();
      this.sessions.setOutputSpeaking(false);
      await delay(POST_TTS_GUARD_MS);
      this.assertCurrent(generation);
      this.sessions.completeTurn();
      this.emit("VoiceConversationTurnCompleted");
      this.move("followUp");
      this.timeout.resume(() => void this.onTimeout());
      await this.listen(generation);
    } catch (error) {
      if (generation === this.generation) await this.fail(error);
    }
  }

  private async onTimeout(): Promise<void> {
    if (!this.isActive()) return;
    this.emit("VoiceConversationTimedOut", "45 seconds without valid user speech");
    await this.shutdown("timeout");
  }

  private async fail(error: unknown): Promise<void> {
    const message = normalizeError(error);
    this.sessions.setError(message);
    try { this.move("fail"); } catch { this.emit("VoiceConversationError", message); }
    this.emit("VoiceConversationError", message);
    await this.shutdown("error");
  }

  private async shutdown(reason: "manual" | "timeout" | "error"): Promise<void> {
    if (!this.isActive() && this.getSession().state !== "error") return;
    ++this.generation;
    this.clearCaptureTimer();
    this.timeout.clear();
    this.lifecycle.cancelAll();
    await this.vad.stop().catch(() => undefined);
    this.sessions.setOutputSpeaking(false);
    if (this.getSession().state !== "ending") this.move("end");
    await this.lifecycle.releaseMicrophone().catch(() => undefined);
    this.sessions.end();
    this.emit("VoiceConversationEnded", reason);
  }

  private isActive(): boolean { return this.getSession().state !== "asleep"; }
  private assertCurrent(generation: number): void {
    if (generation !== this.generation) throw new Error("Voice conversation was cancelled.");
  }
  private move(action: Parameters<ConversationSessionManager["transition"]>[0]): void {
    this.sessions.transition(action);
    this.emit("VoiceConversationStateChanged");
  }
  private clearCaptureTimer(): void {
    if (this.captureTimer) clearTimeout(this.captureTimer);
    this.captureTimer = null;
  }
  private emit(type: ConversationSessionEventType, reason?: string): void {
    const event: ConversationSessionEvent = { type, session: this.getSession(), timestamp: new Date().toISOString(), reason };
    this.listeners.forEach((listener) => listener(event));
  }

  private async interrupt(): Promise<void> {
    if (this.interrupted || this.getSession().state !== "speaking") return;
    this.interrupted = true;
    const generation = ++this.generation;
    this.sessions.markInterrupted();
    this.move("interrupt");
    this.lifecycle.cancelAll();
    this.clearCaptureTimer();
    await this.vad.stop().catch(() => undefined);
    await delay(POST_TTS_GUARD_MS);
    if (generation !== this.generation || !this.isActive()) {
      this.interrupted = false;
      return;
    }
    this.move("recover");
    this.interrupted = false;
    await this.listen(generation);
  }
}

function normalizeError(error: unknown): string {
  const message = error instanceof Error ? error.message : "Voice conversation failed.";
  if (/permission/i.test(message)) return "Microphone permission was denied.";
  if (/transcri|whisper|speech recognition/i.test(message)) return "Speech transcription failed.";
  if (/provider|response|chat/i.test(message)) return "The chat provider could not complete the turn.";
  if (/play|speech/i.test(message)) return "Speech playback failed.";
  if (/timeout/i.test(message)) return "The voice conversation operation timed out.";
  if (/cancel/i.test(message)) return "The voice conversation was cancelled.";
  return "The voice conversation ended safely after an unexpected error.";
}

function isEcho(transcript: string, assistantText: string): boolean {
  const left = normalizeSpeech(transcript);
  const right = normalizeSpeech(assistantText);
  if (!left || !right) return false;
  if (right.includes(left) && left.length >= 4) return true;
  return similarity(left, right) >= ECHO_SIMILARITY_THRESHOLD;
}

function normalizeSpeech(value: string): string {
  return value.normalize("NFKC").toLocaleLowerCase().replace(/[\p{P}\p{S}\s]+/gu, "");
}

function similarity(left: string, right: string): number {
  const shorter = left.length <= right.length ? left : right;
  const longer = left.length <= right.length ? right : left;
  if (!shorter.length) return 0;
  let best = 0;
  for (let offset = 0; offset <= Math.max(0, longer.length - shorter.length); offset += 1) {
    const window = longer.slice(offset, offset + shorter.length);
    let matches = 0;
    for (let index = 0; index < shorter.length; index += 1) {
      if (shorter[index] === window[index]) matches += 1;
    }
    best = Math.max(best, matches / shorter.length);
  }
  return best;
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
