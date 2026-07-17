import type { ToolRouter } from "../tools/ToolRouter";
import type { ToolResult } from "../tools/ToolResult";
import { Workflow } from "./Workflow";
import type { WorkflowStep } from "./WorkflowStep";

export class WorkflowCancelledError extends Error {}

export class WorkflowExecutor {
  constructor(private readonly tools: ToolRouter) {}

  async executeStep(
    workflow: Workflow,
    step: WorkflowStep,
    isCancelled: () => boolean,
    onRetry: (attempt: number, message: string) => void,
  ): Promise<ToolResult> {
    const retry = step.definition.retry;
    let lastResult: ToolResult | null = null;
    for (let attempt = 0; attempt <= retry.attempts; attempt += 1) {
      this.assertNotCancelled(isCancelled);
      if (attempt > 0) {
        onRetry(attempt, lastResult?.message ?? "Retrying workflow step.");
        await this.delay(retry.delayMs, isCancelled);
      }
      const request = this.tools.execute({
        toolId: step.definition.tool,
        arguments: workflow.context.resolveInputs(step.definition.inputs),
      });
      lastResult = await this.withTimeout(request, step.definition.timeout);
      this.assertNotCancelled(isCancelled);
      if (lastResult.status === "success") return lastResult;
      if (!this.isRecoverable(lastResult) || attempt === retry.attempts) return lastResult;
    }
    throw new Error("Workflow retry state was invalid.");
  }

  private isRecoverable(result: ToolResult): boolean {
    return result.status === "failure" || result.status === "timeout";
  }

  private async withTimeout(operation: Promise<ToolResult>, timeoutMs: number): Promise<ToolResult> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        operation,
        new Promise<ToolResult>((resolve) => {
          timer = setTimeout(() => resolve({ status: "timeout", message: "Workflow step timed out.", data: null, duration: timeoutMs }), timeoutMs);
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  private delay(milliseconds: number, isCancelled: () => boolean): Promise<void> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(resolve, milliseconds);
      const check = setInterval(() => {
        if (isCancelled()) {
          clearTimeout(timer); clearInterval(check); reject(new WorkflowCancelledError("Workflow was cancelled."));
        }
      }, Math.min(50, Math.max(1, milliseconds)));
      setTimeout(() => clearInterval(check), milliseconds);
    });
  }

  private assertNotCancelled(isCancelled: () => boolean): void {
    if (isCancelled()) throw new WorkflowCancelledError("Workflow was cancelled.");
  }
}
