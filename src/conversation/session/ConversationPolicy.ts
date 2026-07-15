export interface ContinuousConversationPolicyConfig {
  autoEndAfterInactivity: boolean;
  restartOnWake: boolean;
  recoverFromTurnError: boolean;
}

export const DEFAULT_CONVERSATION_POLICY: ContinuousConversationPolicyConfig = {
  autoEndAfterInactivity: true,
  restartOnWake: true,
  recoverFromTurnError: false,
};

export class ConversationPolicy {
  constructor(private readonly config = DEFAULT_CONVERSATION_POLICY) {}
  shouldEndAfterInactivity(): boolean { return this.config.autoEndAfterInactivity; }
  shouldRestartOnWake(): boolean { return this.config.restartOnWake; }
  shouldRecoverFromTurnError(): boolean { return this.config.recoverFromTurnError; }
}
