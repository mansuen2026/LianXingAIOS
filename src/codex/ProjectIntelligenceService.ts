import { ProjectAccessClient } from "./ProjectAccessClient";
import type { ApprovedProjectRoot, ProjectIntelligenceSnapshot, ProjectScan, RepositoryStatus, TaskSummary } from "./ProjectIntelligenceTypes";
import { ProjectScanner } from "./ProjectScanner";
import { RepositoryStatusReader } from "./RepositoryStatusReader";
import { TaskDocumentAnalyzer } from "./TaskDocumentAnalyzer";

export class ProjectIntelligenceService {
  constructor(
    private readonly access: ProjectAccessClient,
    private readonly scanner: ProjectScanner,
    private readonly tasks: TaskDocumentAnalyzer,
    private readonly repository: RepositoryStatusReader,
  ) {}
  setProjectRoot(path: string): Promise<ApprovedProjectRoot> { return this.access.setRoot(path); }
  getProjectRoot(): Promise<ApprovedProjectRoot> { return this.access.getRoot(); }
  clearProjectRoot(): Promise<void> { return this.access.clearRoot(); }
  scanProject(): Promise<ProjectScan> { return this.scanner.scan(); }
  getTaskSummary(): Promise<TaskSummary> { return this.tasks.analyze(); }
  getRepositoryStatus(): Promise<RepositoryStatus> { return this.repository.read(); }
  async getProjectSnapshot(): Promise<ProjectIntelligenceSnapshot> {
    const root = await this.getProjectRoot();
    const [scan, taskSummary, repositoryStatus] = await Promise.all([
      this.scanProject(), this.getTaskSummary(), this.getRepositoryStatus(),
    ]);
    return { root, scan, taskSummary, repositoryStatus };
  }
}
