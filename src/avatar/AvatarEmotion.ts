export const AVATAR_EMOTIONS = [
  "neutral",
  "happy",
  "thinking",
  "focused",
  "surprised",
  "confused",
  "error",
] as const;

export type AvatarEmotion = (typeof AVATAR_EMOTIONS)[number];

export function isAvatarEmotion(value: string): value is AvatarEmotion {
  return AVATAR_EMOTIONS.includes(value as AvatarEmotion);
}
