import { useCallback, useEffect, useRef, useState } from "react";
import { ContinuousConversation } from "./ContinuousConversation";
import { ConversationLifecycle, type ConversationCoordinator } from "./ConversationLifecycle";
import { ConversationSessionManager } from "./ConversationSessionManager";
import { ConversationTimeout } from "./ConversationTimeout";
import { VoiceActivityFactory } from "../../vad/VoiceActivityFactory";

export function useContinuousConversation(coordinator: ConversationCoordinator) {
  const coordinatorRef = useRef(coordinator);
  coordinatorRef.current = coordinator;
  const [engine] = useState(() => new ContinuousConversation(
    new ConversationSessionManager(),
    new ConversationTimeout(),
    new ConversationLifecycle({
      claimMicrophone: () => coordinatorRef.current.claimMicrophone(),
      releaseMicrophone: () => coordinatorRef.current.releaseMicrophone(),
      startRecording: () => coordinatorRef.current.startRecording(),
      getRecordingStream: () => coordinatorRef.current.getRecordingStream(),
      transcribe: () => coordinatorRef.current.transcribe(),
      think: (text, provider) => coordinatorRef.current.think(text, provider),
      speak: (text) => coordinatorRef.current.speak(text),
      cancelRecording: () => coordinatorRef.current.cancelRecording(),
      stopSpeech: () => coordinatorRef.current.stopSpeech(),
      cancelAll: () => coordinatorRef.current.cancelAll(),
      getChatProvider: () => coordinatorRef.current.getChatProvider(),
    }),
    VoiceActivityFactory.create(),
  ));
  const [session, setSession] = useState(() => engine.getSession());
  const [remainingMs, setRemainingMs] = useState(() => engine.remainingMs());

  useEffect(() => engine.subscribe((event) => setSession(event.session)), [engine]);
  useEffect(() => {
    if (session.state === "asleep") {
      setRemainingMs(0);
      return;
    }
    const update = () => setRemainingMs(engine.remainingMs());
    update();
    const timer = setInterval(update, 250);
    return () => clearInterval(timer);
  }, [engine, session.state]);
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden" && session.state !== "asleep") void engine.end();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [engine, session.state]);
  useEffect(() => () => engine.dispose(), [engine]);

  return {
    session,
    remainingMs,
    isActive: session.state !== "asleep",
    startFromWake: useCallback(() => engine.startFromWake(), [engine]),
    start: useCallback(() => engine.startSession(), [engine]),
    finishTurn: useCallback(() => engine.finishUserTurn(), [engine]),
    end: useCallback(() => engine.end(), [engine]),
    mute: useCallback((value: boolean) => engine.mute(value), [engine]),
    setAutomaticListening: useCallback((value: boolean) => engine.setAutomaticListening(value), [engine]),
    stopSpeech: useCallback(() => engine.stopSpeech(), [engine]),
    extend: useCallback(() => engine.extend(), [engine]),
  };
}
