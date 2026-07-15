import { createContext, useContext } from "react";
import type { NavigationContextValue } from "./NavigationTypes";

export const NavigationContext = createContext<NavigationContextValue | null>(
  null,
);

export function useNavigation(): NavigationContextValue {
  const context = useContext(NavigationContext);

  if (!context) {
    throw new Error("useNavigation must be used within a NavigationProvider");
  }

  return context;
}
