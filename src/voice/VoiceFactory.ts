import { MockSpeechToTextProvider } from "./MockSpeechToTextProvider";
import type { SpeechToTextProvider } from "./SpeechToTextProvider";
import type { SpeechToTextProviderName } from "./SpeechToTextProvider";
import { VoiceInputService } from "./VoiceInputService";
import { VoiceRecorder } from "./VoiceRecorder";
import { WhisperCppSpeechToTextProvider } from "./WhisperCppSpeechToTextProvider";

export class VoiceFactory {
  static createSpeechToTextProvider(
    providerName: SpeechToTextProviderName = "mock-stt",
  ): SpeechToTextProvider {
    return providerName === "whisper-cpp"
      ? new WhisperCppSpeechToTextProvider()
      : new MockSpeechToTextProvider();
  }

  static create(providerName: SpeechToTextProviderName = "mock-stt"): VoiceInputService {
    return new VoiceInputService(
      new VoiceRecorder(),
      VoiceFactory.createSpeechToTextProvider(providerName),
    );
  }
}
