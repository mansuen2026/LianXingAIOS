import type { MemoryItem, MemoryQuery, MemoryType } from "../../memory/MemoryTypes";
import type { Database } from "../Database";

interface MemoryRecord {
  id: string;
  category: MemoryType;
  key: string;
  content: string;
  metadata: string;
  created_at: string;
  updated_at: string;
  last_accessed_at: string;
  importance: number;
}

export class MemoryRepository {
  constructor(private readonly database: Database) {}

  async save(item: MemoryItem): Promise<void> {
    await this.database.execute(
      `INSERT INTO memory (
         id, category, key, content, metadata, created_at, updated_at,
         last_accessed_at, importance
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        item.id,
        item.type,
        item.id,
        item.content,
        JSON.stringify(item.metadata),
        item.createdAt,
        item.updatedAt,
        item.updatedAt,
        readImportance(item),
      ],
    );
  }

  async update(item: MemoryItem): Promise<void> {
    await this.database.execute(
      `UPDATE memory SET
         category = $2,
         key = $3,
         content = $4,
         metadata = $5,
         updated_at = $6,
         importance = $7
       WHERE id = $1`,
      [
        item.id,
        item.type,
        item.id,
        item.content,
        JSON.stringify(item.metadata),
        item.updatedAt,
        readImportance(item),
      ],
    );
  }

  async delete(id: string): Promise<void> {
    await this.database.execute("DELETE FROM memory WHERE id = $1", [id]);
  }

  async load(id: string): Promise<MemoryItem | null> {
    const rows = await this.database.select<MemoryRecord[]>(
      `SELECT id, category, key, content, metadata, created_at, updated_at,
              last_accessed_at, importance
       FROM memory WHERE id = $1 LIMIT 1`,
      [id],
    );
    const record = rows[0];
    if (!record) return null;
    await this.database.execute(
      "UPDATE memory SET last_accessed_at = CURRENT_TIMESTAMP WHERE id = $1",
      [id],
    );
    return toMemoryItem(record);
  }

  async search(query: MemoryQuery): Promise<MemoryItem[]> {
    const conditions: string[] = [];
    const values: Array<string | number> = [];
    if (query.type) {
      values.push(query.type);
      conditions.push(`category = $${values.length}`);
    }
    const text = query.text?.trim();
    if (text) {
      values.push(`%${escapeLike(text)}%`);
      conditions.push(
        `(content LIKE $${values.length} ESCAPE '\\' COLLATE NOCASE OR key LIKE $${values.length} ESCAPE '\\' COLLATE NOCASE)`,
      );
    }
    const limit = Math.max(0, Math.floor(query.limit ?? 100));
    values.push(limit);
    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const rows = await this.database.select<MemoryRecord[]>(
      `SELECT id, category, key, content, metadata, created_at, updated_at,
              last_accessed_at, importance
       FROM memory ${where}
       ORDER BY updated_at DESC, id ASC
       LIMIT $${values.length}`,
      values,
    );
    return rows.map(toMemoryItem);
  }

  async exists(id: string): Promise<boolean> {
    const rows = await this.database.select<Array<{ count: number }>>(
      "SELECT COUNT(*) AS count FROM memory WHERE id = $1",
      [id],
    );
    return (rows[0]?.count ?? 0) > 0;
  }

  async clear(type?: MemoryType): Promise<void> {
    if (type) {
      await this.database.execute("DELETE FROM memory WHERE category = $1", [type]);
      return;
    }
    await this.database.execute("DELETE FROM memory");
  }

  async health(): Promise<boolean> {
    try {
      await this.database.select<Array<{ available: number }>>(
        "SELECT 1 AS available FROM memory LIMIT 1",
      );
      return true;
    } catch {
      return false;
    }
  }
}

function toMemoryItem(record: MemoryRecord): MemoryItem {
  return {
    id: record.id,
    type: record.category,
    content: record.content,
    metadata: parseMetadata(record.metadata),
    createdAt: record.created_at,
    updatedAt: record.updated_at,
  };
}

function parseMetadata(value: string): MemoryItem["metadata"] {
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as MemoryItem["metadata"])
      : {};
  } catch {
    return {};
  }
}

function readImportance(item: MemoryItem): number {
  const importance = item.metadata.importance;
  return typeof importance === "number" && Number.isFinite(importance)
    ? importance
    : 0;
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}
