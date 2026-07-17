import { MockSpeechProvider } from "./MockSpeechProvider";
import type { SpeechProvider } from "./SpeechProvider";
import { BrowserSpeechProvider } from "./BrowserSpeechProvider";
import type { SpeechProviderName } from "./TtsTypes";
import { WindowsSpeechProvider } from "./WindowsSpeechProvider";

export class TtsFactory {
  static createProvider(providerName: SpeechProviderName = "windows-speech"): SpeechProvider {
    if (providerName === "mock-speech") return new MockSpeechProvider();
    if (providerName === "browser-speech") return new BrowserSpeechProvider();
    return new WindowsSpeechProvider();
  }
}
