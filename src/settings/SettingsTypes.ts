import type { SpeechPreferences, SpeechVoice } from "../tts/TtsTypes";
import type { SpeechToTextHealth, SpeechToTextProviderName } from "../voice/SpeechToTextProvider";
import type { ProviderName } from "../providers/types";

export type HealthStatus = "PASS" | "WARNING" | "ERROR" | "UNKNOWN";
export type SettingsErrorCode = "SETTINGS_ERROR" | "HEALTH_CHECK_FAILED" | "PROVIDER_UNAVAILABLE" | "INVALID_CONFIGURATION" | "PROJECT_NOT_APPROVED" | "WHISPER_EXECUTABLE_NOT_FOUND" | "WHISPER_MODEL_NOT_FOUND" | "FFMPEG_NOT_FOUND" | "UNKNOWN_SETTINGS_ERROR";
export interface SettingsError { code: SettingsErrorCode; safeMessage: string; }
export interface DiagnosticResult { id: string; name: string; status: HealthStatus; detail: string; checkedAt: string; }
export interface SystemInformationSnapshot { applicationVersion: string; backendVersion: string; platform: string; tauriVersion: string; nodeVersion: string | null; }
export interface SettingsSnapshot {
  chat: { active: ProviderName; available: readonly ProviderName[]; model: string; health: HealthStatus; lastCheck: string | null };
  voice: { active: SpeechToTextProviderName; available: readonly SpeechToTextProviderName[]; health: SpeechToTextHealth | null; whisperHealth: SpeechToTextHealth | null };
  tts: { provider: "windows-speech"; health: HealthStatus; preferences: SpeechPreferences; voices: SpeechVoice[] };
  codex: { available: boolean; version: string | null; model: string; health: HealthStatus; approvedRoot: boolean; lastExecution: string | null };
  project: { root: string | null; rootDisplay: string | null; repository: string; branch: string | null; scanStatus: HealthStatus; lastScan: string | null };
  memory: { provider: "mock"; health: HealthStatus; entryCount: number; lastUpdate: string | null };
  approval: { health: HealthStatus; pending: number };
  diagnostics: DiagnosticResult[];
  system: SystemInformationSnapshot | null;
  refreshedAt: string | null;
}
export interface SettingsRuntime {
  getChatProvider(): ProviderName;
  setChatProvider(value: ProviderName): void;
  getSttProvider(): SpeechToTextProviderName;
  setSttProvider(value: SpeechToTextProviderName): Promise<void>;
  getSttHealth(): Promise<SpeechToTextHealth>;
  setTtsPreferences(value: Partial<SpeechPreferences>): void;
  testTts(text: string): Promise<void>;
}
