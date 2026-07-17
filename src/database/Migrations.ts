import type { Database } from "./Database";

export interface Migration {
  version: number;
  statements: readonly string[];
}

export const KNOWLEDGE_SCHEMA_VERSION = 1;

export const KNOWLEDGE_MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    statements: [
      `CREATE TABLE IF NOT EXISTS knowledge_conversations (
        id TEXT PRIMARY KEY, title TEXT NOT NULL DEFAULT '', project_id TEXT,
        private INTEGER NOT NULL DEFAULT 0, archived INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL, retention_until TEXT
      )`,
      `CREATE TABLE IF NOT EXISTS knowledge_messages (
        id TEXT PRIMARY KEY, conversation_id TEXT NOT NULL, role TEXT NOT NULL,
        content TEXT NOT NULL, sequence INTEGER NOT NULL, created_at TEXT NOT NULL,
        FOREIGN KEY(conversation_id) REFERENCES knowledge_conversations(id) ON DELETE CASCADE,
        UNIQUE(conversation_id, sequence)
      )`,
      `CREATE TABLE IF NOT EXISTS knowledge_summaries (
        id TEXT PRIMARY KEY, conversation_id TEXT NOT NULL, content TEXT NOT NULL,
        first_message_id TEXT NOT NULL, last_message_id TEXT NOT NULL,
        provider TEXT NOT NULL, created_at TEXT NOT NULL,
        FOREIGN KEY(conversation_id) REFERENCES knowledge_conversations(id) ON DELETE CASCADE
      )`,
      `CREATE TABLE IF NOT EXISTS knowledge_documents (
        id TEXT PRIMARY KEY, project_id TEXT, title TEXT NOT NULL, source_uri TEXT NOT NULL,
        mime_type TEXT NOT NULL, archived INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS knowledge_document_versions (
        id TEXT PRIMARY KEY, document_id TEXT NOT NULL, version INTEGER NOT NULL,
        content TEXT NOT NULL, content_hash TEXT NOT NULL, created_at TEXT NOT NULL,
        FOREIGN KEY(document_id) REFERENCES knowledge_documents(id) ON DELETE CASCADE,
        UNIQUE(document_id, version)
      )`,
      `CREATE TABLE IF NOT EXISTS knowledge_memories (
        id TEXT PRIMARY KEY, project_id TEXT, category TEXT NOT NULL, content TEXT NOT NULL,
        importance REAL NOT NULL DEFAULT 0, archived INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL, retention_until TEXT
      )`,
      `CREATE TABLE IF NOT EXISTS knowledge_tasks (
        id TEXT PRIMARY KEY, project_id TEXT, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL, archived INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS knowledge_decisions (
        id TEXT PRIMARY KEY, project_id TEXT, title TEXT NOT NULL, rationale TEXT NOT NULL,
        status TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS knowledge_risks (
        id TEXT PRIMARY KEY, project_id TEXT, title TEXT NOT NULL, detail TEXT NOT NULL,
        severity TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS knowledge_attachments (
        id TEXT PRIMARY KEY, project_id TEXT, document_id TEXT, name TEXT NOT NULL,
        media_type TEXT NOT NULL, local_uri TEXT NOT NULL, size_bytes INTEGER NOT NULL,
        created_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS knowledge_source_links (
        id TEXT PRIMARY KEY, target_type TEXT NOT NULL, target_id TEXT NOT NULL,
        source_type TEXT NOT NULL, source_id TEXT NOT NULL, source_location TEXT,
        extracted_at TEXT NOT NULL, confidence REAL, provider TEXT,
        approval_state TEXT NOT NULL DEFAULT 'not-required'
      )`,
      `CREATE TABLE IF NOT EXISTS knowledge_chunks (
        id TEXT PRIMARY KEY, owner_type TEXT NOT NULL, owner_id TEXT NOT NULL,
        ordinal INTEGER NOT NULL, content TEXT NOT NULL, token_estimate INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL, UNIQUE(owner_type, owner_id, ordinal)
      )`,
      `CREATE INDEX IF NOT EXISTS idx_knowledge_messages_conversation ON knowledge_messages(conversation_id, sequence)`,
      `CREATE INDEX IF NOT EXISTS idx_knowledge_conversations_project ON knowledge_conversations(project_id, updated_at)`,
      `CREATE INDEX IF NOT EXISTS idx_knowledge_documents_project ON knowledge_documents(project_id, updated_at)`,
      `CREATE INDEX IF NOT EXISTS idx_knowledge_source_target ON knowledge_source_links(target_type, target_id)`,
      `CREATE INDEX IF NOT EXISTS idx_knowledge_source_source ON knowledge_source_links(source_type, source_id)`,
      `CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_owner ON knowledge_chunks(owner_type, owner_id, ordinal)`,
    ],
  },
];

export async function runMigrations(database: Database): Promise<void> {
  await database.execute(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL
  )`);
  const rows = await database.select<Array<{ version: number }>>(
    "SELECT version FROM schema_migrations ORDER BY version",
  );
  const applied = new Set(rows.map(({ version }) => version));
  for (const migration of KNOWLEDGE_MIGRATIONS) {
    if (applied.has(migration.version)) continue;
    await database.transaction(async () => {
      for (const statement of migration.statements) await database.execute(statement);
      await database.execute(
        "INSERT INTO schema_migrations(version, applied_at) VALUES ($1, $2)",
        [migration.version, new Date().toISOString()],
      );
    });
  }
}
