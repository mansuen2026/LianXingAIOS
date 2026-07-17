import { useCallback, useEffect, useRef, useState } from "react";
import type { ProviderName } from "../providers/types";
import type { SpeechPreferences } from "../tts/TtsTypes";
import type { ToolRequest } from "../tools/ToolTypes";
import type { SpeechToTextProviderName } from "../voice/SpeechToTextProvider";
import type { VoiceInputStatus } from "../voice/VoiceTypes";
import { VoiceFactory } from "../voice/VoiceFactory";
import { ConversationFactory } from "./ConversationFactory";
import type { ConversationState } from "./ConversationTypes";

export function useConversation() {
  const [manager] = useState(() => ConversationFactory.create());
  const [state, setState] = useState<ConversationState>(() => manager.getState());
  const [messages, setMessages] = useState(() => manager.getMessages());
  const [voiceStatus, setVoiceStatus] = useState(() => manager.getVoiceStatus());
  const [voiceProvider, setVoiceProvider] = useState(() => manager.getSpeechToTextProviderName());
  const [voiceProviderHealthy, setVoiceProviderHealthy] = useState<boolean | null>(true);
  const [voiceHealth, setVoiceHealth] = useState<Awaited<ReturnType<typeof manager.speechToTextHealthDetails>> | null>(null);
  const [whisperHealth, setWhisperHealth] = useState<Awaited<ReturnType<typeof manager.speechToTextHealthDetails>> | null>(null);
  const [speechPlaybackHealthy, setSpeechPlaybackHealthy] = useState<boolean | null>(null);
  const [conversationError, setConversationError] = useState<string | null>(null);
  const lifecycleGeneration = useRef(0);

  useEffect(() => {
    const generation = ++lifecycleGeneration.current;
    const unsubscribe = manager.subscribe((event) => { setState(event.session.currentState); setMessages(manager.getMessages()); if (event.type === "ConversationError") setConversationError(event.message ?? "Voice conversation failed."); else if (event.type === "ConversationStarted" || event.type === "ConversationCompleted") setConversationError(null); });
    const unsubscribeVoice = manager.subscribeVoice(setVoiceStatus);
    return () => {
      unsubscribe();
      unsubscribeVoice();
      queueMicrotask(() => {
        if (lifecycleGeneration.current === generation) manager.dispose();
      });
    };
  }, [manager]);

  useEffect(() => {
    void manager.speechToTextHealthDetails().then((health) => {
      setVoiceHealth(health);
      setVoiceProviderHealthy(health.healthy);
    });
    const whisper = VoiceFactory.createSpeechToTextProvider("whisper-cpp");
    void whisper.healthDetails?.().then(setWhisperHealth);
    void manager.textToSpeechHealth().then(setSpeechPlaybackHealthy).catch(() => setSpeechPlaybackHealthy(false));
  }, [manager]);

  const startConversation = useCallback(
    () => manager.startConversation().catch(() => undefined),
    [manager],
  );
  const finishUserSpeech = useCallback(
    (provider?: ProviderName) => manager.finishUserSpeech(provider).catch(() => undefined),
    [manager],
  );
  const transcribeUserSpeech = useCallback(
    () => manager.transcribeUserSpeech(),
    [manager],
  );
  const respondToTranscription = useCallback(
    (text: string, provider: ProviderName) => manager.respondToTranscription(text, provider),
    [manager],
  );
  const sendText = useCallback(
    (text: string, provider: ProviderName) => manager.sendText(text, provider),
    [manager],
  );
  const speak = useCallback(
    (text: string) => manager.beginSpeaking(text).catch(() => undefined),
    [manager],
  );
  const pause = useCallback(() => manager.pauseSpeaking(), [manager]);
  const resume = useCallback(() => manager.resumeSpeaking(), [manager]);
  const stop = useCallback(() => manager.finishSpeaking(), [manager]);
  const cancel = useCallback(() => manager.cancel(), [manager]);
  const reset = useCallback(() => manager.reset(), [manager]);
  const getMessages = useCallback(() => manager.getMessages(), [manager]);
  const requestToolExecution = useCallback(
    (request: ToolRequest) => manager.requestToolExecution(request),
    [manager],
  );
  const selectVoiceProvider = useCallback(async (name: SpeechToTextProviderName) => {
    try {
      if (isDevelopmentRuntime()) console.info("Speech recognition provider changed", name);
      manager.selectSpeechToTextProvider(name);
      setVoiceProvider(name);
      setVoiceProviderHealthy(null);
      const health = await manager.speechToTextHealthDetails();
      setVoiceHealth(health);
      if (name === "whisper-cpp") setWhisperHealth(health);
      setVoiceProviderHealthy(health.healthy);
    }
    catch { setVoiceProviderHealthy(false); }
  }, [manager]);
  const clearVoiceResult = useCallback(() => manager.clearVoiceResult(), [manager]);

  return {
    status: state,
    statusLabel: toStatusLabel(state),
    error: conversationError,
    session: manager.getSession(),
    isListening: state === "listening",
    isThinking: state === "thinking" || state === "processing",
    isSpeaking: state === "speaking",
    isPaused: state === "paused",
    startConversation,
    finishUserSpeech,
    transcribeUserSpeech,
    respondToTranscription,
    sendText,
    speak,
    pause,
    resume,
    stop,
    cancel,
    reset,
    getMessages,
    getActiveAudioStream: useCallback(() => manager.getActiveAudioStream(), [manager]),
    messages,
    requestToolExecution,
    voice: {
      status: voiceStatus.state, permission: voiceStatus.permission, durationMs: voiceStatus.durationMs,
      transcript: voiceStatus.result?.transcript ?? null, confidence: voiceStatus.result?.confidence ?? null,
      error: normalizePipelineVoiceError(voiceStatus.error), providerName: voiceProvider, providerHealthy: voiceProviderHealthy,
      health: voiceHealth,
      whisperHealth,
      isSupported: voiceStatus.state !== "unsupported", isRecording: voiceStatus.state === "recording",
      isProcessing: voiceStatus.state === "processing",
    },
    selectVoiceProvider,
    clearVoiceResult,
    speechPlayback: { providerName: manager.getTextToSpeechProviderName(), healthy: speechPlaybackHealthy },
    getSpeechToTextHealth: useCallback(() => manager.speechToTextHealthDetails(), [manager]),
    setSpeechPreferences: useCallback((value: Partial<SpeechPreferences>) => manager.setTextToSpeechPreferences(value), [manager]),
  };
}

function isDevelopmentRuntime(): boolean {
  return typeof location !== "undefined" && location.hostname === "localhost" && Boolean(location.port);
}

function normalizePipelineVoiceError(error: VoiceInputStatus["error"]): VoiceInputStatus["error"] {
  if (!error) return null;
  const codes: Record<string, string> = {
    support: "VOICE_UNSUPPORTED",
    permission: "VOICE_PERMISSION_DENIED",
    device: "VOICE_RECORDING_FAILED",
    recording: "VOICE_RECORDING_FAILED",
    audio: "VOICE_RECORDING_FAILED",
    transcription: "VOICE_TRANSCRIPTION_FAILED",
    cancelled: "VOICE_INTERRUPTED",
    unknown: "UNKNOWN_VOICE_ERROR",
  };
  return { ...error, code: codes[error.causeCategory] ?? "UNKNOWN_VOICE_ERROR" };
}

function toStatusLabel(state: ConversationState): string {
  const labels: Record<ConversationState, string> = {
    idle: "Ready",
    listening: "Listening...",
    processing: "Processing...",
    thinking: "Thinking...",
    speaking: "Speaking...",
    paused: "Paused",
    cancelled: "Cancelled",
    completed: "Ready",
    error: "Error",
  };
  return labels[state];
}
