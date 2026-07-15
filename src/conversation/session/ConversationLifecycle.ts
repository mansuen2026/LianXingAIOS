import type { ChatMessage } from "../../providers/types";

export interface ContinuousTurnResult {
  assistantMessage: ChatMessage | null;
  error: string | null;
}

export interface ConversationCoordinator {
  startListening(): Promise<void>;
  finishUserTurn(): Promise<ContinuousTurnResult | undefined>;
  speak(text: string): Promise<void>;
  cancel(): void;
  reset(): void;
}

export class ConversationLifecycle {
  constructor(private readonly coordinator: ConversationCoordinator) {}
  startListening(): Promise<void> { return this.coordinator.startListening(); }
  finishUserTurn(): Promise<ContinuousTurnResult | undefined> { return this.coordinator.finishUserTurn(); }
  speak(text: string): Promise<void> { return this.coordinator.speak(text); }
  cancel(): void { this.coordinator.cancel(); }
  reset(): void { this.coordinator.reset(); }
}
