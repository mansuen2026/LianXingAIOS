import type { ChatProvider } from "./ChatProvider";
import type {
  ChatMessage,
  ChatResponse,
  ProviderName,
  StreamingChunk,
} from "./types";

const MOCK_RESPONSE = "你好，我是憐星。目前正在使用本機模擬回覆。";

export class MockProvider implements ChatProvider {
  name(): ProviderName {
    return "mock";
  }

  async health(): Promise<boolean> {
    return true;
  }

  cancel(): void {}

  async chat(_messages: readonly ChatMessage[]): Promise<ChatResponse> {
    return {
      message: {
        role: "assistant",
        content: MOCK_RESPONSE,
      },
    };
  }

  async *stream(
    _messages: readonly ChatMessage[],
  ): AsyncIterable<StreamingChunk> {
    yield {
      content: MOCK_RESPONSE,
      done: true,
    };
  }
}
