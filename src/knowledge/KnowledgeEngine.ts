import type { Role } from "../providers/types";
import type { Database } from "../database/Database";
import type { EmbeddingProvider } from "./EmbeddingProvider";
import { UnavailableEmbeddingProvider } from "./EmbeddingProvider";
import type {
  ConversationRecord, KnowledgeRecordType, MessageRecord, RetentionPolicy, SearchQuery,
  SearchResult, SourceLink, SummaryRecord,
} from "./KnowledgeTypes";
import { ConversationRepository } from "./repositories/ConversationRepository";
import { KnowledgeRecordRepository } from "./repositories/KnowledgeRecordRepository";
import { KnowledgeSearchRepository } from "./repositories/KnowledgeSearchRepository";

interface PrivateConversation {
  conversation: ConversationRecord;
  messages: MessageRecord[];
  summaries: SummaryRecord[];
}

export class KnowledgeEngine {
  private readonly conversations: ConversationRepository;
  readonly records: KnowledgeRecordRepository;
  private readonly searchRepository: KnowledgeSearchRepository;
  private readonly privateSessions = new Map<string, PrivateConversation>();

  constructor(
    private readonly database: Database,
    readonly embeddings: EmbeddingProvider = new UnavailableEmbeddingProvider(),
  ) {
    this.conversations = new ConversationRepository(database);
    this.records = new KnowledgeRecordRepository(database);
    this.searchRepository = new KnowledgeSearchRepository(database);
  }

  async ensureConversation(
    id: string,
    options: { title?: string; projectId?: string; private?: boolean; retentionUntil?: string } = {},
  ): Promise<ConversationRecord> {
    const existingPrivate = this.privateSessions.get(id);
    if (existingPrivate) return existingPrivate.conversation;
    const existing = await this.conversations.loadConversation(id);
    if (existing) return existing;
    const now = new Date().toISOString();
    const conversation: ConversationRecord = {
      id, title: options.title ?? "", projectId: options.projectId ?? null,
      private: options.private ?? false, archived: false, createdAt: now, updatedAt: now,
      retentionUntil: options.retentionUntil ?? null,
    };
    if (conversation.private) {
      this.privateSessions.set(id, { conversation, messages: [], summaries: [] });
    } else {
      await this.conversations.saveConversation(conversation);
    }
    return conversation;
  }

  async appendMessage(conversationId: string, role: Role, content: string): Promise<MessageRecord> {
    const privateSession = this.privateSessions.get(conversationId);
    const sequence = privateSession
      ? privateSession.messages.length
      : await this.conversations.nextSequence(conversationId);
    const message: MessageRecord = {
      id: crypto.randomUUID(), conversationId, role, content, sequence,
      createdAt: new Date().toISOString(),
    };
    if (privateSession) {
      privateSession.messages.push(message);
      privateSession.conversation.updatedAt = message.createdAt;
    } else {
      await this.conversations.appendMessage(message);
    }
    return message;
  }

  async loadConversation(id: string): Promise<{
    conversation: ConversationRecord;
    messages: readonly MessageRecord[];
    summaries: readonly SummaryRecord[];
  } | null> {
    const privateSession = this.privateSessions.get(id);
    if (privateSession) return privateSession;
    const conversation = await this.conversations.loadConversation(id);
    if (!conversation) return null;
    const [messages, summaries] = await Promise.all([
      this.conversations.loadMessages(id), this.conversations.loadSummaries(id),
    ]);
    return { conversation, messages, summaries };
  }

  async savePrivateSession(id: string): Promise<void> {
    const session = this.privateSessions.get(id);
    if (!session) return;
    const durable = { ...session.conversation, private: false };
    await this.conversations.saveConversation(durable);
    for (const message of session.messages) await this.conversations.appendMessage(message);
    for (const summary of session.summaries) await this.conversations.saveSummary(summary);
    this.privateSessions.delete(id);
  }

  async saveSummary(value: SummaryRecord): Promise<void> {
    const privateSession = this.privateSessions.get(value.conversationId);
    if (privateSession) privateSession.summaries.push(value);
    else await this.conversations.saveSummary(value);
  }

  async saveDerivedRecord(
    save: () => Promise<void>,
    source: SourceLink | null,
  ): Promise<void> {
    if (!source) throw new Error("Derived knowledge records require a source link.");
    await this.database.transaction(async () => {
      await save();
      await this.records.saveSourceLink(source);
    });
  }

  search(query: SearchQuery): Promise<SearchResult[]> {
    return this.searchRepository.search(query);
  }

  provenance(type: KnowledgeRecordType, id: string): Promise<SourceLink[]> {
    return this.records.provenance(type, id);
  }

  archiveConversation(id: string): Promise<void> {
    const privateSession = this.privateSessions.get(id);
    if (privateSession) {
      privateSession.conversation.archived = true;
      return Promise.resolve();
    }
    return this.conversations.archive(id);
  }

  async applyRetention(policy: RetentionPolicy, now = new Date()): Promise<{ conversations: number; memories: number }> {
    const iso = now.toISOString();
    const conversations = policy.conversationDays === null ? 0 : await this.conversations.deleteExpired(iso);
    const memories = policy.memoryDays === null ? 0 : await this.records.deleteExpiredMemories(iso);
    return { conversations, memories };
  }

  deleteIndex(type: KnowledgeRecordType, id: string): Promise<void> {
    return this.records.deleteIndex(type, id);
  }
}
