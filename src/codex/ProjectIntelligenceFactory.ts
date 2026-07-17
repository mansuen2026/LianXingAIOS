import { ProjectAccessClient } from "./ProjectAccessClient";
import { ProjectIntelligenceService } from "./ProjectIntelligenceService";
import { ProjectScanner } from "./ProjectScanner";
import { RepositoryStatusReader } from "./RepositoryStatusReader";
import { TaskDocumentAnalyzer } from "./TaskDocumentAnalyzer";

export class ProjectIntelligenceFactory {
  static create(): ProjectIntelligenceService {
    return new ProjectIntelligenceService(
      new ProjectAccessClient(), new ProjectScanner(),
      new TaskDocumentAnalyzer(), new RepositoryStatusReader(),
    );
  }
}
