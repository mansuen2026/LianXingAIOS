import type { WorkflowState } from "./WorkflowTypes";

const TRANSITIONS: Record<WorkflowState, readonly WorkflowState[]> = {
  draft: ["ready"],
  ready: ["running", "cancelled"],
  running: ["waiting", "paused", "retrying", "completed", "cancelled", "failed"],
  waiting: ["running", "paused", "cancelled", "failed"],
  paused: ["running", "cancelled"],
  retrying: ["running", "paused", "cancelled", "failed"],
  completed: [],
  cancelled: [],
  failed: [],
};

export function canTransitionWorkflow(from: WorkflowState, to: WorkflowState): boolean {
  return TRANSITIONS[from].includes(to);
}
