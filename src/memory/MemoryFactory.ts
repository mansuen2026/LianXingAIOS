import { RepositoryFactory } from "../database/RepositoryFactory";
import type { MemoryProvider } from "./MemoryProvider";
import type { MemoryProviderName } from "./MemoryProvider";
import { MockMemoryProvider } from "./MockMemoryProvider";
import { PersistentMemoryProvider } from "./PersistentMemoryProvider";

export class MemoryFactory {
  static create(providerName: MemoryProviderName = "mock"): MemoryProvider {
    return providerName === "persistent"
      ? new PersistentMemoryProvider(RepositoryFactory.createMemoryRepository())
      : new MockMemoryProvider();
  }
}
