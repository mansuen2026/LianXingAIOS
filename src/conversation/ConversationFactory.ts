import { ChatFactory } from "../chat/ChatFactory";
import { ToolFactory } from "../tools/ToolFactory";
import { TtsService } from "../tts/TtsService";
import { VoiceFactory } from "../voice/VoiceFactory";
import { ConversationManager } from "./ConversationManager";
import type { ConversationFutureHooks, ConversationOptions } from "./ConversationTypes";
import { KnowledgeFactory } from "../knowledge/KnowledgeFactory";

export class ConversationFactory {
  static create(
    options: ConversationOptions = {},
    futureHooks: ConversationFutureHooks = {},
  ): ConversationManager {
    const resolvedOptions: ConversationOptions = {
      ...options,
      toolRouter: options.toolRouter ?? ToolFactory.createRouter(),
      knowledge: options.knowledge ?? KnowledgeFactory.create(),
    };
    return new ConversationManager(
      VoiceFactory.create(),
      ChatFactory.create(),
      new TtsService(),
      resolvedOptions,
      futureHooks,
    );
  }
}
