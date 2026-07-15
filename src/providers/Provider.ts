import type { ProviderName } from "./types";

export interface Provider {
  name(): ProviderName;
  health(): Promise<boolean>;
  cancel(): void;
}
