import type {
  ToolArguments,
  ToolCategory,
  ToolExecutionContext,
  ToolParameter,
  ToolPermission,
} from "./ToolTypes";
import type { ToolResult } from "./ToolResult";

export interface Tool<TArgs extends ToolArguments = ToolArguments, TData = unknown> {
  id: string;
  name: string;
  description: string;
  category: ToolCategory;
  parameters: readonly ToolParameter[];
  permissions: readonly ToolPermission[];
  execute(args: TArgs, context: ToolExecutionContext): Promise<ToolResult<TData>>;
  health(): Promise<boolean>;
}
