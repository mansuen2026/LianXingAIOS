import { Suggestion } from "./Suggestion";
import { SuggestionPolicy } from "./SuggestionPolicy";
import { SuggestionQueue } from "./SuggestionQueue";
import type {
  ProactiveContext,
  SuggestionCooldowns,
  SuggestionInput,
  SuggestionSnapshot,
} from "./SuggestionTypes";

const HOUR_MS = 60 * 60 * 1_000;

export const DEFAULT_SUGGESTION_COOLDOWNS: SuggestionCooldowns = {
  LOW: 24 * HOUR_MS,
  NORMAL: 12 * HOUR_MS,
  HIGH: 2 * HOUR_MS,
  CRITICAL: 0,
};

export class ProactiveEngine {
  private readonly lastSuggestedAt = new Map<string, number>();

  constructor(
    private readonly policy: SuggestionPolicy,
    private readonly queue: SuggestionQueue,
    private readonly cooldowns: SuggestionCooldowns = DEFAULT_SUGGESTION_COOLDOWNS,
  ) {}

  evaluate(context: ProactiveContext): SuggestionSnapshot[] {
    const now = context.now ?? new Date();
    for (const input of this.policy.evaluate(context)) {
      if (!this.canSuggest(input, now)) continue;
      const suggestion = new Suggestion(input, undefined, now.toISOString());
      this.queue.enqueue(suggestion);
      this.lastSuggestedAt.set(duplicateKey(input), now.getTime());
    }
    return this.getPending(now);
  }

  getPending(now: Date = new Date()): SuggestionSnapshot[] {
    return this.queue.list("pending", now);
  }

  markShown(id: string): void {
    this.queue.markShown(id);
  }

  accept(id: string): void {
    this.queue.accept(id);
  }

  dismiss(id: string): void {
    this.queue.dismiss(id);
  }

  getAll(now: Date = new Date()): SuggestionSnapshot[] {
    return this.queue.list(undefined, now);
  }

  private canSuggest(input: SuggestionInput, now: Date): boolean {
    if (this.queue.hasActiveDuplicate(input.source, input.title, input.category)) return false;
    const lastSuggested = this.lastSuggestedAt.get(duplicateKey(input));
    if (lastSuggested === undefined) return true;
    return now.getTime() - lastSuggested >= this.cooldowns[input.priority];
  }
}

function duplicateKey(input: SuggestionInput): string {
  return [input.source, input.category, input.title]
    .map((value) => value.trim().toLocaleLowerCase())
    .join("|");
}
