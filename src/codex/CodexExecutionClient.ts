import { invoke } from "@tauri-apps/api/core";
import type { CodexCancelResponse, CodexExecutionRequest, CodexExecutionResult, CodexExecutionStatus, CodexHealth } from "./CodexExecutionTypes";

export class CodexExecutionClient {
  health(): Promise<CodexHealth> { return invoke("codex_health"); }
  execute(request: CodexExecutionRequest): Promise<CodexExecutionResult> { return invoke("codex_execute", { request }); }
  cancel(requestId: string): Promise<CodexCancelResponse> { return invoke("codex_cancel", { input: { requestId } }); }
  status(requestId: string): Promise<CodexExecutionStatus> { return invoke("codex_execution_status", { input: { requestId } }); }
}
