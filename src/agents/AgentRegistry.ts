import type { Agent } from "./Agent";
import type { AgentTaskType } from "./AgentTypes";

export class AgentRegistry {
  private readonly agents = new Map<string, Agent>();
  register(agent: Agent): void {
    if (this.agents.has(agent.id)) throw new Error(`Agent already registered: ${agent.id}`);
    this.agents.set(agent.id, agent);
  }
  remove(id: string): boolean { return this.agents.delete(id); }
  lookup(id: string): Agent | null { return this.agents.get(id) ?? null; }
  list(): readonly Agent[] { return Array.from(this.agents.values()).sort((left, right) => left.priority - right.priority || left.name.localeCompare(right.name)); }
  eligible(task: AgentTaskType): readonly Agent[] {
    return this.list().filter((agent) => agent.snapshot().health && agent.supportedTasks.includes(task));
  }
}
