import type { ToolRegistry } from "./ToolRegistry";
import type { ToolExecutor } from "./ToolExecutor";
import type { ToolPolicy } from "./ToolPolicy";
import { createToolResult, type ToolResult } from "./ToolResult";
import type { ToolArguments, ToolRequest } from "./ToolTypes";

export class ToolRouter {
  constructor(
    private readonly registry: ToolRegistry,
    private readonly policy: ToolPolicy,
    private readonly executor: ToolExecutor,
  ) {}

  listTools() {
    return this.registry.list();
  }

  async execute(request: ToolRequest): Promise<ToolResult> {
    const startedAt = performance.now();
    const tool = this.registry.resolve(request.toolId);
    if (!tool) {
      return createToolResult("unsupported", "The requested tool is not registered.", null, 0);
    }

    const args = request.arguments ?? {};
    const validation = this.validateParameters(tool.parameters, args);
    if (!validation.allowed) {
      return createToolResult("failure", validation.message, null, performance.now() - startedAt);
    }

    const policy = this.policy.canExecute(tool, args, Boolean(request.userConfirmed));
    if (!policy.allowed) {
      return createToolResult("permission_denied", policy.message, null, performance.now() - startedAt);
    }

    return this.executor.execute(tool, args);
  }

  private validateParameters(
    parameters: ReturnType<ToolRouter["listTools"]>[number]["parameters"],
    args: ToolArguments,
  ): { allowed: boolean; message: string } {
    for (const parameter of parameters) {
      const value = args[parameter.name];
      if (parameter.required && value === undefined) {
        return { allowed: false, message: `Missing required parameter: ${parameter.name}` };
      }
      if (value !== undefined && !this.matchesType(value, parameter.type)) {
        return { allowed: false, message: `Invalid parameter type: ${parameter.name}` };
      }
    }
    return { allowed: true, message: "Parameters valid" };
  }

  private matchesType(value: unknown, type: string): boolean {
    if (type === "array") return Array.isArray(value);
    if (type === "object") return typeof value === "object" && value !== null && !Array.isArray(value);
    return typeof value === type;
  }
}
