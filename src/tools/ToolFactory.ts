import { ProjectIntelligenceFactory } from "../codex/ProjectIntelligenceFactory";
import type { ProjectScan, RepositoryStatus, TaskSummary } from "../codex/ProjectIntelligenceTypes";
import { RepositoryFactory } from "../database/RepositoryFactory";
import { MemoryService } from "../memory/MemoryService";
import { MemoryType, type MemorySearchResult } from "../memory/MemoryTypes";
import type { Tool } from "./Tool";
import { ToolExecutor } from "./ToolExecutor";
import { ToolPolicy } from "./ToolPolicy";
import { ToolRegistry } from "./ToolRegistry";
import { ToolRouter } from "./ToolRouter";
import { createToolResult, type ToolResult } from "./ToolResult";
import type { ToolArguments } from "./ToolTypes";

const projectIntelligence = ProjectIntelligenceFactory.create();
const memory = MemoryService.create();

export class ToolFactory {
  static createRegistry(): ToolRegistry {
    const registry = new ToolRegistry();
    createBuiltInTools().forEach((tool) => registry.register(tool));
    return registry;
  }

  static createRouter(registry = ToolFactory.createRegistry()): ToolRouter {
    return new ToolRouter(registry, new ToolPolicy(), new ToolExecutor());
  }
}

function createBuiltInTools(): readonly Tool[] {
  return [
    createProjectScannerTool(),
    createMemorySearchTool(),
    createProjectHealthTool(),
    createTaskSummaryTool(),
    createRepositoryStatusTool(),
    createSettingsReaderTool(),
    createConversationSummaryTool(),
  ];
}

function createConversationSummaryTool(): Tool<ToolArguments, { summary: string; messageCount: number }> {
  return {
    id: "conversation.summary",
    name: "Conversation Summary",
    description: "Creates a deterministic local summary of supplied conversation messages.",
    category: "conversation",
    permissions: ["read"],
    parameters: [
      { name: "messages", type: "array", required: true, description: "Conversation messages to summarize." },
    ],
    async execute(args, context) {
      const messages = Array.isArray(args.messages) ? args.messages : [];
      const lines = messages.flatMap((message) => {
        if (!message || typeof message !== "object") return [];
        const record = message as Record<string, unknown>;
        const content = typeof record.content === "string" ? record.content.trim() : "";
        if (!content) return [];
        const role = record.role === "user" ? "User" : record.role === "assistant" ? "Assistant" : "System";
        return [`${role}: ${content}`];
      });
      const data = {
        summary: lines.length > 0 ? lines.join("\n") : "No conversation messages were supplied.",
        messageCount: lines.length,
      };
      return createToolResult("success", "Conversation summary completed.", data, performance.now() - context.startedAt);
    },
    async health() { return true; },
  };
}

function createProjectScannerTool(): Tool<ToolArguments, ProjectScan> {
  return {
    id: "project.scanner",
    name: "Project Scanner",
    description: "Reads bounded metadata for the approved project root.",
    category: "project",
    permissions: ["read"],
    parameters: [],
    async execute(_, context) {
      const data = await projectIntelligence.scanProject();
      return createToolResult("success", "Project scan completed.", data, performance.now() - context.startedAt);
    },
    async health() {
      return hasApprovedProjectRoot();
    },
  };
}

function createTaskSummaryTool(): Tool<ToolArguments, TaskSummary> {
  return {
    id: "task.summary",
    name: "Task Summary",
    description: "Parses approved planning documents for deterministic task status.",
    category: "project",
    permissions: ["read"],
    parameters: [],
    async execute(_, context) {
      const data = await projectIntelligence.getTaskSummary();
      return createToolResult("success", "Task summary generated.", data, performance.now() - context.startedAt);
    },
    async health() {
      return hasApprovedProjectRoot();
    },
  };
}

function createRepositoryStatusTool(): Tool<ToolArguments, RepositoryStatus> {
  return {
    id: "repository.status",
    name: "Repository Status",
    description: "Reads Git status for the approved project root through fixed read-only operations.",
    category: "repository",
    permissions: ["read"],
    parameters: [],
    async execute(_, context) {
      const data = await projectIntelligence.getRepositoryStatus();
      return createToolResult("success", "Repository status read.", data, performance.now() - context.startedAt);
    },
    async health() {
      const rootAvailable = await hasApprovedProjectRoot();
      if (!rootAvailable) return false;
      const status = await projectIntelligence.getRepositoryStatus();
      return status.isGitRepository;
    },
  };
}

