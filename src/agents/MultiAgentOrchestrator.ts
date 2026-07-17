import { AgentContext } from "./AgentContext";
import { AgentCoordinator, type AgentAssignment } from "./AgentCoordinator";
import { createAgentMessage } from "./AgentMessage";
import { aggregateAgentResults, type AggregatedAgentResult } from "./AgentResult";
import type { AgentRegistry } from "./AgentRegistry";
import type { AgentDelegationRequest, AgentEvent, AgentEventListener, AgentSnapshot, AgentTask } from "./AgentTypes";

export class MultiAgentOrchestrator {
  private readonly listeners = new Set<AgentEventListener>();
  constructor(private readonly registry: AgentRegistry, private readonly coordinator: AgentCoordinator) {}
  listAgents(): readonly AgentSnapshot[] { return this.registry.list().map((agent) => agent.snapshot()); }
  subscribe(listener: AgentEventListener): () => void { this.listeners.add(listener); return () => this.listeners.delete(listener); }

  async delegate(request: AgentDelegationRequest): Promise<AggregatedAgentResult> {
    const requestId = request.id ?? crypto.randomUUID();
    const context = AgentContext.create(requestId, request.sessionId, request.projectId);
    const assignments: AgentAssignment[] = request.taskTypes.map((type, index) => {
      const agent = this.registry.eligible(type)[0];
      if (!agent) throw new Error(`No healthy agent supports task: ${type}`);
      const task: AgentTask = { id: `${requestId}:${index}`, type, title: request.title, inputs: { ...(request.inputs ?? {}) },
        sessionId: context.sessionId, projectId: context.projectId ?? undefined };
      createAgentMessage("delegation", "lianxing", agent.id, task);
      this.emit("TaskDelegated", agent.id, task.id);
      return { agent, task };
    });
    const startedAt = new Date().toISOString();
    assignments.forEach(({ agent, task }) => this.emit("AgentStarted", agent.id, task.id));
    const results = await this.coordinator.execute(assignments);
    results.forEach((result) => {
      createAgentMessage("result", result.agentId, "lianxing", result);
      this.emit(result.status === "success" ? "AgentCompleted" : result.status === "cancelled" ? "AgentCancelled" : "AgentFailed", result.agentId, result.taskId, result.message);
    });
    const aggregated = aggregateAgentResults(requestId, results, startedAt);
    this.emit(aggregated.status === "success" || aggregated.status === "partial_success" ? "TaskCompleted" : "TaskFailed", undefined, requestId, aggregated.message);
    return aggregated;
  }

  cancel(): void { this.coordinator.cancel(); }
  private emit(type: AgentEvent["type"], agentId?: string, taskId?: string, message?: string): void {
    const event: AgentEvent = { type, timestamp: new Date().toISOString(), agentId, taskId, message };
    this.listeners.forEach((listener) => listener(event));
  }
}
