import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { ChatProvider } from "./ChatProvider";
import {
  ProviderError,
  type ChatMessage,
  type ChatResponse,
  type ProviderErrorCode,
  type ProviderName,
  type StreamingChunk,
} from "./types";

const STREAM_EVENT_NAME = "deepseek-stream";

interface BackendChatResponse {
  requestId: string;
  content: string;
}

interface BackendHealthResponse {
  configured: boolean;
  message: string;
}

interface BackendError {
  code: string;
  message: string;
  httpStatus?: number;
  requestId: string;
}

interface BackendStreamEvent {
  requestId: string;
  kind: "chunk" | "done" | "error" | "cancelled";
  content?: string;
  error?: BackendError;
}

type StreamQueueEvent = BackendStreamEvent | { kind: "commandDone" };

export class DeepSeekProvider implements ChatProvider {
  private activeRequestId: string | null = null;

  name(): ProviderName {
    return "deepseek";
  }

  async health(): Promise<boolean> {
    try {
      const response = await invoke<BackendHealthResponse>("deepseek_health");
      return response.configured;
    } catch {
      return false;
    }
  }

  cancel(): void {
    const requestId = this.activeRequestId;
    if (!requestId) return;
    this.activeRequestId = null;
    void invoke("deepseek_cancel", { requestId }).catch(() => undefined);
  }

  async chat(messages: readonly ChatMessage[]): Promise<ChatResponse> {
    const requestId = this.beginRequest();

    try {
      const response = await invoke<BackendChatResponse>("deepseek_chat", {
        request: {
          requestId,
          messages,
          stream: false,
        },
      });
      if (!response.content) {
        throw new ProviderError("invalid_response", "DeepSeek returned an empty response");
      }
      return {
        message: {
          role: "assistant",
          content: response.content,
        },
      };
    } catch (error) {
      throw normalizeBackendError(error);
    } finally {
      this.finishRequest(requestId);
    }
  }

  async *stream(messages: readonly ChatMessage[]): AsyncIterable<StreamingChunk> {
    const requestId = this.beginRequest();
    const queue = createEventQueue();
    let unlisten: UnlistenFn | null = null;
    let terminal = false;

    try {
      unlisten = await listen<BackendStreamEvent>(STREAM_EVENT_NAME, ({ payload }) => {
        if (payload.requestId === requestId) queue.push(payload);
      });

      void invoke<BackendChatResponse>("deepseek_chat", {
        request: {
          requestId,
          messages,
          stream: true,
        },
      }).then(
        () => queue.push({ kind: "commandDone" }),
        (error: unknown) =>
          queue.push({
            requestId,
            kind: "error",
            error: toBackendError(error, requestId),
          }),
      );

      while (true) {
        const event = await queue.next();
        if (event.kind === "chunk") {
          if (event.content) yield { content: event.content, done: false };
          continue;
        }
        if (event.kind === "done" || event.kind === "commandDone") {
          terminal = true;
          return;
        }
        terminal = true;
        throw normalizeBackendError(event.error ?? {
          code: event.kind === "cancelled" ? "CANCELLED" : "UNKNOWN_ERROR",
          message: "DeepSeek request failed",
          requestId,
        });
      }
    } catch (error) {
      throw normalizeBackendError(error);
    } finally {
      unlisten?.();
      if (!terminal && this.activeRequestId === requestId) {
        void invoke("deepseek_cancel", { requestId }).catch(() => undefined);
      }
      this.finishRequest(requestId);
    }
  }

  private beginRequest(): string {
    this.cancel();
    const requestId = crypto.randomUUID();
    this.activeRequestId = requestId;
    return requestId;
  }

  private finishRequest(requestId: string): void {
    if (this.activeRequestId === requestId) {
      this.activeRequestId = null;
    }
  }
}

function createEventQueue() {
  const events: StreamQueueEvent[] = [];
  let wake: (() => void) | null = null;

  return {
    push(event: StreamQueueEvent) {
      events.push(event);
      wake?.();
      wake = null;
    },
    async next(): Promise<StreamQueueEvent> {
      while (events.length === 0) {
        await new Promise<void>((resolve) => {
          wake = resolve;
        });
      }
      return events.shift()!;
    },
  };
}

function toBackendError(error: unknown, requestId: string): BackendError {
  if (isBackendError(error)) return error;
  return {
    code: "UNKNOWN_ERROR",
    message: "DeepSeek request failed",
    requestId,
  };
}

function normalizeBackendError(error: unknown): ProviderError {
  if (error instanceof ProviderError) return error;
  const backend = isBackendError(error) ? error : null;
  const codes: Record<string, ProviderErrorCode> = {
    CONFIGURATION_ERROR: "configuration",
    VALIDATION_ERROR: "bad_request",
    TIMEOUT: "timeout",
    CANCELLED: "cancelled",
    NETWORK_ERROR: "network",
    UNAUTHORIZED: "authentication",
    FORBIDDEN: "forbidden",
    RATE_LIMITED: "rate_limit",
    BAD_REQUEST: "bad_request",
    SERVER_ERROR: "server",
    INVALID_RESPONSE: "invalid_response",
    UNKNOWN_ERROR: "network",
  };
  const code = backend ? (codes[backend.code] ?? "network") : "network";
  const messages: Record<ProviderErrorCode, string> = {
    configuration: "The selected provider is not configured.",
    bad_request: "The provider could not process this message.",
    timeout: "The provider took too long to respond.",
    cancelled: "The request was cancelled.",
    network: "The provider could not be reached.",
    authentication: "The selected provider could not authenticate.",
    forbidden: "The selected provider denied access.",
    rate_limit: "The selected provider is temporarily rate limited.",
    server: "The provider service is temporarily unavailable.",
    invalid_response: "The provider returned an invalid response.",
  };
  return new ProviderError(code, messages[code]);
}

function isBackendError(error: unknown): error is BackendError {
  return Boolean(
    error &&
      typeof error === "object" &&
      "code" in error &&
      typeof error.code === "string" &&
      "requestId" in error &&
      typeof error.requestId === "string",
  );
}
