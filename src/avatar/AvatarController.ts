import {
  DEFAULT_AVATAR_ANIMATION,
  MINIMUM_BLINK_VARIANCE_MS,
  type AvatarAnimation,
} from "./AvatarAnimation";
import type { AvatarEmotion } from "./AvatarEmotion";
import type { AvatarState } from "./AvatarState";

export interface AvatarSnapshot {
  state: AvatarState;
  emotion: AvatarEmotion;
  isBlinking: boolean;
  animationEnabled: boolean;
}

type AvatarListener = (snapshot: AvatarSnapshot) => void;

export class AvatarController {
  private snapshot: AvatarSnapshot = {
    state: "idle",
    emotion: "neutral",
    isBlinking: false,
    animationEnabled: true,
  };
  private readonly listeners = new Set<AvatarListener>();
  private blinkTimer: ReturnType<typeof setTimeout> | null = null;
  private blinkEndTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly animation: AvatarAnimation = DEFAULT_AVATAR_ANIMATION) {
    this.scheduleBlink();
  }

  getSnapshot(): AvatarSnapshot {
    return { ...this.snapshot };
  }

  setState(state: AvatarState): void {
    this.update({ state });
  }

  setEmotion(emotion: AvatarEmotion): void {
    this.update({ emotion });
  }

  setAnimationEnabled(animationEnabled: boolean): void {
    this.clearBlinkTimers();
    this.update({ animationEnabled, isBlinking: false });
    if (animationEnabled) this.scheduleBlink();
  }

  subscribe(listener: AvatarListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => this.listeners.delete(listener);
  }

  dispose(): void {
    this.clearBlinkTimers();
    this.listeners.clear();
  }

  private scheduleBlink(): void {
    if (!this.snapshot.animationEnabled) return;
    const delay = this.animation.blinkDelayMs +
      Math.random() * MINIMUM_BLINK_VARIANCE_MS;
    this.blinkTimer = setTimeout(() => {
      this.update({ isBlinking: true });
      this.blinkEndTimer = setTimeout(() => {
        this.update({ isBlinking: false });
        this.scheduleBlink();
      }, this.animation.blinkDurationMs);
    }, delay);
  }

  private update(changes: Partial<AvatarSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...changes };
    const snapshot = this.getSnapshot();
    this.listeners.forEach((listener) => listener(snapshot));
  }

  private clearBlinkTimers(): void {
    if (this.blinkTimer) clearTimeout(this.blinkTimer);
    if (this.blinkEndTimer) clearTimeout(this.blinkEndTimer);
    this.blinkTimer = null;
    this.blinkEndTimer = null;
  }
}
