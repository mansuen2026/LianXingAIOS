import { useCallback, useEffect, useState } from "react";
import { TtsService } from "./TtsService";

export function useSpeech() {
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

  const speak = useCallback(
    (text: string) => service.speak(text).catch(() => undefined),
    [service],
  );
  const pause = useCallback(() => service.pause(), [service]);
  const resume = useCallback(() => service.resume(), [service]);
  const stop = useCallback(() => service.stop(), [service]);

  return {
    status: state.status,
    voices,
    isSpeaking: state.status === "speaking",
    isPaused: state.status === "paused",
    speak,
    pause,
    resume,
    stop,
  };
}
