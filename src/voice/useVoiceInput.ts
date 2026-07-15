import { useCallback, useEffect, useRef, useState } from "react";
import type { SpeechToTextProviderName } from "./SpeechToTextProvider";
import { VoiceFactory } from "./VoiceFactory";

export function useVoiceInput() {
  const [service] = useState(() => VoiceFactory.create());
  const [status, setStatus] = useState(() => service.getStatus());
  const [providerName, setProviderName] = useState<SpeechToTextProviderName>("mock-stt");
  const [providerHealthy, setProviderHealthy] = useState<boolean | null>(true);
  const lifecycleGeneration = useRef(0);

  useEffect(() => {
    const generation = ++lifecycleGeneration.current;
    let mounted = true;
    const unsubscribe = service.subscribe((nextStatus) => {
      if (mounted) setStatus(nextStatus);
    });
    void service.initialize().catch(() => undefined);
    return () => {
      mounted = false;
      unsubscribe();
      queueMicrotask(() => {
        if (lifecycleGeneration.current === generation) service.dispose();
      });
    };
  }, [service]);

  const requestPermission = useCallback(
    () => service.requestPermission().catch(() => undefined),
    [service],
  );
  const startRecording = useCallback(async () => {
    service.clearError();
    try {
      if (service.getStatus().permission !== "granted") {
        await service.requestPermission();
      }
      await service.startRecording();
    } catch {
      // VoiceInputService publishes a normalized safe error for the UI.
    }
  }, [service]);
  const stopRecording = useCallback(
    () => service.stopRecording().catch(() => undefined),
    [service],
  );
  const cancelRecording = useCallback(() => service.cancelRecording(), [service]);
  const clearResult = useCallback(() => service.clearResult(), [service]);
  const selectProvider = useCallback(
    async (nextProvider: SpeechToTextProviderName) => {
      try {
        service.setSpeechToTextProvider(
          VoiceFactory.createSpeechToTextProvider(nextProvider),
        );
        setProviderName(nextProvider);
        setProviderHealthy(null);
        setProviderHealthy(await service.providerHealth());
      } catch {
        // Selection is disabled while a voice operation is active.
      }
    },
    [service],
  );

  return {
    status: status.state,
    permission: status.permission,
    isSupported: status.state !== "unsupported",
    isRecording: status.state === "recording",
    isProcessing: status.state === "processing",
    durationMs: status.durationMs,
    lastTranscript: status.result?.transcript ?? null,
    error: status.error,
    providerName,
    providerHealthy,
    requestPermission,
    startRecording,
    stopRecording,
    cancelRecording,
    clearResult,
    selectProvider,
  };
}
