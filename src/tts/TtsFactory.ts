import { MockSpeechProvider } from "./MockSpeechProvider";
import type { SpeechProvider } from "./SpeechProvider";
import { SystemSpeechProvider } from "./SystemSpeechProvider";
import type { SpeechProviderName } from "./TtsTypes";

export class TtsFactory {
  static createProvider(providerName: SpeechProviderName = "system-speech"): SpeechProvider {
    return providerName === "mock-speech"
      ? new MockSpeechProvider()
      : new SystemSpeechProvider();
  }
}
