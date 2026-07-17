import { ProviderFactory } from "../providers/ProviderFactory";
import {
  ProviderError,
  type ChatMessage,
  type ProviderName,
} from "../providers/types";
import { ChatSession } from "./ChatSession";
import type { ChatError, ChatSendResult } from "./ChatTypes";

export class ChatEngine {
  private activeProvider: ReturnType<typeof ProviderFactory.create> | null = null;
  async sendMessage(
    session: ChatSession,
    content: string,
    providerName: ProviderName,
  ): Promise<ChatSendResult> {
    const normalizedContent = content.trim();

    if (!normalizedContent) {
      return {
        message: null,
        error: {
          code: "invalid_message",
          message: "Enter a message before sending.",
        },
      };
    }

    const userMessage: ChatMessage = {
      role: "user",
      content: normalizedContent,
    };
    session.addMessage(userMessage);

    const provider = ProviderFactory.create(providerName);
    try {
      this.activeProvider = provider;
      const response = await provider.chat([
        {
          role: "system",
          content: "請預設使用繁體中文回答。只有使用者明確要求其他語言時才切換語言。",
        },
        ...session.messages,
      ]);
      session.addMessage(response.message);
      return { message: response.message, error: null };
    } catch (error) {
      return { message: null, error: normalizeChatError(error) };
    } finally {
      if (this.activeProvider === provider) this.activeProvider = null;
    }
  }

  cancel(): void {
    this.activeProvider?.cancel();
    this.activeProvider = null;
  }
}

function normalizeChatError(error: unknown): ChatError {
  if (error instanceof ProviderError) {
    const messages: Partial<Record<ProviderError["code"], string>> = {
      configuration: "The selected provider is not configured.",
      authentication: "The selected provider could not authenticate.",
      forbidden: "The selected provider denied access.",
      rate_limit: "The selected provider is temporarily rate limited.",
      timeout: "The provider took too long to respond.",
      cancelled: "The request was cancelled.",
      bad_request: "The provider could not process this message.",
      server: "The provider service is temporarily unavailable.",
      invalid_response: "The provider returned an invalid response.",
      network: "The provider could not be reached.",
    };

    return {
      code: error.code,
      message: messages[error.code] ?? "The provider request failed.",
    };
  }

  return {
    code: "unknown",
    message: "The message could not be sent.",
  };
}
