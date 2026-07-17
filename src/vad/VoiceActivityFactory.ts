import { VoiceActivityService } from "./VoiceActivityService";
import { WebAudioVoiceActivityProvider } from "./WebAudioVoiceActivityProvider";

export class VoiceActivityFactory {
  static create(): VoiceActivityService {
    return new VoiceActivityService(new WebAudioVoiceActivityProvider());
  }
}
