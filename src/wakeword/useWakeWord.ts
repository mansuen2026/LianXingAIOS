import { useCallback, useEffect, useRef, useState } from "react";
import { WakeWordFactory } from "./WakeWordFactory";

export function useWakeWord(startConversation: () => Promise<void>) {
  const [engine] = useState(() => WakeWordFactory.create(startConversation));
  const [snapshot, setSnapshot] = useState(() => engine.getSnapshot());
  const lifecycleGeneration = useRef(0);

  useEffect(() => {
    const generation = ++lifecycleGeneration.current;
    const unsubscribe = engine.subscribe((event) => setSnapshot(event.snapshot));
    return () => {
      unsubscribe();
      queueMicrotask(() => {
        if (lifecycleGeneration.current === generation) engine.dispose();
      });
    };
  }, [engine]);

  const enable = useCallback(async () => {
    engine.enable();
    setSnapshot(engine.getSnapshot());
    try { await engine.startListening(); }
    catch { setSnapshot(engine.getSnapshot()); }
  }, [engine]);
  const disable = useCallback(() => { engine.disable(); setSnapshot(engine.getSnapshot()); }, [engine]);
  const startListening = useCallback(() => engine.startListening().catch(() => undefined), [engine]);
  const checkPhrase = useCallback(() => engine.evaluateListening(), [engine]);

  return {
    ...snapshot,
    isEnabled: snapshot.config.enabled,
    isListening: snapshot.state === "listening",
    isCooldown: snapshot.state === "cooldown",
    enable,
    disable,
    startListening,
    checkPhrase,
  };
}
