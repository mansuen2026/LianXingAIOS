export type ContinuousSessionState =
  | "idle" | "active" | "waiting_for_user" | "processing" | "speaking"
  | "paused" | "ending" | "ended" | "error";

export interface ContinuousSessionSnapshot {
  sessionId: string | null;
  state: ContinuousSessionState;
  startedAt: string | null;
  lastActivityAt: string | null;
  endedAt: string | null;
  turnCount: number;
}

export class ConversationSessionManager {
  private snapshotValue: ContinuousSessionSnapshot = emptySnapshot();

  start(): ContinuousSessionSnapshot {
    const now = new Date().toISOString();
    this.snapshotValue = { sessionId: crypto.randomUUID(), state: "active", startedAt: now,
      lastActivityAt: now, endedAt: null, turnCount: 0 };
    return this.snapshot();
  }

  transition(state: ContinuousSessionState): void {
    this.snapshotValue = { ...this.snapshotValue, state, lastActivityAt: new Date().toISOString() };
  }

  completeTurn(): void {
    this.snapshotValue = { ...this.snapshotValue, turnCount: this.snapshotValue.turnCount + 1,
      lastActivityAt: new Date().toISOString() };
  }

  end(state: "ended" | "error" = "ended"): void {
    const now = new Date().toISOString();
    this.snapshotValue = { ...this.snapshotValue, state, lastActivityAt: now, endedAt: now };
  }

  reset(): void { this.snapshotValue = emptySnapshot(); }
  snapshot(): ContinuousSessionSnapshot { return { ...this.snapshotValue }; }
}

function emptySnapshot(): ContinuousSessionSnapshot {
  return { sessionId: null, state: "idle", startedAt: null, lastActivityAt: null, endedAt: null, turnCount: 0 };
}
