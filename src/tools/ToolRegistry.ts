import type { Tool } from "./Tool";

export class ToolRegistry {
  private readonly tools = new Map<string, Tool>();

  register(tool: Tool): void {
    if (this.tools.has(tool.id)) throw new Error(`Tool already registered: ${tool.id}`);
    this.tools.set(tool.id, tool);
  }

  resolve(id: string): Tool | null {
    return this.tools.get(id) ?? null;
  }

  list(): readonly Tool[] {
    return Array.from(this.tools.values()).sort((left, right) => left.name.localeCompare(right.name));
  }
}
