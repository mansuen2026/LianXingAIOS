import { RepositoryFactory } from "../database/RepositoryFactory";
import type { DiagnosticResult } from "./SettingsTypes";
import { DiagnosticsService } from "./DiagnosticsService";

export class HealthCheckService {
  constructor(private readonly diagnostics = new DiagnosticsService()) {}
  sqlite(): Promise<DiagnosticResult> {
    return this.diagnostics.check("SQLite", async () => { const repository = await RepositoryFactory.createSettingsRepository(); await repository.exists("__settings_health__"); return true; });
  }
}
