import type { SpeechToTextProviderName } from "../voice/SpeechToTextProvider";
import { VoiceFactory } from "../voice/VoiceFactory";
import type { VoiceInputService } from "../voice/VoiceInputService";
import { WakeWordDetector } from "./WakeWordDetector";
import { WakeWordEngine } from "./WakeWordEngine";
import type { ConversationStartTrigger, WakeWordAudioSource } from "./WakeWordTypes";

export class WakeWordFactory {
  static create(
    startConversation: ConversationStartTrigger,
    speechProvider: SpeechToTextProviderName = "mock-stt",
  ): WakeWordEngine {
    return new WakeWordEngine(
      new WakeWordDetector(),
      new VoiceWakeWordAudioSource(VoiceFactory.create(speechProvider)),
      startConversation,
    );
  }
}

class VoiceWakeWordAudioSource implements WakeWordAudioSource {
  constructor(private readonly voice: VoiceInputService) {}
  async start(): Promise<void> {
    await this.voice.initialize();
    await this.voice.startRecording();
  }
  async stop(): Promise<string> {
    return (await this.voice.stopRecording()).transcript;
  }
  cancel(): void { this.voice.cancelRecording(); }
  dispose(): void { this.voice.dispose(); }
}
