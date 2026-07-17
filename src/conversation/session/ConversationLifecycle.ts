import type { ChatMessage, ProviderName } from "../../providers/types";
import type { ConversationTranscription } from "../ConversationTypes";

export interface ConversationCoordinator {
  claimMicrophone(): Promise<void>;
  releaseMicrophone(): Promise<void>;
  startRecording(): Promise<void>;
  getRecordingStream(): MediaStream | null;
  transcribe(): Promise<ConversationTranscription>;
  think(transcript: string, provider: ProviderName): Promise<{ assistantMessage: ChatMessage | null; error: string | null }>;
  speak(text: string): Promise<void>;
  cancelRecording(): void;
  stopSpeech(): void;
  cancelAll(): void;
  getChatProvider(): ProviderName;
}

export class ConversationLifecycle {
  constructor(private readonly coordinator: ConversationCoordinator) {}
  claimMicrophone() { return this.coordinator.claimMicrophone(); }
  releaseMicrophone() { return this.coordinator.releaseMicrophone(); }
  startRecording() { return this.coordinator.startRecording(); }
  getRecordingStream() { return this.coordinator.getRecordingStream(); }
  transcribe() { return this.coordinator.transcribe(); }
  think(transcript: string) { return this.coordinator.think(transcript, this.coordinator.getChatProvider()); }
  speak(text: string) { return this.coordinator.speak(text); }
  cancelRecording() { this.coordinator.cancelRecording(); }
  stopSpeech() { this.coordinator.stopSpeech(); }
  cancelAll() { this.coordinator.cancelAll(); }
}
