import type { MemoryRepository } from "../database/repositories/MemoryRepository";
import type { MemoryProvider, MemoryProviderName } from "./MemoryProvider";
import type {
  MemoryItem,
  MemoryQuery,
  MemorySearchResult,
  MemoryType,
} from "./MemoryTypes";

export class PersistentMemoryProvider implements MemoryProvider {
  constructor(private readonly repository: Promise<MemoryRepository>) {}

  name(): MemoryProviderName {
    return "persistent";
  }

  async save(item: MemoryItem): Promise<void> {
    const repository = await this.repository;
    if (await repository.exists(item.id)) {
      await repository.update(item);
      return;
    }
    await repository.save(item);
  }

  async load(id: string): Promise<MemoryItem | null> {
    return (await this.repository).load(id);
  }

  async search(query: MemoryQuery): Promise<MemorySearchResult[]> {
    const items = await (await this.repository).search(query);
    return items.map((item) => ({ item, score: 1 }));
  }

  async delete(id: string): Promise<void> {
    await (await this.repository).delete(id);
  }

  async clear(type?: MemoryType): Promise<void> {
    await (await this.repository).clear(type);
  }

  async health(): Promise<boolean> {
    try {
      return await (await this.repository).health();
    } catch {
      return false;
    }
  }
}
