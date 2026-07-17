import type { DiagnosticResult, HealthStatus } from "./SettingsTypes";

export class DiagnosticsService {
  async check(name: string, operation: () => Promise<boolean>, warning = "Unavailable"): Promise<DiagnosticResult> {
    const checkedAt = new Date().toISOString();
    try {
      const healthy = await operation();
      return { id: name.toLowerCase().replace(/\s+/g, "-"), name, status: healthy ? "PASS" : "WARNING", detail: healthy ? "Available" : warning, checkedAt };
    } catch {
      return { id: name.toLowerCase().replace(/\s+/g, "-"), name, status: "ERROR", detail: "Health check failed safely", checkedAt };
    }
  }
  static fromBoolean(value: boolean | null): HealthStatus { return value === null ? "UNKNOWN" : value ? "PASS" : "WARNING"; }
}
