export type Role = "user" | "assistant" | "system";

export type ProviderName = "mock" | "deepseek";

export type ProviderErrorCode =
  | "configuration"
  | "network"
  | "timeout"
  | "cancelled"
  | "bad_request"
  | "authentication"
  | "forbidden"
  | "rate_limit"
  | "server"
  | "invalid_response";

export class ProviderError extends Error {
  constructor(
    public readonly code: ProviderErrorCode,
    message: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

export interface ChatMessage {
  role: Role;
  content: string;
}

export interface ChatResponse {
  message: ChatMessage;
}

export interface StreamingChunk {
  content: string;
  done: boolean;
}
