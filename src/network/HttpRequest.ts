import type { HttpMethod, HttpResponseType } from "./NetworkTypes";

export interface HttpRequest {
  url: string;
  method: HttpMethod;
  headers?: Readonly<Record<string, string>>;
  authorization?: string;
  body?: unknown;
  timeoutMs?: number;
  signal?: AbortSignal;
  responseType?: HttpResponseType;
}

export type GetRequest = Omit<HttpRequest, "method" | "body">;
export type PostRequest = Omit<HttpRequest, "method">;
