export const MAX_TASK_TITLE_LENGTH = 300;
export const MAX_TASK_PROMPT_LENGTH = 100_000;

export type CodexExecutionState =
  | "pending_approval" | "approved" | "starting" | "running" | "cancelling"
  | "cancelled" | "completed" | "failed" | "timed_out";

export interface CodexTaskInput { taskTitle: string; taskPrompt: string; timeoutMs?: number; }
export interface CodexExecutionRequest extends CodexTaskInput {
  requestId: string;
  projectRootId: string;
  approvalId: string;
}
export interface CodexHealth {
  available: boolean; version: string | null; configured: boolean;
  projectRootApproved: boolean; message: string;
}
export interface CodexExecutionResult {
  requestId: string; status: CodexExecutionState; exitCode: number | null;
  summary: string; stdout: string; stderrSummary: string;
  startedAt: string | null; completedAt: string | null;
  durationMs: number; truncated: boolean;
}
export interface CodexExecutionStatus {
  requestId: string; status: CodexExecutionState; startedAt: string | null;
  durationMs: number; outputBytes: number;
}
export interface CodexCancelResponse { requestId: string; cancelled: boolean; status: CodexExecutionState; }
export interface CodexExecutionError { code: string; safeMessage: string; requestId?: string; }
export interface CodexExecutionSnapshot {
  status: CodexExecutionState | "idle";
  currentTask: CodexExecutionRequest | null;
  output: CodexExecutionResult | null;
}
