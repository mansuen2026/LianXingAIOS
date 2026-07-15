export enum MemoryType {
  Conversation = "conversation",
  Project = "project",
  System = "system",
  User = "user",
  Temporary = "temporary",
  Executive = "executive",
  Knowledge = "knowledge",
}

export type MemoryMetadataValue = string | number | boolean | null;

export interface MemoryMetadata {
  [key: string]: MemoryMetadataValue;
}

export interface MemoryItem {
  id: string;
  type: MemoryType;
  content: string;
  metadata: MemoryMetadata;
  createdAt: string;
  updatedAt: string;
}

export interface MemoryQuery {
  text?: string;
  type?: MemoryType;
  limit?: number;
}

export interface MemorySearchResult {
  item: MemoryItem;
  score: number;
}
