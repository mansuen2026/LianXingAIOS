import type { WorkflowStepDefinition, WorkflowStepStatus } from "./WorkflowTypes";

export class WorkflowStep {
  private statusValue: WorkflowStepStatus;
  constructor(readonly definition: WorkflowStepDefinition) { this.statusValue = definition.status; }
  get status(): WorkflowStepStatus { return this.statusValue; }
  setStatus(status: WorkflowStepStatus): void { this.statusValue = status; }
  snapshot(): WorkflowStepDefinition { return { ...this.definition, inputs: { ...this.definition.inputs }, status: this.statusValue }; }
}
