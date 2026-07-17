import SqlDatabase from "@tauri-apps/plugin-sql";
import type { DatabaseConfig, DatabaseValue } from "./types";
import { runMigrations } from "./Migrations";

const SQLITE_PREFIX = "sqlite:";

export class Database {
  private constructor(private readonly connection: SqlDatabase) {}

  static async connect(config: DatabaseConfig): Promise<Database> {
    const location = config.location.trim();

    if (!location || location.includes(":") || location.startsWith("/") || location.startsWith("\\")) {
      throw new Error("Database location must be a relative file name");
    }

    const connection = await SqlDatabase.load(`${SQLITE_PREFIX}${location}`);
    const database = new Database(connection);
    await database.initialize();
    return database;
  }

  async execute(statement: string, values: DatabaseValue[] = []): Promise<void> {
    await this.connection.execute(statement, values);
  }

  async select<T>(statement: string, values: DatabaseValue[] = []): Promise<T> {
    return this.connection.select<T>(statement, values);
  }

  async transaction<T>(operation: () => Promise<T>): Promise<T> {
    await this.execute("BEGIN IMMEDIATE");
    try {
      const result = await operation();
      await this.execute("COMMIT");
      return result;
    } catch (error) {
      await this.execute("ROLLBACK").catch(() => undefined);
      throw error;
    }
  }

  private async initialize(): Promise<void> {
    await this.execute(`
      CREATE TABLE IF NOT EXISTS settings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        key TEXT NOT NULL UNIQUE,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await this.execute(`
      CREATE TABLE IF NOT EXISTS memory (
        id TEXT PRIMARY KEY,
        category TEXT NOT NULL,
        key TEXT NOT NULL,
        content TEXT NOT NULL,
        metadata TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        last_accessed_at TEXT NOT NULL,
        importance REAL NOT NULL DEFAULT 0
      )
    `);
    await this.execute(
      "CREATE INDEX IF NOT EXISTS idx_memory_category ON memory (category)",
    );
    await this.execute(`CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL, start_date TEXT, due_date TEXT, last_active_at TEXT NOT NULL,
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    )`);
    await this.execute(`CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY, project_id TEXT NOT NULL, parent_task_id TEXT,
      title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', status TEXT NOT NULL,
      estimated_hours REAL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
      FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY(parent_task_id) REFERENCES tasks(id) ON DELETE SET NULL
    )`);
    await this.execute(`CREATE TABLE IF NOT EXISTS milestones (
      id TEXT PRIMARY KEY, project_id TEXT NOT NULL, title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '', due_date TEXT, completion_percentage REAL NOT NULL DEFAULT 0,
      completed_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
      FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
    )`);
    await this.execute("CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks(project_id)");
    await this.execute("CREATE INDEX IF NOT EXISTS idx_milestones_project ON milestones(project_id)");
    await runMigrations(this);
  }
}
