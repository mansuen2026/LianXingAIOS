import { invoke } from "@tauri-apps/api/core";
import { normalizeProjectError } from "./ProjectAccessClient";
import type { RepositoryStatus } from "./ProjectIntelligenceTypes";

export class RepositoryStatusReader {
  read(): Promise<RepositoryStatus> {
    return invoke<RepositoryStatus>("project_repository_status").catch(normalizeProjectError);
  }
}
