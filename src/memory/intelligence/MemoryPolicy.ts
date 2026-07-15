import { MemoryType } from "../MemoryTypes";
import type {
  MemoryCandidate,
  MemoryImportance,
  MemoryPolicyResult,
} from "./MemoryDecision";

export interface MemoryPolicyConfig {
  minimumContentLength: number;
  ignoredPatterns: readonly RegExp[];
  criticalPatterns: readonly RegExp[];
  highImportancePatterns: readonly RegExp[];
  alwaysSavePatterns: readonly RegExp[];
}

const DEFAULT_POLICY: MemoryPolicyConfig = {
  minimumContentLength: 4,
  ignoredPatterns: [
    /^(?:hi|hello|hey|good (?:morning|afternoon|evening))[.!\s]*$/i,
    /^(?:thanks|thank you|ok|okay|sure|got it|yes|no)[.!\s]*$/i,
    /^(?:你好|您好|早安|午安|晚安|謝謝|谢谢|好的|收到)[！。.!\s]*$/u,
  ],
  criticalPatterns: [
    /\b(?:critical|must never|security requirement|non-negotiable)\b/i,
    /(?:關鍵|关键|絕對不能|绝对不能|安全要求)/u,
  ],
  highImportancePatterns: [
    /\b(?:prefer|preference|we decided|architecture decision|deadline|long-term goal|long term goal|named assistant)\b/i,
    /(?:偏好|決定|决定|架構決策|架构决策|截止|長期目標|长期目标|助理名稱|助理名称)/u,
  ],
  alwaysSavePatterns: [
    /\b(?:i prefer|my preference|we decided|architecture decision|project .+ deadline|long-term goal|long term goal)\b/i,
    /(?:我的偏好|我偏好|我們決定|我们决定|架構決策|架构决策|項目.*截止|项目.*截止|長期目標|长期目标)/u,
  ],
};

export class MemoryPolicy {
  constructor(private readonly config: MemoryPolicyConfig = DEFAULT_POLICY) {}

  evaluate(candidate: MemoryCandidate, category: MemoryType): MemoryPolicyResult {
    const content = candidate.content.trim();
    if (content.length < this.config.minimumContentLength) {
      return this.ignore("Content is too short to be useful.");
    }
    if (this.config.ignoredPatterns.some((pattern) => pattern.test(content))) {
      return this.ignore("Greeting, small talk, or transient confirmation.");
    }

    const importance = this.getImportance(content, category);
    if (this.config.alwaysSavePatterns.some((pattern) => pattern.test(content))) {
      return { shouldSave: true, reason: "Matches an always-save policy.", importance };
    }
    if (category === MemoryType.Conversation && candidate.source !== "metadata") {
      return this.ignore("No durable memory signal was detected.");
    }
    return {
      shouldSave: true,
      reason: `Durable ${category} information was detected.`,
      importance,
    };
  }

  private getImportance(content: string, category: MemoryType): MemoryImportance {
    if (this.config.criticalPatterns.some((pattern) => pattern.test(content))) return "CRITICAL";
    if (this.config.highImportancePatterns.some((pattern) => pattern.test(content))) return "HIGH";
    if (category === MemoryType.Temporary || category === MemoryType.Conversation) return "LOW";
    return "NORMAL";
  }

  private ignore(reason: string): MemoryPolicyResult {
    return { shouldSave: false, reason, importance: "LOW" };
  }
}
