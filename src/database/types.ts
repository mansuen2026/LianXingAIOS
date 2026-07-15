export interface DatabaseConfig {
  location: string;
}

export interface SettingRecord {
  id: number;
  key: string;
  value: string;
  updated_at: string;
}

export type DatabaseValue = string | number | boolean | null;
