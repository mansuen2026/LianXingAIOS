import type { Provider } from "./Provider";
import type { ChatMessage, ChatResponse, StreamingChunk } from "./types";

export interface ChatProvider extends Provider {
  chat(messages: readonly ChatMessage[]): Promise<ChatResponse>;
  stream(messages: readonly ChatMessage[]): AsyncIterable<StreamingChunk>;
}
