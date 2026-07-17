export type AgentState =
  | "idle" | "ready" | "busy" | "waiting" | "completed"
  | "failed" | "cancelled" | "offline";

export type AgentTaskType =
  | "project.scan" | "project.health" | "task.summary"
  | "memory.lookup" | "conversation.summary";

export interface AgentTask {
  id: string;
  type: AgentTaskType;
  title: string;
  inputs: Record<string, unknown>;
  sessionId: string;
  projectId?: string;
}

export interface AgentSnapshot {
  id: string;
  name: string;
  description: string;
  supportedTasks: readonly AgentTaskType[];
  priority: number;
  health: boolean;
  status: AgentState;
  assignedTask: string | null;
  executionTimeMs: number | null;
}

export type AgentEventType =
  | "AgentRegistered" | "AgentStarted" | "AgentCompleted" | "AgentFailed"
  | "AgentCancelled" | "TaskDelegated" | "TaskCompleted" | "TaskFailed";

export interface AgentEvent {
  type: AgentEventType;
  timestamp: string;
  agentId?: string;
  taskId?: string;
  message?: string;
}

export type AgentEventListener = (event: AgentEvent) => void;

export interface AgentDelegationRequest {
  id?: string;
  taskTypes: readonly AgentTaskType[];
  title: string;
  inputs?: Record<string, unknown>;
  sessionId?: string;
  projectId?: string;
}
