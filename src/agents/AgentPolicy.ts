export interface AgentPolicyConfig {
  maximumConcurrentAgents: number;
  agentTimeoutMs: number;
  retryAttempts: number;
  retryDelayMs: number;
}

export const DEFAULT_AGENT_POLICY: AgentPolicyConfig = {
  maximumConcurrentAgents: 2,
  agentTimeoutMs: 30_000,
  retryAttempts: 1,
  retryDelayMs: 250,
};

export class AgentPolicy {
  constructor(readonly config: AgentPolicyConfig = DEFAULT_AGENT_POLICY) {
    if (!Number.isInteger(config.maximumConcurrentAgents) || config.maximumConcurrentAgents < 1) throw new Error("Maximum concurrent agents must be positive.");
    if (config.agentTimeoutMs < 1 || config.retryAttempts < 0 || config.retryDelayMs < 0) throw new Error("Agent policy values are invalid.");
  }
}
