import type { Workspace } from "../state/types";

export type { Workspace } from "../state/types";

export interface NavigationContextValue {
  currentWorkspace: Workspace;
  setWorkspace: (workspace: Workspace) => void;
}

export interface NavigationItem {
  workspace: Workspace;
  label: string;
  available: boolean;
}
