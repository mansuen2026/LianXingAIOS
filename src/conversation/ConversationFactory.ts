import { ChatFactory } from "../chat/ChatFactory";
import { TtsService } from "../tts/TtsService";
import { VoiceFactory } from "../voice/VoiceFactory";
import { ConversationManager } from "./ConversationManager";
import type { ConversationFutureHooks, ConversationOptions } from "./ConversationTypes";

export class ConversationFactory {
  static create(
    options: ConversationOptions = {},
    futureHooks: ConversationFutureHooks = {},
  ): ConversationManager {
    return new ConversationManager(
      VoiceFactory.create(),
      ChatFactory.create(),
      new TtsService(),
      options,
      futureHooks,
    );
  }
}
