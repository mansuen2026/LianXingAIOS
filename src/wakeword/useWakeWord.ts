import { useCallback, useEffect, useState } from "react";
import { WakeWordFactory } from "./WakeWordFactory";
import type { WakeWordConfiguration } from "./WakeWordTypes";

export function useWakeWord(acknowledge: () => Promise<void>, isTtsSpeaking: boolean) {
  const [service] = useState(() => WakeWordFactory.create(acknowledge));
  const [snapshot, setSnapshot] = useState(() => service.getSnapshot());

  useEffect(() => service.subscribe((event) => setSnapshot(event.snapshot)), [service]);
  useEffect(() => { service.setTtsSpeaking(isTtsSpeaking); }, [isTtsSpeaking, service]);
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") void service.pause();
      else void service.resume();
    };
    const handleDeviceChange = () => {
      const current = service.getSnapshot();
      if (current.config.enabled) void service.configure({ microphoneDeviceId: "default" });
    };
    document.addEventListener("visibilitychange", handleVisibility);
    navigator.mediaDevices?.addEventListener?.("devicechange", handleDeviceChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      navigator.mediaDevices?.removeEventListener?.("devicechange", handleDeviceChange);
    };
  }, [service]);
  useEffect(() => () => { void service.dispose(); }, [service]);

  const run = useCallback(async (operation: () => Promise<void>) => {
    try { await operation(); } finally { setSnapshot(service.getSnapshot()); }
  }, [service]);

  return {
    ...snapshot,
    isEnabled: snapshot.config.enabled,
    isListening: snapshot.state === "idle-listening",
    enable: useCallback(() => run(() => service.enable()), [run, service]),
    disable: useCallback(() => run(() => service.disable()), [run, service]),
    pause: useCallback(() => run(() => service.pause()), [run, service]),
    resume: useCallback(() => run(() => service.resume()), [run, service]),
    configure: useCallback(
      (config: Partial<WakeWordConfiguration>) => run(() => service.configure(config)),
      [run, service],
    ),
    test: useCallback(() => run(() => service.test()), [run, service]),
    claimForConversation: useCallback(() => run(() => service.claimForConversation()), [run, service]),
    releaseFromConversation: useCallback(() => run(() => service.releaseFromConversation()), [run, service]),
  };
}
