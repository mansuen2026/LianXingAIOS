import { useMemo, useState } from "react";
import { ToolFactory } from "./ToolFactory";
import type { Tool } from "./Tool";
import type { ToolResult } from "./ToolResult";
import type { ToolExecutionRecord, ToolRequest } from "./ToolTypes";

export interface ToolHealthState {
  [toolId: string]: boolean | null;
}

export function useTools() {
  const router = useMemo(() => ToolFactory.createRouter(), []);
  const tools = useMemo(() => router.listTools(), [router]);
  const [health, setHealth] = useState<ToolHealthState>({});
  const [history, setHistory] = useState<readonly ToolExecutionRecord[]>([]);
  const [lastResult, setLastResult] = useState<ToolResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);

  const refreshHealth = async () => {
    const entries = await Promise.all(
      tools.map(async (tool) => [tool.id, await safeHealth(tool)] as const),
    );
    setHealth(Object.fromEntries(entries));
  };

  const execute = async (request: ToolRequest) => {
    const tool = tools.find((item) => item.id === request.toolId);
    setIsRunning(true);
    try {
      const result = await router.execute(request);
      setLastResult(result);
      setHistory((records) => [
        {
          id: crypto.randomUUID(),
          toolId: request.toolId,
          toolName: tool?.name ?? request.toolId,
          requestedAt: new Date().toISOString(),
          result,
        },
        ...records,
      ].slice(0, 8));
      return result;
    } finally {
      setIsRunning(false);
    }
  };

  return {
    tools,
    health,
    history,
    lastResult,
    isRunning,
    refreshHealth,
    execute,
  };
}

async function safeHealth(tool: Tool): Promise<boolean> {
  try {
    return await tool.health();
  } catch {
    return false;
  }
}
