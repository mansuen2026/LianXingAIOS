import type { ProviderName } from "../providers/types";

export type Theme = "light" | "dark" | "system";

export type Workspace =
  | "dashboard"
  | "chat"
  | "projects"
  | "tasks"
  | "memory"
  | "settings"
  | "about";

export interface AppState {
  theme: Theme;
  currentProvider: ProviderName;
  workspace: Workspace;
  isLoading: boolean;
  version: string;
  applicationName: string;
}

export interface AppStateContextValue extends AppState {
  setTheme: (theme: Theme) => void;
  setWorkspace: (workspace: Workspace) => void;
  setProvider: (provider: ProviderName) => void;
  setLoading: (isLoading: boolean) => void;
}
