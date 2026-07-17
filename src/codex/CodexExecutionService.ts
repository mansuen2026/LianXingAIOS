import { ProjectAccessClient } from "./ProjectAccessClient";
import { CodexExecutionClient } from "./CodexExecutionClient";
import { ApprovalFactory } from "../approval/ApprovalFactory";
import { MAX_TASK_PROMPT_LENGTH, MAX_TASK_TITLE_LENGTH, type CodexExecutionError, type CodexExecutionRequest, type CodexExecutionResult, type CodexExecutionSnapshot, type CodexExecutionStatus, type CodexHealth, type CodexTaskInput } from "./CodexExecutionTypes";

export class CodexExecutionService {
  private static instance: CodexExecutionService | null = null;
  private snapshot: CodexExecutionSnapshot = { status: "idle", currentTask: null, output: null };
  constructor(private readonly client = new CodexExecutionClient(), private readonly access = new ProjectAccessClient(), private readonly approvals = ApprovalFactory.create()) {}
  static shared(): CodexExecutionService { return this.instance ??= new CodexExecutionService(); }
  health(): Promise<CodexHealth> { return this.client.health().catch(normalizeCodexError); }
  async prepareRequest(input: CodexTaskInput): Promise<CodexExecutionRequest> {
    validateInput(input);
    const root = await this.access.getRoot();
    const request: CodexExecutionRequest = { ...input, requestId: crypto.randomUUID(), approvalId: crypto.randomUUID(), projectRootId: root.canonicalPath };
    const approval = await this.approvals.requestApproval({
      id: request.approvalId, category: "codex_execution", title: request.taskTitle,
      description: "Run an explicitly approved Codex development task.",
      reason: "User requested local software-development execution.", source: "codex_execution",
      projectRoot: request.projectRootId, actionType: "execute",
      actionPayload: { requestId: request.requestId, taskTitle: request.taskTitle, taskPrompt: request.taskPrompt },
      metadata: {},
    });
    request.approvalId = approval.id;
    this.snapshot = { status: "pending_approval", currentTask: request, output: null };
    return request;
  }
  async executeApprovedTask(request: CodexExecutionRequest): Promise<CodexExecutionResult> {
    this.requireCurrent(request);
    const approval = await this.approvals.verifyApproval(request.approvalId).catch(normalizeCodexError);
    if (approval.status !== "approved") throw localError("APPROVAL_REQUIRED", "Approve this exact request in Approval Center before execution.");
    this.snapshot = { ...this.snapshot, status: "starting" };
    try {
      const result = await this.client.execute(request).catch(normalizeCodexError);
      this.snapshot = { status: result.status, currentTask: request, output: result };
      return result;
    } catch (error) { this.snapshot = { ...this.snapshot, status: "failed" }; throw error; }
  }
  async cancel(): Promise<void> {
    const requestId = this.snapshot.currentTask?.requestId;
    if (requestId) { this.snapshot = { ...this.snapshot, status: "cancelling" }; await this.client.cancel(requestId).catch(normalizeCodexError); }
  }
  getStatus(): Promise<CodexExecutionStatus> {
    if (!this.snapshot.currentTask) return Promise.reject(localError("INVALID_TASK", "No Codex task is active."));
    return this.client.status(this.snapshot.currentTask.requestId).catch(normalizeCodexError);
  }
  getSnapshot(): CodexExecutionSnapshot { return { ...this.snapshot }; }
  clearResult(): void { this.snapshot = { status: "idle", currentTask: null, output: null }; }
  setApprovalStatus(status: CodexExecutionSnapshot["status"]): void { this.snapshot = { ...this.snapshot, status }; }
  private requireCurrent(request: CodexExecutionRequest): void {
    if (this.snapshot.currentTask?.requestId !== request.requestId) throw localError("APPROVAL_INVALID", "The request changed and must be reviewed again.");
  }
}

function validateInput(input: CodexTaskInput): void {
  if (!input.taskTitle.trim() || !input.taskPrompt.trim()) throw localError("INVALID_TASK", "Task title and instructions are required.");
  if (input.taskTitle.length > MAX_TASK_TITLE_LENGTH || input.taskPrompt.length > MAX_TASK_PROMPT_LENGTH) throw localError("TASK_TOO_LARGE", "The Codex task exceeds the allowed size.");
}
function localError(code: string, safeMessage: string): CodexExecutionError { return { code, safeMessage }; }
function normalizeCodexError(error: unknown): never {
  if (error && typeof error === "object" && "code" in error && "safeMessage" in error && typeof error.code === "string" && typeof error.safeMessage === "string") throw error;
  throw localError("UNKNOWN_CODEX_ERROR", "Codex execution could not complete safely.");
}
