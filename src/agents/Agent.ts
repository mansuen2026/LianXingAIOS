import type { AgentResult } from "./AgentResult";
import type { AgentSnapshot, AgentTask, AgentTaskType } from "./AgentTypes";

export interface Agent {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly supportedTasks: readonly AgentTaskType[];
  readonly priority: number;
  health(): Promise<boolean>;
  snapshot(): AgentSnapshot;
  execute(task: AgentTask): Promise<AgentResult>;
  cancel(): void;
}
