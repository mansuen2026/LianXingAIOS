import type { Memory } from "./Memory";

export type MemoryProviderName = "mock" | "persistent";

export interface MemoryProvider extends Memory {
  name(): MemoryProviderName;
}
