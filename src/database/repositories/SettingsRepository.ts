import type { Database } from "../Database";
import type { Repository } from "../Repository";
import type { SettingRecord } from "../types";

export class SettingsRepository implements Repository<string> {
  constructor(private readonly database: Database) {}

  async get(key: string): Promise<string | null> {
    const rows = await this.database.select<SettingRecord[]>(
      "SELECT id, key, value, updated_at FROM settings WHERE key = $1 LIMIT 1",
      [key],
    );

    return rows[0]?.value ?? null;
  }

  async set(key: string, value: string): Promise<void> {
    await this.database.execute(
      `INSERT INTO settings (key, value, updated_at)
       VALUES ($1, $2, CURRENT_TIMESTAMP)
       ON CONFLICT(key) DO UPDATE SET
         value = excluded.value,
         updated_at = CURRENT_TIMESTAMP`,
      [key, value],
    );
  }

  async remove(key: string): Promise<void> {
    await this.database.execute("DELETE FROM settings WHERE key = $1", [key]);
  }

  async exists(key: string): Promise<boolean> {
    const rows = await this.database.select<Array<{ count: number }>>(
      "SELECT COUNT(*) AS count FROM settings WHERE key = $1",
      [key],
    );

    return (rows[0]?.count ?? 0) > 0;
  }
}
