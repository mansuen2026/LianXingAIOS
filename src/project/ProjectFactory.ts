import { RepositoryFactory } from "../database/RepositoryFactory";
import { ProjectManager } from "./ProjectManager";
import { ProjectService } from "./ProjectService";

export class ProjectFactory {
  static create(): ProjectManager {
    return new ProjectManager(new ProjectService(RepositoryFactory.createProjectRepositories()));
  }
}
