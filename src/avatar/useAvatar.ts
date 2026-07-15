import { useCallback, useEffect, useState } from "react";
import { AvatarFactory } from "./AvatarFactory";
import type { AvatarEmotion } from "./AvatarEmotion";
import type { AvatarState } from "./AvatarState";

export function useAvatar() {
  const [avatar] = useState(() => AvatarFactory.createDefaultFemaleAvatar());
  const [snapshot, setSnapshot] = useState(() => avatar.controller.getSnapshot());

  useEffect(() => {
    const unsubscribe = avatar.controller.subscribe(setSnapshot);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotionPreference = () => {
      avatar.controller.setAnimationEnabled(!reducedMotion.matches);
    };
    syncMotionPreference();
    reducedMotion.addEventListener("change", syncMotionPreference);
    return () => {
      reducedMotion.removeEventListener("change", syncMotionPreference);
      unsubscribe();
      avatar.controller.dispose();
    };
  }, [avatar]);

  const setState = useCallback(
    (state: AvatarState) => avatar.controller.setState(state),
    [avatar],
  );
  const setEmotion = useCallback(
    (emotion: AvatarEmotion) => avatar.controller.setEmotion(emotion),
    [avatar],
  );

  return {
    ...snapshot,
    assets: avatar.assets,
    isSpeaking: snapshot.state === "speaking",
    isListening: snapshot.state === "listening",
    isThinking: snapshot.state === "thinking",
    setState,
    setEmotion,
  };
}
