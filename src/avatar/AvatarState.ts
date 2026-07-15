export const AVATAR_STATES = [
  "idle",
  "listening",
  "thinking",
  "speaking",
  "happy",
  "sad",
  "error",
  "sleep",
] as const;

export type AvatarState = (typeof AVATAR_STATES)[number];

export function isAvatarState(value: string): value is AvatarState {
  return AVATAR_STATES.includes(value as AvatarState);
}
