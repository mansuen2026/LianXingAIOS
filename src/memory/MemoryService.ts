import type { Memory } from "./Memory";
import { MemoryFactory } from "./MemoryFactory";
import type { MemoryProviderName } from "./MemoryProvider";
import type {
  MemoryItem,
  MemoryQuery,
  MemorySearchResult,
  MemoryType,
} from "./MemoryTypes";

export class MemoryService implements Memory {
  private constructor(private readonly memory: Memory) {}

  static create(providerName: MemoryProviderName = "mock"): MemoryService {
    return new MemoryService(MemoryFactory.create(providerName));
  }

  save(item: MemoryItem): Promise<void> {
    return this.memory.save(item);
  }

  load(id: string): Promise<MemoryItem | null> {
    return this.memory.load(id);
  }

  search(query: MemoryQuery): Promise<MemorySearchResult[]> {
    return this.memory.search(query);
  }

  delete(id: string): Promise<void> {
    return this.memory.delete(id);
  }

  clear(type?: MemoryType): Promise<void> {
    return this.memory.clear(type);
  }

  health(): Promise<boolean> {
    return this.memory.health();
  }
}
