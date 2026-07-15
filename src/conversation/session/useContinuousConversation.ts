import { useCallback, useEffect, useRef, useState } from "react";
import { ContinuousConversation } from "./ContinuousConversation";
import { ConversationLifecycle, type ConversationCoordinator } from "./ConversationLifecycle";
import { ConversationPolicy } from "./ConversationPolicy";
import { ConversationSessionManager } from "./ConversationSessionManager";
import { ConversationTimeout } from "./ConversationTimeout";

export function useContinuousConversation(coordinator: ConversationCoordinator) {
  const [engine] = useState(() => new ContinuousConversation(
    new ConversationSessionManager(), new ConversationTimeout(), new ConversationPolicy(),
    new ConversationLifecycle(coordinator),
  ));
  const [session, setSession] = useState(() => engine.getSession());
  const [elapsedMs, setElapsedMs] = useState(0);
  const lifecycleGeneration = useRef(0);

  useEffect(() => {
    const generation = ++lifecycleGeneration.current;
    const unsubscribe = engine.subscribe((event) => setSession(event.session));
    return () => {
      unsubscribe();
      queueMicrotask(() => { if (lifecycleGeneration.current === generation) engine.dispose(); });
    };
  }, [engine]);

  useEffect(() => {
    if (!session.startedAt || session.endedAt) { setElapsedMs(0); return; }
    const update = () => setElapsedMs(Date.now() - new Date(session.startedAt!).getTime());
    update();
    const timer = setInterval(update, 1_000);
    return () => clearInterval(timer);
  }, [session.startedAt, session.endedAt]);

  const startFromWake = useCallback(() => engine.startFromWake(), [engine]);
  const start = useCallback(() => engine.startSession(), [engine]);
  const finishTurn = useCallback(() => engine.finishUserTurn(), [engine]);
  const end = useCallback(() => engine.end(), [engine]);
  const restart = useCallback(() => engine.restart(), [engine]);

  return {
    session,
    elapsedMs,
    isActive: !["idle", "ended", "error"].includes(session.state),
    isWaitingForUser: session.state === "waiting_for_user",
    startFromWake,
    start,
    finishTurn,
    end,
    restart,
  };
}
