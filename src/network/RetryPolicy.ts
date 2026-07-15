import { NetworkError } from "./NetworkError";
import type { RetryOptions } from "./NetworkTypes";

const DEFAULT_OPTIONS: RetryOptions = {
  maxRetries: 2,
  delayMs: 250,
  backoffMultiplier: 2,
};

export class RetryPolicy {
  constructor(private readonly options: RetryOptions = DEFAULT_OPTIONS) {}

  async execute<T>(operation: (attempt: number) => Promise<T>): Promise<T> {
    let attempt = 0;

    while (true) {
      try {
        return await operation(attempt);
      } catch (error) {
        if (!this.shouldRetry(error) || attempt >= this.options.maxRetries) {
          throw error;
        }

        await delay(
          this.options.delayMs * this.options.backoffMultiplier ** attempt,
        );
        attempt += 1;
      }
    }
  }

  private shouldRetry(error: unknown): boolean {
    if (!(error instanceof NetworkError)) return false;
    if (error.code === "network" || error.code === "timeout") return true;
    if (error.code !== "http" || error.status === undefined) return false;
    return error.status === 408 || error.status === 425 || error.status === 429 || error.status >= 500;
  }
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
