import type { SpeechToTextHealth, SpeechToTextProvider, SpeechToTextProviderName } from "./SpeechToTextProvider";
import { VoiceError } from "./VoiceError";
import type { RecordedAudio, SpeechToTextResult } from "./VoiceTypes";

const MOCK_PROCESSING_DELAY_MS = 250;
const MOCK_TRANSCRIPT = "Mock transcript.";

export class MockSpeechToTextProvider implements SpeechToTextProvider {
  private controller: AbortController | null = null;

  name(): SpeechToTextProviderName {
    return "mock-stt";
  }

  async health(): Promise<boolean> {
    return true;
  }

  async healthDetails(): Promise<SpeechToTextHealth> {
    return { healthy: true, provider: this.name(), code: null, component: "ready", message: "Mock STT is available.", language: null, threads: null, timeoutMs: null, checks: [] };
  }

  async transcribe(audio: RecordedAudio): Promise<SpeechToTextResult> {
    if (audio.sizeBytes === 0 || audio.blob.size === 0) {
      throw new VoiceError("EMPTY_RECORDING", "No audio was recorded.", "audio");
    }

    this.cancel();
    const controller = new AbortController();
    this.controller = controller;
    try {
      await wait(MOCK_PROCESSING_DELAY_MS, controller.signal);
      return {
        transcript: MOCK_TRANSCRIPT,
        provider: this.name(),
        confidence: null,
      };
    } finally {
      if (this.controller === controller) this.controller = null;
    }
  }

  cancel(): void {
    this.controller?.abort();
    this.controller = null;
  }
}

function wait(milliseconds: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(resolve, milliseconds);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timeout);
        reject(new VoiceError("CANCELLED", "Voice processing was cancelled.", "cancelled"));
      },
      { once: true },
    );
  });
}
