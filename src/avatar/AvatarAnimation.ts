export interface AvatarAnimation {
  blinkDelayMs: number;
  blinkDurationMs: number;
  breathingDurationMs: number;
  speakingDurationMs: number;
  headMovementDurationMs: number;
}

export const DEFAULT_AVATAR_ANIMATION: AvatarAnimation = {
  blinkDelayMs: 4_000,
  blinkDurationMs: 140,
  breathingDurationMs: 4_800,
  speakingDurationMs: 360,
  headMovementDurationMs: 8_000,
};

export const MINIMUM_BLINK_VARIANCE_MS = 1_500;
