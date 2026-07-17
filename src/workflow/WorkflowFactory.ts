import { ToolFactory } from "../tools/ToolFactory";
import { WorkflowEngine } from "./WorkflowEngine";
import { WorkflowExecutor } from "./WorkflowExecutor";
import { WorkflowRegistry } from "./WorkflowRegistry";
import type { WorkflowDefinition, WorkflowStepDefinition } from "./WorkflowTypes";

const STEP_TIMEOUT_MS = 30_000;

export class WorkflowFactory {
  static createRegistry(): WorkflowRegistry {
    const registry = new WorkflowRegistry();
    builtInWorkflows().forEach((workflow) => registry.register(workflow));
    return registry;
  }
  static create(): WorkflowEngine {
    return new WorkflowEngine(WorkflowFactory.createRegistry(), new WorkflowExecutor(ToolFactory.createRouter()));
  }
}

function builtInWorkflows(): readonly WorkflowDefinition[] {
  return [
    workflow("project-scan", "Project Scan", "Read bounded metadata for the approved project.", step("scan", "Scan project", "project.scanner", {}, ["projectScan"])),
    workflow("project-health-review", "Project Health Review", "Review deterministic local project health.", step("health", "Review project health", "project.health", {}, ["projectHealth"])),
    workflow("task-summary", "Task Summary", "Read the current planning-document summary.", step("tasks", "Summarize tasks", "task.summary", {}, ["taskSummary"])),
    workflow("memory-lookup", "Memory Lookup", "Search local memory using supplied workflow input.", step("memory", "Search memory", "memory.search", { query: "$context.query", type: "$context.memoryType" }, ["memoryResults"])),
    workflow("conversation-summary", "Conversation Summary", "Create a deterministic summary of supplied conversation messages.", step("conversation", "Summarize conversation", "conversation.summary", { messages: "$context.messages" }, ["conversationSummary"])),
  ];
}

function workflow(id: string, name: string, description: string, ...steps: WorkflowStepDefinition[]): WorkflowDefinition {
  return { id, name, description, steps };
}
function step(id: string, title: string, tool: string, inputs: Record<string, unknown>, outputs: readonly string[]): WorkflowStepDefinition {
  return { id, title, type: "tool", tool, inputs, outputs, timeout: STEP_TIMEOUT_MS, retry: { attempts: 1, delayMs: 250 }, status: "pending" };
}
