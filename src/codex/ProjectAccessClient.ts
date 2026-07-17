import { invoke } from "@tauri-apps/api/core";
import type { ApprovedProjectRoot, ProjectIntelligenceError } from "./ProjectIntelligenceTypes";

export class ProjectAccessClient {
  setRoot(path: string): Promise<ApprovedProjectRoot> {
    return invoke<ApprovedProjectRoot>("project_access_set_root", { path }).catch(normalizeProjectError);
  }
  getRoot(): Promise<ApprovedProjectRoot> {
    return invoke<ApprovedProjectRoot>("project_access_get_root").catch(normalizeProjectError);
  }
  clearRoot(): Promise<void> {
    return invoke<void>("project_access_clear_root").catch(normalizeProjectError);
  }
}

export function normalizeProjectError(error: unknown): never {
  if (isProjectError(error)) throw error;
  throw {
    code: "UNKNOWN_PROJECT_INTELLIGENCE_ERROR",
    safeMessage: "Project intelligence could not complete the request.",
  } satisfies ProjectIntelligenceError;
}

export function isProjectError(error: unknown): error is ProjectIntelligenceError {
  return Boolean(error && typeof error === "object" && "code" in error &&
    typeof error.code === "string" && "safeMessage" in error && typeof error.safeMessage === "string");
}
