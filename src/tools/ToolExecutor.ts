import type { Tool } from "./Tool";
import { createToolResult, normalizeToolError, type ToolResult } from "./ToolResult";
import type { ToolArguments } from "./ToolTypes";

const DEFAULT_TOOL_TIMEOUT_MS = 30_000;

export class ToolExecutor {
  constructor(private readonly timeoutMs = DEFAULT_TOOL_TIMEOUT_MS) {}

  async execute(tool: Tool, args: ToolArguments): Promise<ToolResult> {
    const startedAt = performance.now();
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const result = await Promise.race([
        tool.execute(args, {
          requestId: crypto.randomUUID(),
          startedAt,
        }),
        new Promise<ToolResult>((resolve) => {
          timeout = setTimeout(() => {
            resolve(createToolResult("timeout", "The tool request timed out.", null, performance.now() - startedAt));
          }, this.timeoutMs);
        }),
      ]);
      return { ...result, duration: result.duration || performance.now() - startedAt };
    } catch (error) {
      return createToolResult("failure", normalizeToolError(error), null, performance.now() - startedAt);
    } finally {
      if (timeout) clearTimeout(timeout);
    }
  }
}
