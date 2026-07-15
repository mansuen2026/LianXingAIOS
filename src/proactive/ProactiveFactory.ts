import { ProactiveEngine } from "./ProactiveEngine";
import { SuggestionPolicy } from "./SuggestionPolicy";
import { SuggestionQueue } from "./SuggestionQueue";
import type { SuggestionCooldowns } from "./SuggestionTypes";

export class ProactiveFactory {
  static create(cooldowns?: SuggestionCooldowns): ProactiveEngine {
    return new ProactiveEngine(
      new SuggestionPolicy(),
      new SuggestionQueue(),
      cooldowns,
    );
  }
}
