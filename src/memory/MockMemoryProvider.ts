import type { MemoryProvider, MemoryProviderName } from "./MemoryProvider";
import type {
  MemoryItem,
  MemoryQuery,
  MemorySearchResult,
  MemoryType,
} from "./MemoryTypes";

export class MockMemoryProvider implements MemoryProvider {
  private readonly items = new Map<string, MemoryItem>();

  name(): MemoryProviderName {
    return "mock";
  }

  async save(item: MemoryItem): Promise<void> {
    this.items.set(item.id, this.copy(item));
  }

  async load(id: string): Promise<MemoryItem | null> {
    const item = this.items.get(id);
    return item ? this.copy(item) : null;
  }

  async search(query: MemoryQuery): Promise<MemorySearchResult[]> {
    const text = query.text?.trim().toLocaleLowerCase();
    const limit = query.limit === undefined ? this.items.size : Math.max(0, query.limit);

    return Array.from(this.items.values())
      .filter((item) => !query.type || item.type === query.type)
      .filter((item) => !text || item.content.toLocaleLowerCase().includes(text))
      .slice(0, limit)
      .map((item) => ({ item: this.copy(item), score: 1 }));
  }

  async delete(id: string): Promise<void> {
    this.items.delete(id);
  }

  async clear(type?: MemoryType): Promise<void> {
    if (!type) {
      this.items.clear();
      return;
    }

    for (const [id, item] of this.items) {
      if (item.type === type) {
        this.items.delete(id);
      }
    }
  }

  async health(): Promise<boolean> {
    return true;
  }

  private copy(item: MemoryItem): MemoryItem {
    return {
      ...item,
      metadata: { ...item.metadata },
    };
  }
}
