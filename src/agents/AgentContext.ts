export interface AgentContextSnapshot {
  requestId: string;
  sessionId: string;
  projectId: string | null;
  executiveAssistantId: "lianxing";
  createdAt: string;
}

export class AgentContext {
  private constructor(
    readonly requestId: string,
    readonly sessionId: string,
    readonly projectId: string | null,
    readonly createdAt: string,
  ) {}

  static create(requestId: string, sessionId?: string, projectId?: string): AgentContext {
    return new AgentContext(requestId, sessionId ?? crypto.randomUUID(), projectId ?? null, new Date().toISOString());
  }

  snapshot(): AgentContextSnapshot {
    return { requestId: this.requestId, sessionId: this.sessionId, projectId: this.projectId, executiveAssistantId: "lianxing", createdAt: this.createdAt };
  }
}
