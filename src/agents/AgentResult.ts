import type { AgentTaskType } from "./AgentTypes";

export type AgentResultStatus = "success" | "partial_success" | "timeout" | "cancelled" | "failure";

export interface AgentResult<T = unknown> {
  agentId: string;
  taskId: string;
  taskType: AgentTaskType;
  status: Exclude<AgentResultStatus, "partial_success">;
  data: T | null;
  message: string;
  durationMs: number;
}

export interface AggregatedAgentResult {
  requestId: string;
  status: AgentResultStatus;
  results: readonly AgentResult[];
  message: string;
  startedAt: string;
  completedAt: string;
}

export function aggregateAgentResults(requestId: string, results: readonly AgentResult[], startedAt: string): AggregatedAgentResult {
  const successes = results.filter(({ status }) => status === "success").length;
  const status: AgentResultStatus = results.length === 0
    ? "failure"
    : successes === results.length
      ? "success"
    : successes > 0
      ? "partial_success"
      : results.some(({ status: value }) => value === "cancelled")
        ? "cancelled"
        : results.some(({ status: value }) => value === "timeout")
          ? "timeout"
          : "failure";
  return {
    requestId, status, results: [...results], startedAt, completedAt: new Date().toISOString(),
    message: `${successes} of ${results.length} delegated tasks completed successfully.`,
  };
}
