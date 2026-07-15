import { DatabaseProvider } from "./DatabaseProvider";
import { SettingsRepository } from "./repositories/SettingsRepository";
import { MemoryRepository } from "./repositories/MemoryRepository";
import { ProjectRepository } from "./repositories/ProjectRepository";
import { TaskRepository } from "./repositories/TaskRepository";
import { MilestoneRepository } from "./repositories/MilestoneRepository";

export class RepositoryFactory {
  static async createSettingsRepository(
    provider: DatabaseProvider = DatabaseProvider.getInstance(),
  ): Promise<SettingsRepository> {
    const database = await provider.getDatabase();
    return new SettingsRepository(database);
  }

  static async createMemoryRepository(
    provider: DatabaseProvider = DatabaseProvider.getInstance(),
  ): Promise<MemoryRepository> {
    const database = await provider.getDatabase();
    return new MemoryRepository(database);
  }

  static async createProjectRepositories(provider: DatabaseProvider = DatabaseProvider.getInstance()) {
    const database = await provider.getDatabase();
    return {
      projects: new ProjectRepository(database),
      tasks: new TaskRepository(database),
      milestones: new MilestoneRepository(database),
    };
  }
}
