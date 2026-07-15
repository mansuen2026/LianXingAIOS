import { useCallback, useEffect, useState } from "react";
import { ProjectFactory } from "./ProjectFactory";
import type { ProjectSnapshot } from "./ProjectTypes";

export function useProject() {
  const [manager] = useState(() => ProjectFactory.create());
  const [projects, setProjects] = useState<ProjectSnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const refresh = useCallback(async () => {
    setLoading(true); setError(null);
    try { setProjects(await manager.listProjects()); }
    catch { setError("Projects could not be loaded."); }
    finally { setLoading(false); }
  }, [manager]);
  useEffect(() => { void refresh(); }, [refresh]);
  return { manager, projects, loading, error, refresh };
}
