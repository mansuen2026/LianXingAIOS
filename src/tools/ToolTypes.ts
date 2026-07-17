import type { ToolResult } from "./ToolResult";

export type ToolCategory =
  | "project"
  | "memory"
  | "repository"
  | "system"
  | "conversation"
  | "settings"
  | (string & {});

export type ToolPermission = "read" | "write" | "execute" | "dangerous";

export type ToolParameterType = "string" | "number" | "boolean" | "object" | "array";

export interface ToolParameter {
  name: string;
  type: ToolParameterType;
  required: boolean;
  description: string;
}

export type ToolArguments = Record<string, unknown>;

export interface ToolRequest {
  toolId: string;
  arguments?: ToolArguments;
  userConfirmed?: boolean;
}

export interface ToolExecutionContext {
  requestId: string;
  startedAt: number;
}

export interface ToolExecutionRecord {
  id: string;
  toolId: string;
  toolName: string;
  requestedAt: string;
  result: ToolResult;
}
