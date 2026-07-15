import type { MilestoneRepository } from "../database/repositories/MilestoneRepository";
import type { ProjectRepository } from "../database/repositories/ProjectRepository";
import type { TaskRepository } from "../database/repositories/TaskRepository";
import type { Project, ProjectMilestone, ProjectTask } from "./ProjectTypes";

export interface ProjectRepositories {
  projects: ProjectRepository;
  tasks: TaskRepository;
  milestones: MilestoneRepository;
}

export class ProjectService {
  constructor(private readonly repositories: Promise<ProjectRepositories>) {}
  async saveProject(project: Project): Promise<void> { await (await this.repositories).projects.save(project); }
  async loadProject(id: string): Promise<Project | null> { return (await this.repositories).projects.load(id); }
  async listProjects(): Promise<Project[]> { return (await this.repositories).projects.list(); }
  async deleteProject(id: string): Promise<void> { await (await this.repositories).projects.delete(id); }
  async saveTask(task: ProjectTask): Promise<void> { await (await this.repositories).tasks.save(task); }
  async loadTask(id: string): Promise<ProjectTask | null> { return (await this.repositories).tasks.load(id); }
  async listTasks(projectId: string): Promise<ProjectTask[]> { return (await this.repositories).tasks.listByProject(projectId); }
  async deleteTask(id: string): Promise<void> { await (await this.repositories).tasks.delete(id); }
  async saveMilestone(item: ProjectMilestone): Promise<void> { await (await this.repositories).milestones.save(item); }
  async loadMilestone(id: string): Promise<ProjectMilestone | null> { return (await this.repositories).milestones.load(id); }
  async listMilestones(projectId: string): Promise<ProjectMilestone[]> { return (await this.repositories).milestones.listByProject(projectId); }
  async deleteMilestone(id: string): Promise<void> { await (await this.repositories).milestones.delete(id); }
}
