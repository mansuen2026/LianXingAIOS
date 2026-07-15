export type HttpMethod = "GET" | "POST";

export type HttpResponseType = "json" | "text" | "stream";

export type NetworkErrorCode =
  | "timeout"
  | "cancelled"
  | "network"
  | "http"
  | "invalid_json"
  | "unexpected_response";

export interface RetryOptions {
  maxRetries: number;
  delayMs: number;
  backoffMultiplier: number;
}
