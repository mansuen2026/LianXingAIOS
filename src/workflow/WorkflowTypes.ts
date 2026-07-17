import type { ToolArguments } from "../tools/ToolTypes";

export type WorkflowState =
  | "draft" | "ready" | "running" | "waiting" | "paused"
  | "retrying" | "completed" | "cancelled" | "failed";

export type WorkflowStepStatus =
  | "pending" | "running" | "completed" | "skipped" | "cancelled" | "failed";

export interface WorkflowRetryPolicy {
  attempts: number;
  delayMs: number;
}

export interface WorkflowCondition {
  outputKey: string;
  equals: unknown;
}

export interface WorkflowStepDefinition {
  id: string;
  title: string;
  type: "tool";
  tool: string;
  inputs: ToolArguments;
  outputs: readonly string[];
  timeout: number;
  retry: WorkflowRetryPolicy;
  status: WorkflowStepStatus;
  condition?: WorkflowCondition;
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  description: string;
  steps: readonly WorkflowStepDefinition[];
}

export interface WorkflowCheckpoint {
  stepId: string;
  createdAt: string;
  outputs: ToolArguments;
}

export interface WorkflowContextSnapshot {
  workflowId: string;
  sessionId: string;
  userId: string | null;
  projectId: string | null;
  memoryReferences: readonly string[];
  toolOutputs: Readonly<ToolArguments>;
  createdAt: string;
  updatedAt: string;
  startedAt: string | null;
  completedAt: string | null;
  checkpoints: readonly WorkflowCheckpoint[];
}

export interface WorkflowSnapshot {
  id: string;
  name: string;
  state: WorkflowState;
  steps: readonly WorkflowStepDefinition[];
  currentStepIndex: number;
  currentStep: WorkflowStepDefinition | null;
  completedSteps: number;
  progress: number;
  error: string | null;
  context: WorkflowContextSnapshot;
}

export type WorkflowEventType =
  | "WorkflowStarted" | "StepStarted" | "StepCompleted" | "StepFailed"
  | "WorkflowPaused" | "WorkflowResumed" | "WorkflowCancelled"
  | "WorkflowCompleted" | "WorkflowFailed";

export interface WorkflowEvent {
  type: WorkflowEventType;
  workflow: WorkflowSnapshot;
  timestamp: string;
  stepId?: string;
  message?: string;
}

export type WorkflowEventListener = (event: WorkflowEvent) => void;

export interface WorkflowRunOptions {
  sessionId?: string;
  projectId?: string;
  memoryReferences?: readonly string[];
  inputs?: ToolArguments;
}
