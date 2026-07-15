import type { MemoryService } from "../MemoryService";
import type { MemoryItem, MemoryMetadata, MemoryType } from "../MemoryTypes";
import { MemoryClassifier } from "./MemoryClassifier";
import type {
  MemoryCandidate,
  MemoryDecision,
  MemoryEvaluationInput,
  MemoryImportance,
  MemorySaveResult,
} from "./MemoryDecision";
import { MemoryExtraction } from "./MemoryExtraction";
import { MemoryPolicy } from "./MemoryPolicy";

export class MemoryIntelligence {
  constructor(
    private readonly memory: MemoryService,
    private readonly extraction = new MemoryExtraction(),
    private readonly classifier = new MemoryClassifier(),
    private readonly policy = new MemoryPolicy(),
  ) {}

  async evaluateMemory(input: MemoryEvaluationInput): Promise<MemoryDecision[]> {
    const candidates = this.extraction.extract(input);
    return Promise.all(candidates.map((candidate) => this.evaluateCandidate(candidate)));
  }

  async saveDecision(decision: MemoryDecision): Promise<MemorySaveResult> {
    if (decision.action === "IGNORE") return { decision, memory: null };

    const existing = decision.existingMemoryId
      ? await this.memory.load(decision.existingMemoryId)
      : null;
    const now = new Date().toISOString();
    const memory = this.createMemory(decision, existing, now);
    await this.memory.save(memory);
    return { decision, memory };
  }

  private async evaluateCandidate(candidate: MemoryCandidate): Promise<MemoryDecision> {
    const category = this.classifier.classify(candidate);
    const policy = this.policy.evaluate(candidate, category);
    if (!policy.shouldSave) {
      return this.decision("IGNORE", policy.reason, category, policy.importance, candidate, null);
    }

    const sameKey = await this.memory.load(candidate.key);
    if (sameKey) {
      const sameContent = normalize(sameKey.content) === normalize(candidate.content);
      return this.decision(
        sameContent ? "IGNORE" : "UPDATE",
        sameContent ? "A memory with the same key and content already exists." : "A memory with the same key has changed.",
        category,
        policy.importance,
        candidate,
        sameKey.id,
      );
    }

    const exactDuplicate = (await this.memory.search({ type: category, text: candidate.content }))
      .find(({ item }) => normalize(item.content) === normalize(candidate.content));
    if (exactDuplicate) {
      return this.decision(
        "MERGE",
        "The same category already contains case-insensitive matching content.",
        category,
        policy.importance,
        candidate,
        exactDuplicate.item.id,
      );
    }

    return this.decision(
      "SAVE",
      policy.reason,
      category,
      policy.importance,
      candidate,
      null,
    );
  }

  private createMemory(
    decision: MemoryDecision,
    existing: MemoryItem | null,
    now: string,
  ): MemoryItem {
    const metadata: MemoryMetadata = {
      ...(existing?.metadata ?? {}),
      ...decision.candidate.metadata,
      importance: importanceValue(decision.importance),
      importanceLabel: decision.importance,
      decisionReason: decision.reason,
    };
    return {
      id: existing?.id ?? decision.candidate.key,
      type: decision.category,
      content: decision.action === "MERGE" && existing
        ? existing.content
        : decision.candidate.content,
      metadata,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
  }

  private decision(
    action: MemoryDecision["action"],
    reason: string,
    category: MemoryType,
    importance: MemoryImportance,
    candidate: MemoryCandidate,
    existingMemoryId: string | null,
  ): MemoryDecision {
    return { action, reason, category, importance, candidate, existingMemoryId };
  }
}

function normalize(content: string): string {
  return content.trim().replace(/\s+/g, " ").toLocaleLowerCase();
}

function importanceValue(importance: MemoryImportance): number {
  return { LOW: 0.25, NORMAL: 0.5, HIGH: 0.75, CRITICAL: 1 }[importance];
}
