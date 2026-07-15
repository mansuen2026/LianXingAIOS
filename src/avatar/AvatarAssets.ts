export interface AvatarAssets {
  body: string;
  face?: string;
  eyesOpen?: string;
  eyesClosed?: string;
  mouthOpen?: string;
  mouthClosed?: string;
  hair?: string;
}

export const DEFAULT_FEMALE_AVATAR_ASSETS: AvatarAssets = {
  body: new URL("../../assets/avatar/body.png", import.meta.url).href,
};
