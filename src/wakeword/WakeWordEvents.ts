import type { WakeWordDetection, WakeWordSnapshot } from "./WakeWordTypes";

export type WakeWordEvent =
  | { type: "WakeActivated"; snapshot: WakeWordSnapshot; detection: WakeWordDetection }
  | { type: "WakeStateChanged"; snapshot: WakeWordSnapshot };

export type WakeWordEventListener = (event: WakeWordEvent) => void;
