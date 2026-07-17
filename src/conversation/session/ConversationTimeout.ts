export const USER_INACTIVITY_TIMEOUT_MS = 45_000;

export class ConversationTimeout {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private deadline: number | null = null;
  private remaining = USER_INACTIVITY_TIMEOUT_MS;

  reset(onTimeout: () => void): void {
    this.clear();
    this.remaining = USER_INACTIVITY_TIMEOUT_MS;
    this.start(onTimeout);
  }

  pause(): void {
    if (this.deadline !== null) this.remaining = Math.max(0, this.deadline - Date.now());
    this.clearTimer();
  }

  resume(onTimeout: () => void): void {
    if (this.timer || this.remaining <= 0) return;
    this.start(onTimeout);
  }

  extend(onTimeout: () => void): void {
    this.reset(onTimeout);
  }

  clear(): void {
    this.clearTimer();
    this.remaining = USER_INACTIVITY_TIMEOUT_MS;
  }

  remainingMs(): number {
    return this.deadline === null ? this.remaining : Math.max(0, this.deadline - Date.now());
  }

  private start(onTimeout: () => void): void {
    this.deadline = Date.now() + this.remaining;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.deadline = null;
      this.remaining = 0;
      onTimeout();
    }, this.remaining);
  }

  private clearTimer(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.deadline = null;
  }
}
