import type {
  MemoryItem,
  MemoryQuery,
  MemorySearchResult,
  MemoryType,
} from "./MemoryTypes";

export interface Memory {
  save(item: MemoryItem): Promise<void>;
  load(id: string): Promise<MemoryItem | null>;
  search(query: MemoryQuery): Promise<MemorySearchResult[]>;
  delete(id: string): Promise<void>;
  clear(type?: MemoryType): Promise<void>;
  health(): Promise<boolean>;
}
