import { Workflow } from "./Workflow";
import { WorkflowContext } from "./WorkflowContext";
import { WorkflowCancelledError, WorkflowExecutor } from "./WorkflowExecutor";
import type { WorkflowRegistry } from "./WorkflowRegistry";
import type { WorkflowEvent, WorkflowEventListener, WorkflowEventType, WorkflowRunOptions, WorkflowSnapshot } from "./WorkflowTypes";

export class WorkflowEngine {
  private workflow: Workflow | null = null;
  private readonly listeners = new Set<WorkflowEventListener>();
  private cancellationRequested = false;
  private resumeWaiter: (() => void) | null = null;

  constructor(private readonly registry: WorkflowRegistry, private readonly executor: WorkflowExecutor) {}
  listWorkflows() { return this.registry.list(); }
  getSnapshot(): WorkflowSnapshot | null { return this.workflow?.snapshot() ?? null; }
  subscribe(listener: WorkflowEventListener): () => void { this.listeners.add(listener); return () => this.listeners.delete(listener); }

  async run(id: string, options: WorkflowRunOptions = {}): Promise<WorkflowSnapshot> {
    if (this.workflow && ["running", "waiting", "paused", "retrying"].includes(this.workflow.state)) {
      throw new Error("A workflow is already running.");
    }
    const definition = this.registry.lookup(id);
    if (!definition) throw new Error(`Workflow is not registered: ${id}`);
    this.cancellationRequested = false;
    this.workflow = new Workflow(definition, WorkflowContext.create(id, options));
    this.workflow.context.start();
    this.workflow.transition("running");
    this.emit("WorkflowStarted");

    try {
      for (let index = 0; index < this.workflow.steps.length; index += 1) {
        await this.waitWhilePaused();
        this.assertActive();
        const step = this.workflow.steps[index];
        this.workflow.setCurrentStep(index);
        if (!this.conditionMatches(step.definition.condition)) {
          step.setStatus("skipped");
          this.workflow.context.checkpoint(step.definition.id, {});
          this.emit("StepCompleted", step.definition.id, "Conditional step skipped.");
          continue;
        }
        step.setStatus("running");
        if (this.workflow.state === "retrying") this.workflow.transition("running");
        this.emit("StepStarted", step.definition.id);
        const result = await this.executor.executeStep(
          this.workflow, step, () => this.cancellationRequested,
          (_, message) => { this.workflow?.transition("retrying"); this.emit("StepFailed", step.definition.id, message); },
        );
        if (this.workflow.state === "retrying") this.workflow.transition("running");
        if (result.status !== "success") {
          step.setStatus(result.status === "cancelled" ? "cancelled" : "failed");
          this.emit("StepFailed", step.definition.id, result.message);
          throw new Error(result.message);
        }
        step.setStatus("completed");
        const outputs = this.captureOutputs(step.definition.outputs, result.data);
        Object.entries(outputs).forEach(([key, value]) => this.workflow?.context.setOutput(key, value));
        this.workflow.context.checkpoint(step.definition.id, outputs);
        this.emit("StepCompleted", step.definition.id);
      }
      this.workflow.context.complete();
      this.workflow.transition("completed");
      this.emit("WorkflowCompleted");
    } catch (error) {
      if (error instanceof WorkflowCancelledError || this.cancellationRequested) {
        this.finishCancellation();
      } else {
        const message = error instanceof Error ? error.message : "Workflow failed.";
        this.workflow.setError(message);
        if (this.workflow.state === "retrying") this.workflow.transition("failed");
        else if (this.workflow.state !== "failed") this.workflow.transition("failed");
        this.emit("WorkflowFailed", undefined, message);
      }
    }
    return this.workflow.snapshot();
  }

  pause(): void {
    if (!this.workflow || !["running", "retrying", "waiting"].includes(this.workflow.state)) return;
    this.workflow.transition("paused"); this.emit("WorkflowPaused");
  }
  resume(): void {
    if (!this.workflow || this.workflow.state !== "paused") return;
    this.workflow.transition("running"); this.emit("WorkflowResumed");
    this.resumeWaiter?.(); this.resumeWaiter = null;
  }
  cancel(): void {
    if (!this.workflow || !["ready", "running", "waiting", "paused", "retrying"].includes(this.workflow.state)) return;
    this.cancellationRequested = true;
    this.resumeWaiter?.(); this.resumeWaiter = null;
    this.finishCancellation();
  }

  private finishCancellation(): void {
    if (!this.workflow || this.workflow.state === "cancelled") return;
    this.workflow.steps.forEach((step) => { if (step.status === "running") step.setStatus("cancelled"); });
    this.workflow.transition("cancelled"); this.emit("WorkflowCancelled");
  }
  private async waitWhilePaused(): Promise<void> {
    if (this.workflow?.state !== "paused") return;
    await new Promise<void>((resolve) => { this.resumeWaiter = resolve; });
  }
  private assertActive(): void { if (this.cancellationRequested) throw new WorkflowCancelledError("Workflow was cancelled."); }
  private conditionMatches(condition: { outputKey: string; equals: unknown } | undefined): boolean {
    return !condition || this.workflow?.context.getOutput(condition.outputKey) === condition.equals;
  }
  private captureOutputs(keys: readonly string[], data: unknown): Record<string, unknown> {
    if (keys.length === 0) return {};
    if (keys.length === 1) return { [keys[0]]: data };
    const record = data && typeof data === "object" ? data as Record<string, unknown> : {};
    return Object.fromEntries(keys.map((key) => [key, record[key]]));
  }
  private emit(type: WorkflowEventType, stepId?: string, message?: string): void {
    if (!this.workflow) return;
    const event: WorkflowEvent = { type, workflow: this.workflow.snapshot(), timestamp: new Date().toISOString(), stepId, message };
    this.listeners.forEach((listener) => listener(event));
  }
}
