import type { WakeWordConfiguration } from "./WakeWordTypes";

export const DEFAULT_WAKE_WORD_CONFIG: WakeWordConfiguration = {
  wakePhrase: "憐星",
  enabled: false,
  cooldownMs: 5_000,
  sensitivity: 0.85,
  autoStartConversation: true,
};

export function normalizeWakeWordConfig(
  config: Partial<WakeWordConfiguration>,
  current: WakeWordConfiguration = DEFAULT_WAKE_WORD_CONFIG,
): WakeWordConfiguration {
  const wakePhrase = (config.wakePhrase ?? current.wakePhrase).trim();
  if (!wakePhrase) throw new Error("Wake phrase must not be empty.");
  return {
    wakePhrase,
    enabled: config.enabled ?? current.enabled,
    cooldownMs: Math.max(0, Math.floor(config.cooldownMs ?? current.cooldownMs)),
    sensitivity: Math.min(1, Math.max(0.5, config.sensitivity ?? current.sensitivity)),
    autoStartConversation: config.autoStartConversation ?? current.autoStartConversation,
  };
}
