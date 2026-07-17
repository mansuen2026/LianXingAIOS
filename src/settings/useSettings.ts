import { useCallback, useEffect, useRef, useState } from "react";
import type { ProviderName } from "../providers/types";
import type { SpeechPreferences } from "../tts/TtsTypes";
import type { SpeechToTextHealth, SpeechToTextProviderName } from "../voice/SpeechToTextProvider";
import { SettingsFactory } from "./SettingsFactory";

const REFRESH_INTERVAL_MS = 10_000;
export function useSettings(input: {
  visible: boolean; chatProvider: ProviderName; sttProvider: SpeechToTextProviderName;
  setChatProvider(value: ProviderName): void; setSttProvider(value: SpeechToTextProviderName): Promise<void>;
  getSttHealth(): Promise<SpeechToTextHealth>; setTtsPreferences(value: Partial<SpeechPreferences>): void; testTts(text: string): Promise<void>;
}) {
  const inputRef = useRef(input); inputRef.current = input;
  const [service] = useState(() => SettingsFactory.create({
    getChatProvider: () => inputRef.current.chatProvider, setChatProvider: (value) => inputRef.current.setChatProvider(value),
    getSttProvider: () => inputRef.current.sttProvider, setSttProvider: (value) => inputRef.current.setSttProvider(value),
    getSttHealth: () => inputRef.current.getSttHealth(), setTtsPreferences: (value) => inputRef.current.setTtsPreferences(value), testTts: (text) => inputRef.current.testTts(text),
  }));
  const [snapshot, setSnapshot] = useState<Awaited<ReturnType<typeof service.refresh>> | null>(null);
  const [loading, setLoading] = useState(false); const [error, setError] = useState<string | null>(null); const refreshGeneration = useRef(0);
  const refresh = useCallback(async () => {
    const generation = ++refreshGeneration.current;
    setLoading(true);
    try {
      const next = await service.refresh();
      if (refreshGeneration.current !== generation) return;
      setSnapshot(next);
      setError(null);
    } catch {
      if (refreshGeneration.current === generation) setError("System settings could not be refreshed safely.");
    } finally {
      if (refreshGeneration.current === generation) setLoading(false);
    }
  }, [service]);
  useEffect(() => { if (!input.visible) return; void refresh(); const timer = setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, REFRESH_INTERVAL_MS); return () => clearInterval(timer); }, [input.visible, refresh]);
  useEffect(() => () => service.dispose(), [service]);
  const perform = useCallback(async (operation: () => Promise<unknown>) => { setLoading(true); const generation = ++refreshGeneration.current; try { await operation(); const next = await service.refresh(); if (refreshGeneration.current === generation) { setSnapshot(next); setError(null); } } catch { if (refreshGeneration.current === generation) setError("The requested setting could not be applied safely."); } finally { if (refreshGeneration.current === generation) setLoading(false); } }, [service]);
  return { snapshot, loading, error, refresh, setChatProvider: (value: ProviderName) => perform(async () => service.setChatProvider(value)), setSttProvider: (value: SpeechToTextProviderName) => perform(() => service.setSttProvider(value)), setTtsPreferences: (value: Partial<SpeechPreferences>) => { service.setTtsPreferences(value); void refresh(); }, testTts: () => perform(() => service.testTts()), approveRoot: (path: string) => perform(() => service.approveRoot(path)), clearRoot: () => perform(() => service.clearRoot()), clearMockMemory: () => perform(() => service.clearMockMemory()) };
}
