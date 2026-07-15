import type { ProviderName } from "../providers/types";
import type { ChatMessage } from "../providers/types";
import { ChatEngine } from "./ChatEngine";
import { ChatSession } from "./ChatSession";
import type { ChatSendResult, ChatSessionSnapshot } from "./ChatTypes";

export class ChatService {
  private session = new ChatSession();

  constructor(private readonly engine: ChatEngine) {}

  sendMessage(content: string, providerName: ProviderName): Promise<ChatSendResult> {
    return this.engine.sendMessage(this.session, content, providerName);
  }

  clearConversation(): ChatSessionSnapshot {
    return this.createSession();
  }

  getMessages(): readonly ChatMessage[] {
    return this.session.messages;
  }

  createSession(): ChatSessionSnapshot {
    this.session = new ChatSession();
    return this.session.snapshot();
  }
}
