import { useCallback, useEffect, useRef, useState } from "react";
import { isProjectError } from "./ProjectAccessClient";
import { ProjectIntelligenceFactory } from "./ProjectIntelligenceFactory";
import type { ProjectIntelligenceSnapshot } from "./ProjectIntelligenceTypes";
import type { ApprovedProjectRoot } from "./ProjectIntelligenceTypes";

export function useProjectIntelligence() {
  const [service] = useState(() => ProjectIntelligenceFactory.create());
  const [snapshot, setSnapshot] = useState<ProjectIntelligenceSnapshot | null>(null);
  const [root, setApprovedRoot] = useState<ApprovedProjectRoot | null>(null);
  const [isLoading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    void service.getProjectRoot().then((approvedRoot) => {
      if (mounted.current) setApprovedRoot(approvedRoot);
    }).catch(() => undefined);
    return () => { mounted.current = false; };
  }, [service]);

  const run = useCallback(async (operation: () => Promise<ProjectIntelligenceSnapshot | null>) => {
    setLoading(true); setError(null);
    try {
      const result = await operation();
      if (mounted.current) {
        setSnapshot(result);
        setApprovedRoot(result?.root ?? null);
      }
    }
    catch (cause) { if (mounted.current) setError(isProjectError(cause) ? cause.safeMessage : "Project intelligence failed."); }
    finally { if (mounted.current) setLoading(false); }
  }, []);
  const refresh = useCallback(() => run(() => service.getProjectSnapshot()), [run, service]);
  const setRoot = useCallback(async (path: string) => {
    setLoading(true); setError(null);
    try {
      const approvedRoot = await service.setProjectRoot(path);
      if (mounted.current) setApprovedRoot(approvedRoot);
      try {
        const result = await service.getProjectSnapshot();
        if (mounted.current) setSnapshot(result);
      } catch (cause) {
        if (mounted.current) setError(isProjectError(cause) ? cause.safeMessage : "Project metadata could not be refreshed.");
      }
    } catch (cause) {
      if (mounted.current) setError(isProjectError(cause) ? cause.safeMessage : "The project root could not be approved.");
    } finally { if (mounted.current) setLoading(false); }
  }, [service]);
  const clearRoot = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      await service.clearProjectRoot();
      if (mounted.current) { setApprovedRoot(null); setSnapshot(null); }
    } catch (cause) {
      if (mounted.current) setError(isProjectError(cause) ? cause.safeMessage : "The approved project root could not be cleared.");
    } finally { if (mounted.current) setLoading(false); }
  }, [service]);

  return {
    root, scan: snapshot?.scan ?? null,
    taskSummary: snapshot?.taskSummary ?? null,
    repositoryStatus: snapshot?.repositoryStatus ?? null,
    isLoading, error, setRoot, clearRoot, refresh,
  };
}
