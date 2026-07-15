export type ProjectStatus =
  | "draft"
  | "planning"
  | "active"
  | "blocked"
  | "paused"
  | "completed"
  | "archived";

const TRANSITIONS: Record<ProjectStatus, readonly ProjectStatus[]> = {
  draft: ["planning", "active", "archived"],
  planning: ["active", "paused", "archived"],
  active: ["blocked", "paused", "completed", "archived"],
  blocked: ["active", "paused", "archived"],
  paused: ["planning", "active", "archived"],
  completed: ["active", "archived"],
  archived: [],
};

export function canTransitionProject(from: ProjectStatus, to: ProjectStatus): boolean {
  return from === to || TRANSITIONS[from].includes(to);
}
