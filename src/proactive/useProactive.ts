import { useCallback, useEffect, useState } from "react";
import { ProactiveFactory } from "./ProactiveFactory";
import type { ProactiveContext, SuggestionSnapshot } from "./SuggestionTypes";

export function useProactive(context: ProactiveContext, isUserBusy: boolean) {
  const [engine] = useState(() => ProactiveFactory.create());
  const [suggestions, setSuggestions] = useState<SuggestionSnapshot[]>([]);
  const conversationId = context.conversation?.id;
  const conversationUnfinished = context.conversation?.unfinished;

  useEffect(() => {
    const nextSuggestions = engine.evaluate(context);
    nextSuggestions.forEach(({ id }) => engine.markShown(id));
    setSuggestions(nextSuggestions.map((suggestion) => ({ ...suggestion, state: "shown" })));
  }, [engine, conversationId, conversationUnfinished]);

  const accept = useCallback((id: string) => {
    engine.accept(id);
    setSuggestions((current) => current.filter((suggestion) => suggestion.id !== id));
  }, [engine]);
  const dismiss = useCallback((id: string) => {
    engine.dismiss(id);
    setSuggestions((current) => current.filter((suggestion) => suggestion.id !== id));
  }, [engine]);

  return {
    suggestions: isUserBusy ? [] : suggestions,
    accept,
    dismiss,
  };
}
