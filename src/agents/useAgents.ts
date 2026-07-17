import { useCallback, useEffect, useMemo, useState } from "react";
import { AgentFactory } from "./AgentFactory";
import { AgentCoordinator } from "./AgentCoordinator";
import { AgentPolicy } from "./AgentPolicy";
import { MultiAgentOrchestrator } from "./MultiAgentOrchestrator";
import type { AggregatedAgentResult } from "./AgentResult";
import type { AgentDelegationRequest } from "./AgentTypes";

export function useAgents() {
  const orchestrator = useMemo(() => new MultiAgentOrchestrator(AgentFactory.createRegistry(), new AgentCoordinator(new AgentPolicy())), []);
  const [agents, setAgents] = useState(() => orchestrator.listAgents());
  const [result, setResult] = useState<AggregatedAgentResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  useEffect(() => orchestrator.subscribe(() => setAgents(orchestrator.listAgents())), [orchestrator]);
  const delegate = useCallback(async (request: AgentDelegationRequest) => {
    setIsRunning(true);
    try { const value = await orchestrator.delegate(request); setResult(value); return value; }
    finally { setIsRunning(false); setAgents(orchestrator.listAgents()); }
  }, [orchestrator]);
  const cancel = useCallback(() => orchestrator.cancel(), [orchestrator]);
  return { agents, result, isRunning, delegate, cancel };
}
