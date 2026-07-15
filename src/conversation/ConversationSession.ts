import type {
  ConversationSessionSnapshot,
  ConversationState,
} from "./ConversationTypes";

export class ConversationSession {
  readonly sessionId: string;
  readonly conversationId: string;
  readonly startedAt: string;
  private lastActivityValue: string;
  private currentStateValue: ConversationState = "idle";
  private turnCountValue = 0;

  constructor(
    sessionId: string = crypto.randomUUID(),
    conversationId: string = crypto.randomUUID(),
  ) {
    const now = new Date().toISOString();
    this.sessionId = sessionId;
    this.conversationId = conversationId;
    this.startedAt = now;
    this.lastActivityValue = now;
  }

  get currentState(): ConversationState {
    return this.currentStateValue;
  }

  transition(state: ConversationState): void {
    this.currentStateValue = state;
    this.touch();
  }

  completeTurn(): void {
    this.turnCountValue += 1;
    this.touch();
  }

  snapshot(): ConversationSessionSnapshot {
    return {
      sessionId: this.sessionId,
      conversationId: this.conversationId,
      startedAt: this.startedAt,
      lastActivity: this.lastActivityValue,
      currentState: this.currentStateValue,
      turnCount: this.turnCountValue,
    };
  }

  private touch(): void {
    this.lastActivityValue = new Date().toISOString();
  }
}
