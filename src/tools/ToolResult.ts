export type ToolResultStatus =
  | "success"
  | "failure"
  | "cancelled"
  | "permission_denied"
  | "timeout"
  | "unsupported";

export interface ToolResult<TData = unknown> {
  status: ToolResultStatus;
  message: string;
  data: TData | null;
  duration: number;
}

export function createToolResult<TData>(
  status: ToolResultStatus,
  message: string,
  data: TData | null,
  duration: number,
): ToolResult<TData> {
  return { status, message, data, duration };
}

export function normalizeToolError(error: unknown): string {
  if (error instanceof Error && error.message.trim()) return error.message;
  return "The tool could not complete the request.";
}
