import { Suggestion } from "./Suggestion";
import type { SuggestionSnapshot, SuggestionState } from "./SuggestionTypes";

const PRIORITY_ORDER = { CRITICAL: 0, HIGH: 1, NORMAL: 2, LOW: 3 } as const;

export class SuggestionQueue {
  private readonly suggestions = new Map<string, Suggestion>();

  enqueue(suggestion: Suggestion): void {
    this.suggestions.set(suggestion.id, suggestion);
  }

  get(id: string): SuggestionSnapshot | null {
    return this.suggestions.get(id)?.snapshot() ?? null;
  }

  list(state?: SuggestionState, now: Date = new Date()): SuggestionSnapshot[] {
    this.expire(now);
    return Array.from(this.suggestions.values())
      .map((suggestion) => suggestion.snapshot())
      .filter((suggestion) => !state || suggestion.state === state)
      .sort(compareSuggestions);
  }

  markShown(id: string): void {
    this.suggestions.get(id)?.transition("shown");
  }

  dismiss(id: string): void {
    this.suggestions.get(id)?.transition("dismissed");
  }

  accept(id: string): void {
    this.suggestions.get(id)?.transition("accepted");
  }

  hasActiveDuplicate(source: string, title: string, category: string): boolean {
    return Array.from(this.suggestions.values()).some((suggestion) => {
      const snapshot = suggestion.snapshot();
      return (snapshot.state === "pending" || snapshot.state === "shown") &&
        (normalize(snapshot.source) === normalize(source) ||
          (normalize(snapshot.title) === normalize(title) && snapshot.category === category));
    });
  }

  private expire(now: Date): void {
    this.suggestions.forEach((suggestion) => {
      if (suggestion.isExpired(now)) suggestion.transition("expired");
    });
  }
}

function compareSuggestions(left: SuggestionSnapshot, right: SuggestionSnapshot): number {
  const priority = PRIORITY_ORDER[left.priority] - PRIORITY_ORDER[right.priority];
  return priority || left.createdAt.localeCompare(right.createdAt);
}

function normalize(value: string): string {
  return value.trim().toLocaleLowerCase();
}
