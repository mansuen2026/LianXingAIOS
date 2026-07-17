import type { Database } from "../../database/Database";
import type {
  AttachmentRecord, ChunkRecord, DecisionRecord, DocumentRecord, DocumentVersionRecord,
  MemoryRecord, RiskRecord, SourceLink, TaskRecord,
} from "../KnowledgeTypes";

export class KnowledgeRecordRepository {
  constructor(private readonly database: Database) {}

  saveDocument(v: DocumentRecord): Promise<void> {
    return this.database.execute(
      `INSERT INTO knowledge_documents(id,project_id,title,source_uri,mime_type,archived,created_at,updated_at)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT(id) DO UPDATE SET project_id=excluded.project_id,title=excluded.title,
       source_uri=excluded.source_uri,mime_type=excluded.mime_type,archived=excluded.archived,
       updated_at=excluded.updated_at`,
      [v.id,v.projectId,v.title,v.sourceUri,v.mimeType,v.archived ? 1 : 0,v.createdAt,v.updatedAt],
    );
  }
  saveDocumentVersion(v: DocumentVersionRecord): Promise<void> {
    return this.database.execute(
      `INSERT INTO knowledge_document_versions(id,document_id,version,content,content_hash,created_at)
       VALUES($1,$2,$3,$4,$5,$6)`,
      [v.id,v.documentId,v.version,v.content,v.contentHash,v.createdAt],
    );
  }
  saveMemory(v: MemoryRecord): Promise<void> {
    return this.database.execute(
      `INSERT INTO knowledge_memories(id,project_id,category,content,importance,archived,created_at,updated_at,retention_until)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT(id) DO UPDATE SET project_id=excluded.project_id,category=excluded.category,
       content=excluded.content,importance=excluded.importance,archived=excluded.archived,
       updated_at=excluded.updated_at,retention_until=excluded.retention_until`,
      [v.id,v.projectId,v.category,v.content,v.importance,v.archived ? 1 : 0,v.createdAt,v.updatedAt,v.retentionUntil],
    );
  }
  saveTask(v: TaskRecord): Promise<void> {
    return this.database.execute(
      `INSERT INTO knowledge_tasks(id,project_id,title,description,status,archived,created_at,updated_at)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT(id) DO UPDATE SET project_id=excluded.project_id,title=excluded.title,
       description=excluded.description,status=excluded.status,archived=excluded.archived,updated_at=excluded.updated_at`,
      [v.id,v.projectId,v.title,v.description,v.status,v.archived ? 1 : 0,v.createdAt,v.updatedAt],
    );
  }
  saveDecision(v: DecisionRecord): Promise<void> {
    return this.database.execute(
      `INSERT INTO knowledge_decisions(id,project_id,title,rationale,status,created_at,updated_at)
       VALUES($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT(id) DO UPDATE SET project_id=excluded.project_id,title=excluded.title,
       rationale=excluded.rationale,status=excluded.status,updated_at=excluded.updated_at`,
      [v.id,v.projectId,v.title,v.rationale,v.status,v.createdAt,v.updatedAt],
    );
  }
  saveRisk(v: RiskRecord): Promise<void> {
    return this.database.execute(
      `INSERT INTO knowledge_risks(id,project_id,title,detail,severity,status,created_at,updated_at)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT(id) DO UPDATE SET project_id=excluded.project_id,title=excluded.title,
       detail=excluded.detail,severity=excluded.severity,status=excluded.status,updated_at=excluded.updated_at`,
      [v.id,v.projectId,v.title,v.detail,v.severity,v.status,v.createdAt,v.updatedAt],
    );
  }
  saveAttachment(v: AttachmentRecord): Promise<void> {
    return this.database.execute(
      `INSERT INTO knowledge_attachments(id,project_id,document_id,name,media_type,local_uri,size_bytes,created_at)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
      [v.id,v.projectId,v.documentId,v.name,v.mediaType,v.localUri,v.sizeBytes,v.createdAt],
    );
  }
  saveSourceLink(v: SourceLink): Promise<void> {
    return this.database.execute(
      `INSERT INTO knowledge_source_links
       (id,target_type,target_id,source_type,source_id,source_location,extracted_at,confidence,provider,approval_state)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [v.id,v.targetType,v.targetId,v.sourceType,v.sourceId,v.sourceLocation,v.extractedAt,
        v.confidence,v.provider,v.approvalState],
    );
  }
  saveChunk(v: ChunkRecord): Promise<void> {
    return this.database.execute(
      `INSERT INTO knowledge_chunks(id,owner_type,owner_id,ordinal,content,token_estimate,created_at)
       VALUES($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT(owner_type,owner_id,ordinal) DO UPDATE SET content=excluded.content,
       token_estimate=excluded.token_estimate,created_at=excluded.created_at`,
      [v.id,v.ownerType,v.ownerId,v.ordinal,v.content,v.tokenEstimate,v.createdAt],
    );
  }
  async provenance(targetType: string, targetId: string): Promise<SourceLink[]> {
    const rows = await this.database.select<Array<Record<string, string | number | null>>>(
      "SELECT * FROM knowledge_source_links WHERE target_type=$1 AND target_id=$2 ORDER BY extracted_at",
      [targetType,targetId],
    );
    return rows.map((r) => ({
      id: String(r.id), targetType: String(r.target_type) as SourceLink["targetType"],
      targetId: String(r.target_id), sourceType: String(r.source_type) as SourceLink["sourceType"],
      sourceId: String(r.source_id), sourceLocation: r.source_location as string | null,
      extractedAt: String(r.extracted_at), confidence: r.confidence as number | null,
      provider: r.provider as string | null, approvalState: String(r.approval_state) as SourceLink["approvalState"],
    }));
  }
  deleteIndex(ownerType: string, ownerId: string): Promise<void> {
    return this.database.execute(
      "DELETE FROM knowledge_chunks WHERE owner_type=$1 AND owner_id=$2", [ownerType,ownerId],
    );
  }
  async deleteExpiredMemories(now: string): Promise<number> {
    const rows = await this.database.select<Array<{ id: string }>>(
      "SELECT id FROM knowledge_memories WHERE retention_until IS NOT NULL AND retention_until <= $1", [now],
    );
    for (const row of rows) await this.database.execute("DELETE FROM knowledge_memories WHERE id=$1", [row.id]);
    return rows.length;
  }
}
