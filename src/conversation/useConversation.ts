import { useCallback, useEffect, useState } from "react";
import type { ProviderName } from "../providers/types";
import { ConversationFactory } from "./ConversationFactory";
import type { ConversationState } from "./ConversationTypes";

export function useConversation() {
  const [manager] = useState(() => ConversationFactory.create());
  const [state, setState] = useState<ConversationState>(() => manager.getState());

  useEffect(() => {
    const unsubscribe = manager.subscribe((event) => setState(event.session.currentState));
    return () => {
      unsubscribe();
      manager.dispose();
    };
  }, [manager]);

  const startConversation = useCallback(
    () => manager.startConversation().catch(() => undefined),
    [manager],
  );
  const finishUserSpeech = useCallback(
    () => manager.finishUserSpeech().catch(() => undefined),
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

  return {
    status: state,
    statusLabel: toStatusLabel(state),
    session: manager.getSession(),
    isListening: state === "listening",
    isThinking: state === "thinking" || state === "processing",
    isSpeaking: state === "speaking",
    isPaused: state === "paused",
    startConversation,
    finishUserSpeech,
    sendText,
    speak,
    pause,
    resume,
    stop,
    cancel,
    reset,
    getMessages,
  };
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
