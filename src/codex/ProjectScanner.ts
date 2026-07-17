import { invoke } from "@tauri-apps/api/core";
import { normalizeProjectError } from "./ProjectAccessClient";
import type { ProjectScan } from "./ProjectIntelligenceTypes";

export class ProjectScanner {
  scan(): Promise<ProjectScan> {
    return invoke<ProjectScan>("project_scan").catch(normalizeProjectError);
  }
}
