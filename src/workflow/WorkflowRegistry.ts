import type { WorkflowDefinition } from "./WorkflowTypes";

export class WorkflowRegistry {
  private readonly workflows = new Map<string, WorkflowDefinition>();
  register(workflow: WorkflowDefinition): void {
    if (this.workflows.has(workflow.id)) throw new Error(`Workflow already registered: ${workflow.id}`);
    this.workflows.set(workflow.id, workflow);
  }
  remove(id: string): boolean { return this.workflows.delete(id); }
  lookup(id: string): WorkflowDefinition | null { return this.workflows.get(id) ?? null; }
  list(): readonly WorkflowDefinition[] { return Array.from(this.workflows.values()).sort((a, b) => a.name.localeCompare(b.name)); }
}
