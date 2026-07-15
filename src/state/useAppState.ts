import { useContext } from "react";
import { AppStateContext } from "./AppStateContext";
import type { AppStateContextValue } from "./types";

export function useAppState(): AppStateContextValue {
  const context = useContext(AppStateContext);

  if (!context) {
    throw new Error("useAppState must be used within an AppStateProvider");
  }

  return context;
}
