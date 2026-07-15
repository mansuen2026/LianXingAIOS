import type { MemoryItem, MemoryMetadata, MemoryType } from "../MemoryTypes";

export type MemoryImportance = "LOW" | "NORMAL" | "HIGH" | "CRITICAL";

export type MemoryDecisionAction = "SAVE" | "UPDATE" | "IGNORE" | "MERGE";

export type MemorySource = "user" | "assistant" | "metadata";

export interface MemoryCandidate {
  key: string;
  content: string;
  source: MemorySource;
  metadata: MemoryMetadata;
}

export interface MemoryDecision {
  action: MemoryDecisionAction;
  reason: string;
  category: MemoryType;
  importance: MemoryImportance;
  candidate: MemoryCandidate;
  existingMemoryId: string | null;
}

export interface MemoryEvaluationInput {
  userMessage?: string;
  assistantResponse?: string;
  conversationMetadata?: MemoryMetadata;
}

export interface MemoryPolicyResult {
  shouldSave: boolean;
  reason: string;
  importance: MemoryImportance;
}

export interface MemorySaveResult {
  decision: MemoryDecision;
  memory: MemoryItem | null;
}
