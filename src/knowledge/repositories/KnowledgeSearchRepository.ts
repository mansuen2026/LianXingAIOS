import type { Database } from "../../database/Database";
import type { KnowledgeRecordType, SearchQuery, SearchResult, SourceLink } from "../KnowledgeTypes";
import { KnowledgeRecordRepository } from "./KnowledgeRecordRepository";

interface SearchRow {
  type: KnowledgeRecordType;
  id: string;
  title: string;
  excerpt: string;
  project_id: string | null;
  updated_at: string;
}

export class KnowledgeSearchRepository {
  private readonly records: KnowledgeRecordRepository;

  constructor(private readonly database: Database) {
    this.records = new KnowledgeRecordRepository(database);
  }

  async search(query: SearchQuery): Promise<SearchResult[]> {
    const term = query.text.trim();
    if (!term) return [];
    const limit = Math.max(1, Math.min(query.limit ?? 20, 100));
    const pattern = `%${escapeLike(term)}%`;
    const project = query.projectId ?? null;
    const rows = await this.database.select<SearchRow[]>(
      `SELECT * FROM (
        SELECT 'message' AS type,m.id AS id,c.title AS title,m.content AS excerpt,
          c.project_id AS project_id,m.created_at AS updated_at
        FROM knowledge_messages m JOIN knowledge_conversations c ON c.id=m.conversation_id
        WHERE m.content LIKE $1 ESCAPE '\\' AND c.private=0
          AND ($2 IS NULL OR c.project_id=$2)
        UNION ALL
        SELECT 'summary',s.id,c.title,s.content,c.project_id,s.created_at
        FROM knowledge_summaries s JOIN knowledge_conversations c ON c.id=s.conversation_id
        WHERE s.content LIKE $1 ESCAPE '\\' AND c.private=0
          AND ($2 IS NULL OR c.project_id=$2)
        UNION ALL
        SELECT 'document-version',v.id,d.title,v.content,d.project_id,v.created_at
        FROM knowledge_document_versions v JOIN knowledge_documents d ON d.id=v.document_id
        WHERE (d.title LIKE $1 ESCAPE '\\' OR v.content LIKE $1 ESCAPE '\\')
          AND ($2 IS NULL OR d.project_id=$2)
        UNION ALL
        SELECT 'memory',id,category,content,project_id,updated_at FROM knowledge_memories
        WHERE content LIKE $1 ESCAPE '\\' AND ($2 IS NULL OR project_id=$2)
        UNION ALL
        SELECT 'task',id,title,description,project_id,updated_at FROM knowledge_tasks
        WHERE (title LIKE $1 ESCAPE '\\' OR description LIKE $1 ESCAPE '\\')
          AND ($2 IS NULL OR project_id=$2)
        UNION ALL
        SELECT 'decision',id,title,rationale,project_id,updated_at FROM knowledge_decisions
        WHERE (title LIKE $1 ESCAPE '\\' OR rationale LIKE $1 ESCAPE '\\')
          AND ($2 IS NULL OR project_id=$2)
        UNION ALL
        SELECT 'risk',id,title,detail,project_id,updated_at FROM knowledge_risks
        WHERE (title LIKE $1 ESCAPE '\\' OR detail LIKE $1 ESCAPE '\\')
          AND ($2 IS NULL OR project_id=$2)
        UNION ALL
        SELECT 'chunk',id,owner_type,content,NULL,created_at FROM knowledge_chunks
        WHERE content LIKE $1 ESCAPE '\\'
      ) WHERE ($3 IS NULL OR instr($3, '|' || type || '|') > 0)
      ORDER BY updated_at DESC LIMIT $4`,
      [pattern, project, query.types?.length ? `|${query.types.join("|")}|` : null, limit],
    );
    return Promise.all(rows.map(async (row) => ({
      type: row.type,
      id: row.id,
      title: row.title,
      excerpt: excerpt(row.excerpt, term),
      projectId: row.project_id,
      updatedAt: row.updated_at,
      provenance: await this.records.provenance(row.type, row.id),
    })));
  }
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

function excerpt(content: string, term: string): string {
  const compact = content.replace(/\s+/g, " ").trim();
  const index = compact.toLocaleLowerCase().indexOf(term.toLocaleLowerCase());
  const start = Math.max(0, index < 0 ? 0 : index - 80);
  return compact.slice(start, start + 240);
}

export type SearchResultWithProvenance = SearchResult & { provenance: readonly SourceLink[] };
