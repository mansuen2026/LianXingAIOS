import { useCallback, useEffect, useRef, useState } from "react";
import { CodexExecutionService } from "./CodexExecutionService";
import type { CodexExecutionError, CodexExecutionRequest, CodexExecutionResult, CodexExecutionState, CodexHealth, CodexTaskInput } from "./CodexExecutionTypes";
import { ApprovalFactory } from "../approval/ApprovalFactory";

const service = CodexExecutionService.shared();
const approvals = ApprovalFactory.create();

export function useCodexExecution() {
  const mounted = useRef(true);
  const [health, setHealth] = useState<CodexHealth | null>(null);
  const [status, setStatus] = useState<CodexExecutionState | "idle">("idle");
  const [currentTask, setCurrentTask] = useState<CodexExecutionRequest | null>(null);
  const [output, setOutput] = useState<CodexExecutionResult | null>(null);
  const [error, setError] = useState<CodexExecutionError | null>(null);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => approvals.subscribe((records) => {
    if (!currentTask) return;
    const approval = records.find(({ id }) => id === currentTask.approvalId);
    if (!approval) return;
    if (approval.status === "approved") { service.setApprovalStatus("approved"); safe(() => setStatus("approved")); }
    if (["rejected", "cancelled", "superseded", "expired"].includes(approval.status)) { service.setApprovalStatus("cancelled"); safe(() => setStatus("cancelled")); }
  }), [currentTask]);
  const safe = (action: () => void) => { if (mounted.current) action(); };
  const fail = (value: unknown) => safe(() => setError(value as CodexExecutionError));
  const checkHealth = useCallback(async () => { try { const value = await service.health(); safe(() => { setHealth(value); setError(null); }); } catch (value) { fail(value); } }, []);
  const prepareRequest = useCallback(async (input: CodexTaskInput) => { try { const request = await service.prepareRequest(input); safe(() => { setCurrentTask(request); setStatus("pending_approval"); setOutput(null); setError(null); }); return request; } catch (value) { fail(value); throw value; } }, []);
  const execute = useCallback(async () => { if (!currentTask) return; safe(() => setStatus("starting")); try { const pending = service.executeApprovedTask(currentTask); safe(() => setStatus("running")); const result = await pending; safe(() => { setStatus(result.status); setOutput(result); setError(null); }); } catch (value) { fail(value); safe(() => setStatus("failed")); } finally { await approvals.refresh().catch(() => undefined); } }, [currentTask]);
  const cancel = useCallback(async () => { safe(() => setStatus("cancelling")); try { await service.cancel(); const value = await service.getStatus(); safe(() => setStatus(value.status)); } catch (value) { fail(value); } }, []);
  const clearResult = useCallback(() => { service.clearResult(); safe(() => { setCurrentTask(null); setStatus("idle"); setOutput(null); setError(null); }); }, []);
  return { health, status, currentTask, output, error, isRunning: ["starting","running","cancelling"].includes(status), checkHealth, prepareRequest, execute, cancel, clearResult };
}
