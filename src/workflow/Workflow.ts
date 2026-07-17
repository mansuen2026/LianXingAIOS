import { WorkflowContext } from "./WorkflowContext";
import { WorkflowStep } from "./WorkflowStep";
import { canTransitionWorkflow } from "./WorkflowState";
import type { WorkflowDefinition, WorkflowSnapshot, WorkflowState } from "./WorkflowTypes";

export class Workflow {
  private stateValue: WorkflowState = "draft";
  private currentStepIndexValue = -1;
  private errorValue: string | null = null;
  readonly steps: readonly WorkflowStep[];

  constructor(readonly definition: WorkflowDefinition, readonly context: WorkflowContext) {
    this.steps = definition.steps.map((step) => new WorkflowStep(step));
    this.transition("ready");
  }

  get state(): WorkflowState { return this.stateValue; }
  get currentStepIndex(): number { return this.currentStepIndexValue; }
  setCurrentStep(index: number): void { this.currentStepIndexValue = index; }
  setError(message: string): void { this.errorValue = message; }

  transition(state: WorkflowState): void {
    if (state === this.stateValue) return;
    if (!canTransitionWorkflow(this.stateValue, state)) {
      throw new Error(`Workflow cannot transition from ${this.stateValue} to ${state}.`);
    }
    this.stateValue = state;
  }

  snapshot(): WorkflowSnapshot {
    const steps = this.steps.map((step) => step.snapshot());
    const completedSteps = steps.filter(({ status }) => status === "completed" || status === "skipped").length;
    return {
      id: this.definition.id, name: this.definition.name, state: this.stateValue, steps,
      currentStepIndex: this.currentStepIndexValue,
      currentStep: steps[this.currentStepIndexValue] ?? null,
      completedSteps, progress: steps.length === 0 ? 100 : Math.round((completedSteps / steps.length) * 100),
      error: this.errorValue, context: this.context.snapshot(),
    };
  }
}
