import { invoke } from "@tauri-apps/api/core";
import { ApprovalFactory } from "../approval/ApprovalFactory";
import { CodexExecutionService } from "../codex/CodexExecutionService";
import { ProjectIntelligenceFactory } from "../codex/ProjectIntelligenceFactory";
import { MemoryService } from "../memory/MemoryService";
import { ProviderFactory } from "../providers/ProviderFactory";
import { TtsService } from "../tts/TtsService";
import { VoiceFactory } from "../voice/VoiceFactory";
import { DEFAULT_SPEECH_PREFERENCES, type SpeechPreferences } from "../tts/TtsTypes";
import { DiagnosticsService } from "./DiagnosticsService";
import { HealthCheckService } from "./HealthCheckService";
import type { DiagnosticResult, SettingsRuntime, SettingsSnapshot, SystemInformationSnapshot } from "./SettingsTypes";

export class SettingsService {
  private readonly projects = ProjectIntelligenceFactory.create();
  private readonly codex = CodexExecutionService.shared();
  private readonly memory = MemoryService.create("mock");
  private readonly approvals = ApprovalFactory.create();
  private readonly tts = new TtsService();
  private preferences = { ...DEFAULT_SPEECH_PREFERENCES };
  private snapshot: SettingsSnapshot | null = null;
  private chatOverride: "mock" | "deepseek" | null = null;

  constructor(private readonly runtime: SettingsRuntime, private readonly diagnostics = new DiagnosticsService(), private readonly checks = new HealthCheckService()) {}

  async refresh(): Promise<SettingsSnapshot> {
    const chatProvider = this.chatOverride ?? this.runtime.getChatProvider();
    const whisper = VoiceFactory.createSpeechToTextProvider("whisper-cpp");
    const [chatHealthy, stt, whisperHealth, ttsHealthy, voices, codex, root, repository, scan, memoryHealthy, memoryItems, approvals, sqlite, system] = await Promise.all([
      ProviderFactory.create(chatProvider).health().catch(() => false), this.runtime.getSttHealth().catch(() => null), whisper.healthDetails?.() ?? Promise.reject(), this.tts.health().catch(() => false), this.tts.getVoices().catch(() => []),
      this.codex.health().catch(() => null), this.projects.getProjectRoot().catch(() => null), this.projects.getRepositoryStatus().catch(() => null),
      this.projects.scanProject().catch(() => null), this.memory.health().catch(() => false), this.memory.search({ limit: 1000 }).catch(() => []), this.approvals.refresh().catch(() => []), this.checks.sqlite(),
      invoke<SystemInformationSnapshot>("system_information").catch(() => null),
    ]);
    const now = new Date().toISOString();
    const diagnosticInputs: Array<Promise<DiagnosticResult> | DiagnosticResult> = [
      this.diagnostics.check("DeepSeek", () => ProviderFactory.create("deepseek").health()),
      { id: "whisper", name: "Whisper", status: whisperHealth.healthy ? "PASS" : "ERROR", detail: whisperHealth.message, checkedAt: now },
      this.diagnostics.check("Windows Speech", () => this.tts.health()),
      this.diagnostics.check("Codex", async () => Boolean(codex?.available)), sqlite,
      this.diagnostics.check("Memory", () => this.memory.health()),
      { id: "voice", name: "Voice", status: stt?.healthy ? "PASS" : "ERROR", detail: stt?.message ?? "Speech recognition health check failed safely", checkedAt: now },
      { id: "approval", name: "Approval", status: "PASS", detail: `${approvals.length} records available`, checkedAt: now },
      { id: "project", name: "Project", status: root ? "PASS" : "WARNING", detail: root ? "Project root approved" : "Project root not approved", checkedAt: now },
    ];
    const diagnostics = await Promise.all(diagnosticInputs);
    this.snapshot = {
      chat: { active: chatProvider, available: ["mock", "deepseek"], model: chatProvider === "deepseek" ? "deepseek-chat" : "mock", health: DiagnosticsService.fromBoolean(chatHealthy), lastCheck: now },
      voice: { active: this.runtime.getSttProvider(), available: ["mock-stt", "whisper-cpp"], health: stt, whisperHealth },
      tts: { provider: "windows-speech", health: DiagnosticsService.fromBoolean(ttsHealthy), preferences: { ...this.preferences }, voices },
      codex: { available: Boolean(codex?.available), version: codex?.version ?? null, model: "Codex CLI configured default", health: DiagnosticsService.fromBoolean(codex?.available ?? null), approvedRoot: Boolean(codex?.projectRootApproved), lastExecution: this.codex.getSnapshot().output?.completedAt ?? null },
      project: { root: root?.canonicalPath ?? null, rootDisplay: root ? displayPath(root.canonicalPath) : null, repository: repository?.isGitRepository ? (repository.workingTreeClean ? "Clean" : "Changes present") : "Not available", branch: repository?.branch ?? null, scanStatus: scan ? "PASS" : "WARNING", lastScan: scan ? now : null },
      memory: { provider: "mock", health: DiagnosticsService.fromBoolean(memoryHealthy), entryCount: memoryItems.length, lastUpdate: last(memoryItems.map((item) => item.item.updatedAt).sort()) },
      approval: { health: "PASS", pending: approvals.filter((item) => item.status === "pending").length }, diagnostics, system, refreshedAt: now,
    };
    return this.snapshot;
  }

  setChatProvider(value: "mock" | "deepseek") { this.chatOverride = value; this.runtime.setChatProvider(value); }
  setSttProvider(value: "mock-stt" | "whisper-cpp") { return this.runtime.setSttProvider(value); }
  setTtsPreferences(value: Partial<SpeechPreferences>) { this.preferences = { ...this.preferences, ...value }; this.tts.setPreferences(value); this.runtime.setTtsPreferences(value); }
  testTts() { return this.tts.speak("你好，我是憐星。普通話語音播放正常。"); }
  async approveRoot(path: string) { await this.projects.setProjectRoot(path.trim()); return this.refresh(); }
  async clearRoot() { await this.projects.clearProjectRoot(); return this.refresh(); }
  async clearMockMemory() { await this.memory.clear(); return this.refresh(); }
  dispose() { this.tts.dispose(); }
}

function last(values: string[]): string | null { return values.length ? values[values.length - 1] : null; }

function displayPath(path: string): string {
  const normalized = path.replace(/\//g, "\\");
  const parts = normalized.split("\\").filter(Boolean);
  if (parts.length <= 2) return normalized;
  return `...\\${parts.slice(-2).join("\\")}`;
}
