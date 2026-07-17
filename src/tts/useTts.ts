import { useCallback, useEffect, useState } from "react";
import { TtsService } from "./TtsService";
import type { SpeechPreferences } from "./TtsTypes";

export function useTts() {
  const [service] = useState(() => new TtsService());
  const [state, setState] = useState(() => service.getStatus());
  const [voices, setVoices] = useState<Awaited<ReturnType<TtsService["getVoices"]>>>([]);

  useEffect(() => {
    const unsubscribe = service.subscribe(setState);
    void service.getVoices().then(setVoices).catch(() => setVoices([]));
    return () => {
      unsubscribe();
      service.dispose();
    };
  }, [service]);

  return {
    status: state.status,
    error: state.error,
    voices,
    isSpeaking: state.status === "speaking",
    play: useCallback((text: string) => service.speak(text), [service]),
    stop: useCallback(() => service.stop(), [service]),
    interrupt: useCallback(() => service.stop(), [service]),
    setPreferences: useCallback(
      (preferences: Partial<SpeechPreferences>) => service.setPreferences(preferences),
      [service],
    ),
  };
}
