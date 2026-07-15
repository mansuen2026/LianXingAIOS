import type { ChatMessage } from "../providers/types";
import type { ChatSessionSnapshot } from "./ChatTypes";

export class ChatSession {
  readonly conversationId: string;
  readonly createdAt: string;
  private updatedAtValue: string;
  private readonly messageList: ChatMessage[] = [];

  constructor(conversationId: string = crypto.randomUUID()) {
    const now = new Date().toISOString();
    this.conversationId = conversationId;
    this.createdAt = now;
    this.updatedAtValue = now;
  }

  get messages(): readonly ChatMessage[] {
    return this.messageList.map((message) => ({ ...message }));
  }

  get updatedAt(): string {
    return this.updatedAtValue;
  }

  addMessage(message: ChatMessage): void {
    this.messageList.push({ ...message });
    this.updatedAtValue = new Date().toISOString();
  }

  snapshot(): ChatSessionSnapshot {
    return {
      conversationId: this.conversationId,
      messages: this.messages,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}
