import { useCallback, useEffect, useMemo, useState } from "react";
import { WorkflowFactory } from "./WorkflowFactory";
import type { WorkflowRunOptions, WorkflowSnapshot } from "./WorkflowTypes";

export function useWorkflow() {
  const engine = useMemo(() => WorkflowFactory.create(), []);
  const workflows = useMemo(() => engine.listWorkflows(), [engine]);
  const [snapshot, setSnapshot] = useState<WorkflowSnapshot | null>(() => engine.getSnapshot());
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => engine.subscribe((event) => setSnapshot(event.workflow)), [engine]);
  useEffect(() => {
    const startedAt = snapshot?.context.startedAt;
    if (!startedAt || ["completed", "cancelled", "failed"].includes(snapshot.state)) return;
    const update = () => setElapsedMs(Date.now() - new Date(startedAt).getTime());
    update(); const timer = setInterval(update, 1_000); return () => clearInterval(timer);
  }, [snapshot?.context.startedAt, snapshot?.state]);

  const run = useCallback(async (id: string, options?: WorkflowRunOptions) => {
    const result = await engine.run(id, options); setSnapshot(result); return result;
  }, [engine]);
  return {
    workflows, snapshot, elapsedMs,
    isRunning: Boolean(snapshot && ["running", "waiting", "paused", "retrying"].includes(snapshot.state)),
    run, pause: () => engine.pause(), resume: () => engine.resume(), cancel: () => engine.cancel(),
  };
}
