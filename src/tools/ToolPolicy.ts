import type { Tool } from "./Tool";
import type { ToolArguments, ToolPermission } from "./ToolTypes";

const DENIED_PERMISSIONS: readonly ToolPermission[] = ["dangerous"];

export interface ToolPolicyDecision {
  allowed: boolean;
  message: string;
}

export class ToolPolicy {
  canExecute(tool: Tool, args: ToolArguments, userConfirmed = false): ToolPolicyDecision {
    void args;
    if (tool.permissions.some((permission) => DENIED_PERMISSIONS.includes(permission))) {
      return { allowed: false, message: "Dangerous tools are not available." };
    }
    if (tool.permissions.includes("write") && !userConfirmed) {
      return { allowed: false, message: "Write tools require explicit user confirmation." };
    }
    if (tool.permissions.includes("execute")) {
      return { allowed: false, message: "Execute tools are not implemented in this release." };
    }
    return { allowed: true, message: "Allowed" };
  }
}
