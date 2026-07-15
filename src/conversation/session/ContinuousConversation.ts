import { ConversationLifecycle } from "./ConversationLifecycle";
import { ConversationPolicy } from "./ConversationPolicy";
import type { ConversationSessionEvent, ConversationSessionEventListener, ConversationSessionEventType } from "./ConversationSessionEvents";
import { ConversationSessionManager, type ContinuousSessionSnapshot } from "./ConversationSessionManager";
import { ConversationTimeout } from "./ConversationTimeout";

export class ContinuousConversation {
  private readonly listeners = new Set<ConversationSessionEventListener>();
  private operationGeneration = 0;

  constructor(
    private readonly sessions: ConversationSessionManager,
    private readonly timeouts: ConversationTimeout,
    private readonly policy: ConversationPolicy,
    private readonly lifecycle: ConversationLifecycle,
  ) {}

  async startFromWake(): Promise<void> {
    const state = this.getSession().state;
    if (isRunning(state)) {
      if (this.policy.shouldRestartOnWake()) await this.restart();
      return;
    }
    await this.start(false);
  }

  async startSession(): Promise<void> {
    if (isRunning(this.getSession().state)) return;
    await this.start(false);
  }

  async finishUserTurn(): Promise<void> {
    if (this.getSession().state !== "waiting_for_user") return;
    const generation = this.operationGeneration;
    this.timeouts.clearIdle();
    this.sessions.transition("processing");
    this.emit("ConversationTurnStarted");
    try {
      const result = await this.timeouts.processing(this.lifecycle.finishUserTurn());
      this.assertCurrent(generation);
      if (!result || result.error || !result.assistantMessage) {
        throw new Error(result?.error ?? "The conversation turn did not produce a response.");
      }
      this.sessions.transition("speaking");
      await this.timeouts.speaking(this.lifecycle.speak(result.assistantMessage.content));
      this.assertCurrent(generation);
      this.sessions.completeTurn();
      this.emit("ConversationTurnFinished");
      await this.waitForUser(generation);
    } catch (error) {
      if (generation !== this.operationGeneration) return;
      await this.handleError(error);
    }
  }

  async restart(): Promise<void> {
    await this.shutdown("restart");
    this.emit("ConversationRestarted");
    await this.start(true);
  }

  async end(): Promise<void> {
    await this.shutdown("manual");
  }

  getSession(): ContinuousSessionSnapshot { return this.sessions.snapshot(); }
  subscribe(listener: ConversationSessionEventListener): () => void { this.listeners.add(listener); return () => this.listeners.delete(listener); }
  dispose(): void { this.operationGeneration += 1; this.timeouts.clearAll(); this.lifecycle.cancel(); this.listeners.clear(); }

  private async start(restarted: boolean): Promise<void> {
    this.operationGeneration += 1;
    const generation = this.operationGeneration;
    this.lifecycle.reset();
    this.sessions.start();
    this.emit("ConversationSessionStarted", restarted ? "restart" : undefined);
    this.timeouts.startMaximum(() => void this.timeout("maximum session duration"));
    try { await this.waitForUser(generation); }
    catch (error) { await this.handleError(error); }
  }

  private async waitForUser(generation: number): Promise<void> {
    this.assertCurrent(generation);
    await this.lifecycle.startListening();
    this.assertCurrent(generation);
    this.sessions.transition("waiting_for_user");
    this.emit("ConversationWaiting");
    if (this.policy.shouldEndAfterInactivity()) {
      this.timeouts.startIdle(() => void this.timeout("user inactivity"));
    }
  }

  private async timeout(reason: string): Promise<void> {
    if (!isRunning(this.getSession().state)) return;
    this.emit("ConversationTimeout", reason);
    await this.shutdown("timeout");
  }

  private async shutdown(reason: "manual" | "timeout" | "restart" | "error"): Promise<void> {
    if (!isRunning(this.getSession().state) && this.getSession().state !== "error") return;
    this.operationGeneration += 1;
    this.sessions.transition("ending");
    this.timeouts.clearAll();
    this.lifecycle.cancel();
    this.sessions.end();
    this.emit(reason === "manual" ? "ConversationCancelled" : "ConversationEnded", reason);
  }

  private async handleError(error: unknown): Promise<void> {
    const reason = error instanceof Error ? error.message : "Continuous conversation failed.";
    this.sessions.end("error");
    this.emit("ConversationError", reason);
    if (this.policy.shouldRecoverFromTurnError()) {
      await this.restart();
    } else {
      await this.shutdown("error");
    }
  }

  private assertCurrent(generation: number): void {
    if (generation !== this.operationGeneration) throw new Error("Conversation session was interrupted.");
  }

  private emit(type: ConversationSessionEventType, reason?: string): void {
    const event: ConversationSessionEvent = { type, session: this.getSession(), timestamp: new Date().toISOString(), reason };
    this.listeners.forEach((listener) => listener(event));
  }
}

function isRunning(state: ContinuousSessionSnapshot["state"]): boolean {
  return !["idle", "ended", "error"].includes(state);
}
