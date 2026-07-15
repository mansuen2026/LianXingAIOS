import { ChatEngine } from "../chat/ChatEngine";
import { ChatSession } from "../chat/ChatSession";
import type { ChatMessage, ProviderName } from "../providers/types";
import { TtsService } from "../tts/TtsService";
import { VoiceInputService } from "../voice/VoiceInputService";
import type { ConversationEvent, ConversationEventListener, ConversationEventType } from "./ConversationEvents";
import { ConversationSession } from "./ConversationSession";
import type {
  ConversationFutureHooks,
  ConversationOptions,
  ConversationSessionSnapshot,
  ConversationState,
  ConversationTurnResult,
} from "./ConversationTypes";

const DEFAULT_TIMEOUT_MS = 120_000;

export class ConversationManager {
  private session = new ConversationSession();
  private chatSession = new ChatSession(this.session.conversationId);
  private readonly listeners = new Set<ConversationEventListener>();
  private operationGeneration = 0;
  private disposed = false;

  constructor(
    private readonly voice: VoiceInputService,
    private readonly chat: ChatEngine,
    private readonly speech: TtsService,
    private readonly options: ConversationOptions = {},
    private readonly futureHooks: ConversationFutureHooks = {},
  ) {}

  async startConversation(): Promise<void> {
    this.ensureAvailable();
    this.requireState(["idle", "completed", "cancelled", "error"]);
    this.prepareForTurn();
    this.transition("listening");
    this.emit("ConversationStarted");
    this.emit("UserSpeechStarted");
    try {
      await this.withTimeout(this.voice.startRecording(), "Voice input timed out.");
    } catch (error) {
      this.fail(error, "Voice input could not start.");
      throw error;
    }
  }

  async finishUserSpeech(): Promise<ConversationTurnResult> {
    this.ensureAvailable();
    this.requireState(["listening"]);
    const generation = this.operationGeneration;
    this.transition("processing");
    try {
      const result = await this.withTimeout(
        this.voice.stopRecording(),
        "Voice processing timed out.",
      );
      this.assertCurrent(generation);
      this.emit("UserSpeechFinished");
      return await this.processText(result.transcript, generation);
    } catch (error) {
      this.fail(error, "Voice input could not be processed.");
      throw error;
    }
  }

  async sendText(text: string, providerName: ProviderName = this.options.providerName ?? "mock"): Promise<ConversationTurnResult> {
    this.ensureAvailable();
    if (this.session.currentState === "speaking" || this.session.currentState === "paused") {
      this.speech.stop();
      this.emit("AssistantSpeakingFinished");
      this.transition("idle");
    }
    this.requireState(["idle", "completed", "cancelled", "error"]);
    this.prepareForTurn();
    return this.processText(text, this.operationGeneration, providerName);
  }

  beginThinking(): void {
    this.requireState(["idle", "processing"]);
    this.transition("thinking");
    this.emit("ThinkingStarted");
  }

  finishThinking(): void {
    this.requireState(["thinking"]);
    this.emit("ThinkingFinished");
    this.transition("completed");
  }

  async beginSpeaking(text: string): Promise<void> {
    this.ensureAvailable();
    this.requireState(["idle", "completed", "thinking"]);
    const generation = this.operationGeneration;
    this.transition("speaking");
    this.emit("AssistantSpeakingStarted");
    try {
      await this.withTimeout(this.speech.speak(text), "Speech playback timed out.");
      this.assertCurrent(generation);
      this.finishSpeaking();
    } catch (error) {
      this.fail(error, "Assistant speech could not be played.");
      throw error;
    }
  }

  pauseSpeaking(): void {
    this.requireState(["speaking"]);
    this.speech.pause();
    this.transition("paused");
  }

  resumeSpeaking(): void {
    this.requireState(["paused"]);
    this.speech.resume();
    this.transition("speaking");
  }

  finishSpeaking(): void {
    this.requireState(["speaking", "paused"]);
    this.speech.stop();
    this.transition("idle");
    this.emit("AssistantSpeakingFinished");
  }

  cancel(): void {
    if (this.disposed) return;
    this.operationGeneration += 1;
    this.voice.cancelRecording();
    this.speech.stop();
    this.transition("cancelled");
    this.emit("ConversationCancelled");
  }

  reset(): void {
    this.cancel();
    this.createSession();
  }

  getState(): ConversationState {
    return this.session.currentState;
  }

  getSession(): ConversationSessionSnapshot {
    return this.session.snapshot();
  }

  getMessages(): readonly ChatMessage[] {
    return this.chatSession.messages;
  }

  subscribe(listener: ConversationEventListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  dispose(): void {
    if (this.disposed) return;
    this.cancel();
    this.disposed = true;
    this.voice.dispose();
    this.speech.dispose();
    this.listeners.clear();
  }

  private async processText(
    text: string,
    generation: number,
    providerName: ProviderName = this.options.providerName ?? "mock",
  ): Promise<ConversationTurnResult> {
    this.beginThinking();
    try {
      const result = await this.withTimeout(
        this.chat.sendMessage(this.chatSession, text, providerName),
        "The assistant response timed out.",
      );
      this.assertCurrent(generation);
      this.emit("ThinkingFinished");
      this.session.completeTurn();
      const turn: ConversationTurnResult = {
        userText: text.trim(),
        assistantMessage: result.message,
        error: result.error?.message ?? null,
      };
      this.futureHooks.onTurnCompleted?.(turn);
      if (result.error) {
        this.fail(result.error, result.error.message);
      } else {
        this.transition("completed");
        this.emit("ConversationCompleted");
      }
      return turn;
    } catch (error) {
      this.fail(error, "The assistant response could not be completed.");
      throw error;
    }
  }

  private transition(state: ConversationState): void {
    this.session.transition(state);
  }

  private emit(type: ConversationEventType, message?: string): void {
    const event: ConversationEvent = {
      type,
      session: this.getSession(),
      timestamp: new Date().toISOString(),
      message,
    };
    this.listeners.forEach((listener) => listener(event));
  }

  private fail(error: unknown, fallback: string): void {
    if (this.session.currentState === "cancelled") return;
    const message = error instanceof Error ? error.message : fallback;
    this.transition("error");
    this.emit("ConversationError", message || fallback);
  }

  private createSession(): void {
    this.operationGeneration += 1;
    this.session = new ConversationSession();
    this.chatSession = new ChatSession(this.session.conversationId);
  }

  private prepareForTurn(): void {
    if (this.session.currentState === "cancelled" || this.session.currentState === "error") {
      this.createSession();
    } else if (this.session.currentState === "completed") {
      this.transition("idle");
    }
  }

  private requireState(allowed: readonly ConversationState[]): void {
    if (!allowed.includes(this.session.currentState)) {
      throw new Error(`Conversation cannot continue while ${this.session.currentState}.`);
    }
  }

  private ensureAvailable(): void {
    if (this.disposed) throw new Error("Conversation manager is no longer available.");
  }

  private assertCurrent(generation: number): void {
    if (generation !== this.operationGeneration) throw new Error("Conversation was cancelled.");
  }

  private async withTimeout<T>(operation: Promise<T>, message: string): Promise<T> {
    const timeoutMs = this.options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        operation,
        new Promise<T>((_, reject) => {
          timeout = setTimeout(() => reject(new Error(message)), timeoutMs);
        }),
      ]);
    } finally {
      if (timeout) clearTimeout(timeout);
    }
  }
}
