import { invoke } from "@tauri-apps/api/core";
import { normalizeProjectError } from "./ProjectAccessClient";
import type { TaskSummary } from "./ProjectIntelligenceTypes";

export class TaskDocumentAnalyzer {
  analyze(): Promise<TaskSummary> {
    return invoke<TaskSummary>("project_task_summary").catch(normalizeProjectError);
  }
}
