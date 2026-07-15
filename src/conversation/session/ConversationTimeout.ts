export interface ConversationTimeoutConfig {
  userIdleTimeoutMs: number;
  maximumSessionDurationMs: number;
  speakingTimeoutMs: number;
  processingTimeoutMs: number;
}

export const DEFAULT_CONVERSATION_TIMEOUTS: ConversationTimeoutConfig = {
  userIdleTimeoutMs: 60_000,
  maximumSessionDurationMs: 30 * 60_000,
  speakingTimeoutMs: 120_000,
  processingTimeoutMs: 120_000,
};

export class ConversationTimeout {
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private maximumTimer: ReturnType<typeof setTimeout> | null = null;
  constructor(readonly config: ConversationTimeoutConfig = DEFAULT_CONVERSATION_TIMEOUTS) {}

  startIdle(onTimeout: () => void): void {
    this.clearIdle();
    this.idleTimer = setTimeout(onTimeout, this.config.userIdleTimeoutMs);
  }

  startMaximum(onTimeout: () => void): void {
    this.clearMaximum();
    this.maximumTimer = setTimeout(onTimeout, this.config.maximumSessionDurationMs);
  }

  async processing<T>(operation: Promise<T>): Promise<T> {
    return withTimeout(operation, this.config.processingTimeoutMs, "Conversation processing timed out.");
  }

  async speaking<T>(operation: Promise<T>): Promise<T> {
    return withTimeout(operation, this.config.speakingTimeoutMs, "Assistant speaking timed out.");
  }

  clearIdle(): void { if (this.idleTimer) clearTimeout(this.idleTimer); this.idleTimer = null; }
  clearMaximum(): void { if (this.maximumTimer) clearTimeout(this.maximumTimer); this.maximumTimer = null; }
  clearAll(): void { this.clearIdle(); this.clearMaximum(); }
}

function withTimeout<T>(operation: Promise<T>, milliseconds: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), milliseconds);
    operation.then(
      (value) => { clearTimeout(timer); resolve(value); },
      (error) => { clearTimeout(timer); reject(error); },
    );
  });
}
