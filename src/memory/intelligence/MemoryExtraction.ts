import type {
  MemoryCandidate,
  MemoryEvaluationInput,
  MemorySource,
} from "./MemoryDecision";

const MAX_CANDIDATE_LENGTH = 2_000;

export class MemoryExtraction {
  extract(input: MemoryEvaluationInput): MemoryCandidate[] {
    return [
      ...this.extractText(input.userMessage, "user"),
      ...this.extractText(input.assistantResponse, "assistant"),
      ...this.extractMetadata(input),
    ];
  }

  private extractText(text: string | undefined, source: MemorySource): MemoryCandidate[] {
    if (!text?.trim()) return [];
    return splitStatements(text)
      .map(normalizeContent)
      .filter(Boolean)
      .map((content) => ({
        key: createMemoryKey(content),
        content,
        source,
        metadata: { source },
      }));
  }

  private extractMetadata(input: MemoryEvaluationInput): MemoryCandidate[] {
    const metadata = input.conversationMetadata;
    if (!metadata) return [];
    return Object.entries(metadata)
      .filter(([, value]) => value !== null && String(value).trim().length > 0)
      .map(([key, value]) => {
        const content = `${key}: ${String(value)}`.slice(0, MAX_CANDIDATE_LENGTH);
        return {
          key: `metadata-${normalizeKey(key)}`,
          content,
          source: "metadata" as const,
          metadata: { source: "metadata", metadataKey: key },
        };
      });
  }
}

function splitStatements(text: string): string[] {
  return text
    .replace(/\r\n/g, "\n")
    .split(/(?:\n+|(?<=[.!?。！？])\s+)/u)
    .filter((statement) => statement.trim().length > 0);
}

function normalizeContent(content: string): string {
  return content.trim().replace(/\s+/g, " ").slice(0, MAX_CANDIDATE_LENGTH);
}

function createMemoryKey(content: string): string {
  const normalized = content.toLocaleLowerCase();
  let hash = 2_166_136_261;
  for (let index = 0; index < normalized.length; index += 1) {
    hash ^= normalized.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }
  return `memory-${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

function normalizeKey(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "value";
}
