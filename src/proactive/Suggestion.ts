import type { SuggestionInput, SuggestionSnapshot, SuggestionState } from "./SuggestionTypes";

export class Suggestion {
  readonly id: string;
  readonly createdAt: string;
  private stateValue: SuggestionState = "pending";

  constructor(
    private readonly input: SuggestionInput,
    id: string = crypto.randomUUID(),
    createdAt: string = new Date().toISOString(),
  ) {
    this.id = id;
    this.createdAt = createdAt;
  }

  get state(): SuggestionState {
    return this.stateValue;
  }

  transition(state: SuggestionState): void {
    if (isTerminal(this.stateValue)) return;
    this.stateValue = state;
  }

  isExpired(now: Date): boolean {
    return Boolean(this.input.expiresAt && new Date(this.input.expiresAt).getTime() <= now.getTime());
  }

  snapshot(): SuggestionSnapshot {
    return {
      ...this.input,
      id: this.id,
      state: this.stateValue,
      createdAt: this.createdAt,
    };
  }
}

function isTerminal(state: SuggestionState): boolean {
  return state === "dismissed" || state === "accepted" || state === "expired";
}
