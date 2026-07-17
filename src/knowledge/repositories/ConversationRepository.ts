import type { Database } from "../../database/Database";
import type { ConversationRecord, MessageRecord, SummaryRecord } from "../KnowledgeTypes";

interface ConversationRow {
  id: string; title: string; project_id: string | null; private: number; archived: number;
  created_at: string; updated_at: string; retention_until: string | null;
}
interface MessageRow {
  id: string; conversation_id: string; role: MessageRecord["role"]; content: string;
  sequence: number; created_at: string;
}
interface SummaryRow {
  id: string; conversation_id: string; content: string; first_message_id: string;
  last_message_id: string; provider: string; created_at: string;
}

export class ConversationRepository {
  constructor(private readonly database: Database) {}

  async saveConversation(value: ConversationRecord): Promise<void> {
    await this.database.execute(
      `INSERT INTO knowledge_conversations
       (id,title,project_id,private,archived,created_at,updated_at,retention_until)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT(id) DO UPDATE SET title=excluded.title,project_id=excluded.project_id,
       archived=excluded.archived,updated_at=excluded.updated_at,retention_until=excluded.retention_until`,
      [value.id, value.title, value.projectId, value.private ? 1 : 0, value.archived ? 1 : 0,
        value.createdAt, value.updatedAt, value.retentionUntil],
    );
  }

  async appendMessage(value: MessageRecord): Promise<void> {
    await this.database.transaction(async () => {
      await this.database.execute(
        `INSERT INTO knowledge_messages
         (id,conversation_id,role,content,sequence,created_at) VALUES ($1,$2,$3,$4,$5,$6)`,
        [value.id, value.conversationId, value.role, value.content, value.sequence, value.createdAt],
      );
      await this.database.execute(
        "UPDATE knowledge_conversations SET updated_at=$1 WHERE id=$2",
        [value.createdAt, value.conversationId],
      );
    });
  }

  async loadConversation(id: string): Promise<ConversationRecord | null> {
    const rows = await this.database.select<ConversationRow[]>(
      "SELECT * FROM knowledge_conversations WHERE id=$1 LIMIT 1", [id],
    );
    return rows[0] ? mapConversation(rows[0]) : null;
  }

  async loadMessages(conversationId: string): Promise<MessageRecord[]> {
    const rows = await this.database.select<MessageRow[]>(
      "SELECT * FROM knowledge_messages WHERE conversation_id=$1 ORDER BY sequence", [conversationId],
    );
    return rows.map(mapMessage);
  }

  async nextSequence(conversationId: string): Promise<number> {
    const rows = await this.database.select<Array<{ next_sequence: number }>>(
      "SELECT COALESCE(MAX(sequence), -1) + 1 AS next_sequence FROM knowledge_messages WHERE conversation_id=$1",
      [conversationId],
    );
    return rows[0]?.next_sequence ?? 0;
  }

  async saveSummary(value: SummaryRecord): Promise<void> {
    await this.database.execute(
      `INSERT INTO knowledge_summaries
       (id,conversation_id,content,first_message_id,last_message_id,provider,created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [value.id, value.conversationId, value.content, value.firstMessageId,
        value.lastMessageId, value.provider, value.createdAt],
    );
  }

  async loadSummaries(conversationId: string): Promise<SummaryRecord[]> {
    const rows = await this.database.select<SummaryRow[]>(
      "SELECT * FROM knowledge_summaries WHERE conversation_id=$1 ORDER BY created_at", [conversationId],
    );
    return rows.map((row) => ({
      id: row.id, conversationId: row.conversation_id, content: row.content,
      firstMessageId: row.first_message_id, lastMessageId: row.last_message_id,
      provider: row.provider, createdAt: row.created_at,
    }));
  }

  async archive(id: string): Promise<void> {
    await this.database.execute(
      "UPDATE knowledge_conversations SET archived=1,updated_at=$1 WHERE id=$2",
      [new Date().toISOString(), id],
    );
  }

  async deleteExpired(now: string): Promise<number> {
    const rows = await this.database.select<Array<{ id: string }>>(
      `SELECT id FROM knowledge_conversations
       WHERE private=0 AND retention_until IS NOT NULL AND retention_until <= $1`, [now],
    );
    for (const row of rows) {
      await this.database.execute("DELETE FROM knowledge_conversations WHERE id=$1", [row.id]);
    }
    return rows.length;
  }
}

function mapConversation(row: ConversationRow): ConversationRecord {
  return {
    id: row.id, title: row.title, projectId: row.project_id, private: row.private === 1,
    archived: row.archived === 1, createdAt: row.created_at, updatedAt: row.updated_at,
    retentionUntil: row.retention_until,
  };
}
function mapMessage(row: MessageRow): MessageRecord {
  return {
    id: row.id, conversationId: row.conversation_id, role: row.role, content: row.content,
    sequence: row.sequence, createdAt: row.created_at,
  };
}
