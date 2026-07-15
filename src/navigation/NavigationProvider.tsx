import type { ReactNode } from "react";
import { useAppState } from "../state/useAppState";
import { NavigationContext } from "./NavigationContext";

interface NavigationProviderProps {
  children: ReactNode;
}

export function NavigationProvider({ children }: NavigationProviderProps) {
  const { workspace: currentWorkspace, setWorkspace } = useAppState();

  return (
    <NavigationContext value={{ currentWorkspace, setWorkspace }}>
      {children}
    </NavigationContext>
  );
}
