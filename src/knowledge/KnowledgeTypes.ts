import type { Role } from "../providers/types";

export type KnowledgeRecordType =
  | "conversation" | "message" | "summary" | "document" | "document-version"
  | "memory" | "task" | "decision" | "risk" | "attachment" | "chunk";

export type ApprovalState = "not-required" | "pending" | "approved" | "rejected";

export interface ConversationRecord {
  id: string;
  title: string;
  projectId: string | null;
  private: boolean;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  retentionUntil: string | null;
}

export interface MessageRecord {
  id: string;
  conversationId: string;
  role: Role;
  content: string;
  sequence: number;
  createdAt: string;
}

export interface SummaryRecord {
  id: string;
  conversationId: string;
  content: string;
  firstMessageId: string;
  lastMessageId: string;
  provider: string;
  createdAt: string;
}

export interface DocumentRecord {
  id: string;
  projectId: string | null;
  title: string;
  sourceUri: string;
  mimeType: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentVersionRecord {
  id: string;
  documentId: string;
  version: number;
  content: string;
  contentHash: string;
  createdAt: string;
}

export interface MemoryRecord {
  id: string;
  projectId: string | null;
  category: string;
  content: string;
  importance: number;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  retentionUntil: string | null;
}

export interface TaskRecord {
  id: string;
  projectId: string | null;
  title: string;
  description: string;
  status: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DecisionRecord {
  id: string;
  projectId: string | null;
  title: string;
  rationale: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface RiskRecord {
  id: string;
  projectId: string | null;
  title: string;
  detail: string;
  severity: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface AttachmentRecord {
  id: string;
  projectId: string | null;
  documentId: string | null;
  name: string;
  mediaType: string;
  localUri: string;
  sizeBytes: number;
  createdAt: string;
}

export interface SourceLink {
  id: string;
  targetType: KnowledgeRecordType;
  targetId: string;
  sourceType: KnowledgeRecordType;
  sourceId: string;
  sourceLocation: string | null;
  extractedAt: string;
  confidence: number | null;
  provider: string | null;
  approvalState: ApprovalState;
}

export interface ChunkRecord {
  id: string;
  ownerType: KnowledgeRecordType;
  ownerId: string;
  ordinal: number;
  content: string;
  tokenEstimate: number;
  createdAt: string;
}

export interface SearchQuery {
  text: string;
  projectId?: string;
  types?: readonly KnowledgeRecordType[];
  limit?: number;
}

export interface SearchResult {
  type: KnowledgeRecordType;
  id: string;
  title: string;
  excerpt: string;
  projectId: string | null;
  updatedAt: string;
  provenance: readonly SourceLink[];
}

export interface RetentionPolicy {
  conversationDays: number | null;
  memoryDays: number | null;
}
