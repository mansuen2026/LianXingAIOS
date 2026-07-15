import { ChatEngine } from "./ChatEngine";

export class ChatFactory {
  static create(): ChatEngine {
    return new ChatEngine();
  }
}
