import { useState, type ReactNode } from "react";
import { initialAppState } from "./AppState";
import { AppStateContext } from "./AppStateContext";
import type { ProviderName } from "../providers/types";
import type { AppState, Theme, Workspace } from "./types";

interface AppStateProviderProps {
  children: ReactNode;
}

export function AppStateProvider({ children }: AppStateProviderProps) {
  const [state, setState] = useState<AppState>(initialAppState);

  const setTheme = (theme: Theme) => {
    setState((current) => ({ ...current, theme }));
  };

  const setWorkspace = (workspace: Workspace) => {
    setState((current) => ({ ...current, workspace }));
  };

  const setProvider = (currentProvider: ProviderName) => {
    setState((current) => ({ ...current, currentProvider }));
  };

  const setLoading = (isLoading: boolean) => {
    setState((current) => ({ ...current, isLoading }));
  };

  return (
    <AppStateContext
      value={{
        ...state,
        setTheme,
        setWorkspace,
        setProvider,
        setLoading,
      }}
    >
      {children}
    </AppStateContext>
  );
}
