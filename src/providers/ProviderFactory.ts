import type { ChatProvider } from "./ChatProvider";
import { DeepSeekProvider } from "./DeepSeekProvider";
import { MockProvider } from "./MockProvider";
import type { ProviderName } from "./types";

export class ProviderFactory {
  static create(providerName: ProviderName = "mock"): ChatProvider {
    switch (providerName) {
      case "mock":
        return new MockProvider();
      case "deepseek":
        return new DeepSeekProvider();
    }
  }
}
