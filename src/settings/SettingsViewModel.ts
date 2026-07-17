import type { SettingsSnapshot } from "./SettingsTypes";
export class SettingsViewModel {
  filter(snapshot: SettingsSnapshot, query: string): SettingsSnapshot {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return snapshot;
    return { ...snapshot, diagnostics: snapshot.diagnostics.filter((item) => `${item.name} ${item.detail}`.toLowerCase().includes(normalized)) };
  }
}
