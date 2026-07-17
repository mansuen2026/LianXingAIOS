import type { WakeWordConfiguration } from "./WakeWordTypes";

export const DEFAULT_WAKE_WORD_CONFIG: WakeWordConfiguration = {
  enabled: false,
  wakePhrase: "憐星",
  sensitivity: 0.72,
  cooldownMs: 5_000,
  microphoneDeviceId: "default",
  bargeIn: false,
};

export function normalizeWakeWordConfig(
  input: Partial<WakeWordConfiguration>,
  current: WakeWordConfiguration = DEFAULT_WAKE_WORD_CONFIG,
): WakeWordConfiguration {
  return {
    ...current,
    ...input,
    wakePhrase: "憐星",
    microphoneDeviceId: "default",
    sensitivity: Math.min(0.95, Math.max(0.5, input.sensitivity ?? current.sensitivity)),
    cooldownMs: Math.min(60_000, Math.max(1_000, Math.floor(input.cooldownMs ?? current.cooldownMs))),
  };
}
