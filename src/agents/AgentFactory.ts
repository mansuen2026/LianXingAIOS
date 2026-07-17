import { WorkflowFactory } from "../workflow/WorkflowFactory";
import type { WorkflowEngine } from "../workflow/WorkflowEngine";
import type { Agent } from "./Agent";
import type { AgentResult } from "./AgentResult";
import { AgentRegistry } from "./AgentRegistry";
import type { AgentSnapshot, AgentState, AgentTask, AgentTaskType } from "./AgentTypes";

const WORKFLOW_BY_TASK: Record<AgentTaskType, string> = {
  "project.scan": "project-scan",
  "project.health": "project-health-review",
  "task.summary": "task-summary",
  "memory.lookup": "memory-lookup",
  "conversation.summary": "conversation-summary",
};

export class AgentFactory {
  static createRegistry(): AgentRegistry {
    const registry = new AgentRegistry();
    registry.register(new WorkflowAgent("project-ai", "Project AI", "Coordinates deterministic project inspection workflows.", ["project.scan", "project.health", "task.summary"], 10));
    registry.register(new WorkflowAgent("research-ai", "Research AI", "Coordinates deterministic local memory lookup workflows.", ["memory.lookup"], 20));
    registry.register(new WorkflowAgent("creative-ai", "Creative AI", "Coordinates deterministic conversation-summary workflows.", ["conversation.summary"], 30));
    return registry;
  }
}

class WorkflowAgent implements Agent {
  private state: AgentState = "ready";
  private assignedTask: string | null = null;
  private executionTimeMs: number | null = null;
  private workflow: WorkflowEngine | null = null;

  constructor(
    readonly id: string,
    readonly name: string,
    readonly description: string,
    readonly supportedTasks: readonly AgentTaskType[],
    readonly priority: number,
  ) {}

  async health(): Promise<boolean> { return this.state !== "offline"; }
  snapshot(): AgentSnapshot {
    return { id: this.id, name: this.name, description: this.description, supportedTasks: [...this.supportedTasks], priority: this.priority,
      health: this.state !== "offline", status: this.state, assignedTask: this.assignedTask, executionTimeMs: this.executionTimeMs };
  }

  async execute(task: AgentTask): Promise<AgentResult> {
    if (!this.supportedTasks.includes(task.type)) return this.result(task, "failure", null, "Agent does not support this task.", 0);
    if (this.state === "busy") return this.result(task, "failure", null, "Agent is already busy.", 0);
    const startedAt = performance.now();
    this.state = "busy"; this.assignedTask = task.title; this.executionTimeMs = null;
    this.workflow = WorkflowFactory.create();
    try {
      const snapshot = await this.workflow.run(WORKFLOW_BY_TASK[task.type], {
        sessionId: task.sessionId, projectId: task.projectId, inputs: task.inputs,
      });
      const duration = performance.now() - startedAt;
      this.executionTimeMs = duration;
      if (snapshot.state === "cancelled") { this.state = "cancelled"; return this.result(task, "cancelled", null, "Agent task was cancelled.", duration); }
      if (snapshot.state !== "completed") { this.state = "failed"; return this.result(task, "failure", null, snapshot.error ?? "Agent workflow failed.", duration); }
      this.state = "completed";
      return this.result(task, "success", snapshot.context.toolOutputs, "Agent task completed.", duration);
    } catch (error) {
      const duration = performance.now() - startedAt; this.executionTimeMs = duration; this.state = "failed";
      return this.result(task, "failure", null, error instanceof Error ? error.message : "Agent task failed.", duration);
    } finally {
      this.workflow = null; this.assignedTask = null;
    }
  }

  cancel(): void { this.workflow?.cancel(); if (this.state === "busy" || this.state === "waiting") this.state = "cancelled"; }
  private result(task: AgentTask, status: AgentResult["status"], data: unknown, message: string, durationMs: number): AgentResult {
    return { agentId: this.id, taskId: task.id, taskType: task.type, status, data, message, durationMs };
  }
}
