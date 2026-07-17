import type { ToolArguments } from "../tools/ToolTypes";
import type { WorkflowCheckpoint, WorkflowContextSnapshot, WorkflowRunOptions } from "./WorkflowTypes";

export class WorkflowContext {
  private outputs: ToolArguments;
  private readonly checkpoints: WorkflowCheckpoint[] = [];
  private updatedAtValue: string;
  private startedAtValue: string | null = null;
  private completedAtValue: string | null = null;

  constructor(
    readonly workflowId: string,
    readonly sessionId: string,
    readonly projectId: string | null,
    readonly memoryReferences: readonly string[],
    inputs: ToolArguments = {},
  ) {
    this.outputs = { ...inputs };
    this.updatedAtValue = new Date().toISOString();
  }

  static create(workflowId: string, options: WorkflowRunOptions = {}): WorkflowContext {
    return new WorkflowContext(
      workflowId,
      options.sessionId ?? crypto.randomUUID(),
      options.projectId ?? null,
      [...(options.memoryReferences ?? [])],
      options.inputs,
    );
  }

  start(): void { this.startedAtValue = new Date().toISOString(); this.touch(); }
  complete(): void { this.completedAtValue = new Date().toISOString(); this.touch(); }

  resolveInputs(inputs: ToolArguments): ToolArguments {
    return Object.fromEntries(Object.entries(inputs).map(([key, value]) => [key, this.resolve(value)]));
  }

  setOutput(key: string, value: unknown): void { this.outputs[key] = value; this.touch(); }
  getOutput(key: string): unknown { return this.outputs[key]; }

  checkpoint(stepId: string, outputs: ToolArguments): void {
    this.checkpoints.push({ stepId, createdAt: new Date().toISOString(), outputs: { ...outputs } });
    this.touch();
  }

  snapshot(): WorkflowContextSnapshot {
    return {
      workflowId: this.workflowId, sessionId: this.sessionId, userId: null,
      projectId: this.projectId, memoryReferences: [...this.memoryReferences],
      toolOutputs: { ...this.outputs }, createdAt: this.startedAtValue ?? this.updatedAtValue,
      updatedAt: this.updatedAtValue, startedAt: this.startedAtValue,
      completedAt: this.completedAtValue,
      checkpoints: this.checkpoints.map((checkpoint) => ({ ...checkpoint, outputs: { ...checkpoint.outputs } })),
    };
  }

  private resolve(value: unknown): unknown {
    if (typeof value === "string" && value.startsWith("$context.")) {
      return this.outputs[value.slice("$context.".length)];
    }
    return value;
  }

  private touch(): void { this.updatedAtValue = new Date().toISOString(); }
}
