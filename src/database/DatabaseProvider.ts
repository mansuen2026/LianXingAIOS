import { Database } from "./Database";
import type { DatabaseConfig } from "./types";

const DEFAULT_CONFIG: DatabaseConfig = {
  location: "lianxing.db",
};

export class DatabaseProvider {
  private static instance: DatabaseProvider | null = null;
  private connection: Promise<Database> | null = null;

  private constructor(private readonly config: DatabaseConfig) {}

  static getInstance(config: DatabaseConfig = DEFAULT_CONFIG): DatabaseProvider {
    if (!DatabaseProvider.instance) {
      DatabaseProvider.instance = new DatabaseProvider(config);
    }

    return DatabaseProvider.instance;
  }

  getDatabase(): Promise<Database> {
    if (!this.connection) {
      this.connection = Database.connect(this.config).catch((error: unknown) => {
        this.connection = null;
        throw error;
      });
    }

    return this.connection;
  }
}