function createProjectHealthTool(): Tool<ToolArguments, { health: string; findings: string[] }> {
  return {
    id: "project.health",
    name: "Project Health",
    description: "Generates deterministic health findings from project scan, task summary, and repository status.",
    category: "project",
    permissions: ["read"],
    parameters: [],
    async execute(_, context) {
      const [scan, tasks, repository] = await Promise.all([
        projectIntelligence.scanProject(),
        projectIntelligence.getTaskSummary(),
        projectIntelligence.getRepositoryStatus(),
      ]);
      const data = buildProjectHealth(scan, tasks, repository);
      return createToolResult("success", "Project health generated.", data, performance.now() - context.startedAt);
    },
    async health() {
      return hasApprovedProjectRoot();
    },
  };
}

function createMemorySearchTool(): Tool<ToolArguments, MemorySearchResult[]> {
  return {
    id: "memory.search",
    name: "Memory Search",
    description: "Searches the local memory provider.",
    category: "memory",
    permissions: ["read"],
    parameters: [
      { name: "query", type: "string", required: false, description: "Text to search for." },
      { name: "type", type: "string", required: false, description: "Optional memory category." },
    ],
    async execute(args, context) {
      const data = await memory.search({
        text: typeof args.query === "string" ? args.query : undefined,
        type: toMemoryType(args.type),
      });
      return createToolResult("success", "Memory search completed.", data, performance.now() - context.startedAt);
    },
    health() {
      return memory.health();
    },
  };
}

function createSettingsReaderTool(): Tool<ToolArguments, { key: string; value: string | null }> {
  return {
    id: "settings.reader",
    name: "Settings Reader",
    description: "Reads one non-secret local setting by key.",
    category: "settings",
    permissions: ["read"],
    parameters: [
      { name: "key", type: "string", required: true, description: "The setting key to read." },
    ],
    async execute(args, context) {
      const key = String(args.key ?? "").trim();
      if (!key || isSensitiveKey(key)) {
        return createToolResult<{ key: string; value: string | null }>(
          "permission_denied",
          "Sensitive settings are not readable through tools.",
          null,
          performance.now() - context.startedAt,
        );
      }
      const repository = await RepositoryFactory.createSettingsRepository();
      const value = await repository.get(key);
      return createToolResult("success", "Setting read completed.", { key, value }, performance.now() - context.startedAt);
    },
    async health() {
      try {
        await RepositoryFactory.createSettingsRepository();
        return true;
      } catch {
        return false;
      }
    },
  };
}

async function hasApprovedProjectRoot(): Promise<boolean> {
  try {
    await projectIntelligence.getProjectRoot();
    return true;
  } catch {
    return false;
  }
}

function buildProjectHealth(
  scan: ProjectScan,
  tasks: TaskSummary,
  repository: RepositoryStatus,
): { health: string; findings: string[] } {
  const findings: string[] = [];
  if (!repository.workingTreeClean) findings.push("Working tree has local changes.");
  if (tasks.taskStatus === "NOT_FOUND") findings.push("No current task was identified.");
  if (tasks.blockedTasks.length > 0) findings.push("Blocked tasks are present.");
  if (scan.documentationFiles.length === 0) findings.push("No documentation files were detected.");
  scan.warnings.concat(tasks.warnings, repository.warnings).forEach((warning) => findings.push(warning));

  if (findings.some((finding) => finding.toLowerCase().includes("architecture"))) {
    return { health: "critical", findings };
  }
  if (findings.length > 0) return { health: "warning", findings };
  return { health: "good", findings: ["No deterministic health warnings were detected."] };
}

function isSensitiveKey(key: string): boolean {
  return /(secret|token|password|credential|api[_-]?key|private)/i.test(key);
}

function toMemoryType(value: unknown): MemoryType | undefined {
  if (typeof value !== "string") return undefined;
  return Object.values(MemoryType).includes(value as MemoryType) ? value as MemoryType : undefined;
}
