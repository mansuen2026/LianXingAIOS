import type { Agent } from "./Agent";
import type { AgentResult } from "./AgentResult";
import type { AgentPolicy } from "./AgentPolicy";
import type { AgentTask } from "./AgentTypes";

export interface AgentAssignment { agent: Agent; task: AgentTask; }

export class AgentCoordinator {
  private cancelled = false;
  private readonly activeAgents = new Set<Agent>();
  constructor(private readonly policy: AgentPolicy) {}

  async execute(assignments: readonly AgentAssignment[]): Promise<readonly AgentResult[]> {
    this.cancelled = false;
    const results: AgentResult[] = [];
    let next = 0;
    const workerCount = Math.min(this.policy.config.maximumConcurrentAgents, assignments.length);
    const workers = Array.from({ length: workerCount }, async () => {
      while (true) {
        const assignment = assignments[next++];
        if (!assignment) return;
        if (this.cancelled) {
          results.push(this.cancelledResult(assignment.agent, assignment.task));
          continue;
        }
        results.push(await this.executeWithPolicy(assignment));
      }
    });
    await Promise.all(workers);
    return results;
  }

  cancel(): void { this.cancelled = true; this.activeAgents.forEach((agent) => agent.cancel()); }

  private async executeWithPolicy({ agent, task }: AgentAssignment): Promise<AgentResult> {
    let result: AgentResult | null = null;
    for (let attempt = 0; attempt <= this.policy.config.retryAttempts; attempt += 1) {
      if (this.cancelled) return this.cancelledResult(agent, task);
      if (attempt > 0) await this.delay(this.policy.config.retryDelayMs);
      this.activeAgents.add(agent);
      result = await this.withTimeout(agent, task);
      this.activeAgents.delete(agent);
      if (result.status === "success" || result.status === "cancelled" || result.status === "timeout") return result;
    }
    return result ?? this.cancelledResult(agent, task);
  }

  private async withTimeout(agent: Agent, task: AgentTask): Promise<AgentResult> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        agent.execute(task),
        new Promise<AgentResult>((resolve) => {
          timer = setTimeout(() => {
            agent.cancel();
            resolve({ agentId: agent.id, taskId: task.id, taskType: task.type, status: "timeout", data: null,
              message: "Agent task timed out.", durationMs: this.policy.config.agentTimeoutMs });
          }, this.policy.config.agentTimeoutMs);
        }),
      ]);
    } finally { if (timer) clearTimeout(timer); }
  }
  private delay(milliseconds: number): Promise<void> { return new Promise((resolve) => setTimeout(resolve, milliseconds)); }
  private cancelledResult(agent: Agent, task: AgentTask): AgentResult {
    return { agentId: agent.id, taskId: task.id, taskType: task.type, status: "cancelled", data: null, message: "Agent task was cancelled.", durationMs: 0 };
  }
}
