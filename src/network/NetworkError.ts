import type { NetworkErrorCode } from "./NetworkTypes";

export class NetworkError extends Error {
  constructor(
    public readonly code: NetworkErrorCode,
    message: string,
    public readonly status?: number,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = "NetworkError";
  }

  static timeout(): NetworkError {
    return new NetworkError("timeout", "The network request timed out");
  }

  static cancelled(): NetworkError {
    return new NetworkError("cancelled", "The network request was cancelled");
  }

  static failure(cause?: unknown): NetworkError {
    return new NetworkError("network", "The network request failed", undefined, cause);
  }

  static http(status: number): NetworkError {
    return new NetworkError("http", `The server returned HTTP ${status}`, status);
  }

  static invalidJson(cause?: unknown): NetworkError {
    return new NetworkError(
      "invalid_json",
      "The server returned invalid JSON",
      undefined,
      cause,
    );
  }

  static unexpected(message = "The server returned an unexpected response"): NetworkError {
    return new NetworkError("unexpected_response", message);
  }
}
