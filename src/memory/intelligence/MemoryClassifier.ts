import { MemoryType } from "../MemoryTypes";
import type { MemoryCandidate } from "./MemoryDecision";

interface ClassificationRule {
  category: MemoryType;
  patterns: readonly RegExp[];
}

const CLASSIFICATION_RULES: readonly ClassificationRule[] = [
  {
    category: MemoryType.User,
    patterns: [
      /\b(?:i|we) prefer\b/i,
      /\bmy preference\b/i,
      /\bplease (?:use|call|remember)\b/i,
      /(?:我|我們|我们)(?:偏好|喜歡|喜欢|習慣|习惯)/u,
    ],
  },
  {
    category: MemoryType.Project,
    patterns: [
      /\bproject\b.*\b(?:deadline|milestone|release|status)\b/i,
      /\b(?:deadline|milestone)\b.*\bproject\b/i,
      /\bproject\s+[\p{L}\p{N}_-]+/iu,
      /(?:項目|项目|專案).*(?:截止|里程碑|發布|发布)/u,
    ],
  },
  {
    category: MemoryType.Executive,
    patterns: [
      /\b(?:finish|complete|deliver|submit|review)\b.*\b(?:today|tomorrow|task|by)\b/i,
      /\b(?:todo|next action|long-term goal|long term goal)\b/i,
      /(?:今天|明天|待辦|待办|下一步|長期目標|长期目标).*(?:完成|提交|交付|審查|审查)?/u,
    ],
  },
  {
    category: MemoryType.Knowledge,
    patterns: [
      /\b(?:we decided|decision|architecture|use|uses|adopted)\b.*\b(?:rust|proxy|database|framework|provider|architecture)\b/i,
      /(?:決定|决定|架構|架构).*(?:使用|採用|采用)/u,
    ],
  },
  {
    category: MemoryType.System,
    patterns: [
      /\b(?:system rule|system requirement|security policy)\b/i,
      /(?:系統規則|系统规则|安全策略)/u,
    ],
  },
  {
    category: MemoryType.Temporary,
    patterns: [
      /\b(?:for now|temporarily|this session|just this once)\b/i,
      /(?:暫時|暂时|本次|這一次|这一次)/u,
    ],
  },
];

export class MemoryClassifier {
  classify(candidate: MemoryCandidate): MemoryType {
    if (candidate.source === "metadata") return MemoryType.Conversation;
    const rule = CLASSIFICATION_RULES.find(({ patterns }) =>
      patterns.some((pattern) => pattern.test(candidate.content)),
    );
    return rule?.category ?? MemoryType.Conversation;
  }
}
