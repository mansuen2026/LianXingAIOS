import type { AvatarAssets } from "./AvatarAssets";
import { DEFAULT_FEMALE_AVATAR_ASSETS } from "./AvatarAssets";
import { AvatarController } from "./AvatarController";

export interface AvatarInstance {
  controller: AvatarController;
  assets: AvatarAssets;
}

export class AvatarFactory {
  static createDefaultFemaleAvatar(
    assets: AvatarAssets = DEFAULT_FEMALE_AVATAR_ASSETS,
  ): AvatarInstance {
    return {
      controller: new AvatarController(),
      assets: { ...assets },
    };
  }
}
