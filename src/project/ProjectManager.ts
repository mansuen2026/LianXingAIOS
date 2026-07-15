import type { ProjectEvent, ProjectEventListener } from "./ProjectEvents";
import { ProjectHealth, type ProjectHealthLevel } from "./ProjectHealth";
import { ProjectProgress } from "./ProjectProgress";
import { ProjectRecommendationEngine } from "./ProjectRecommendation";
import { ProjectService } from "./ProjectService";
import { canTransitionProject, type ProjectStatus } from "./ProjectStatus";
import type { Project, ProjectMilestone, ProjectSnapshot, ProjectStatistics, ProjectTask } from "./ProjectTypes";

export class ProjectManager {
  private readonly listeners = new Set<ProjectEventListener>();
  private readonly healthCache = new Map<string, ProjectHealthLevel>();
  constructor(
    private readonly service: ProjectService,
    private readonly progressEngine = new ProjectProgress(),
    private readonly healthEngine = new ProjectHealth(),
    private readonly recommendationEngine = new ProjectRecommendationEngine(),
  ) {}

  async createProject(input: Pick<Project, "name" | "description"> & Partial<Pick<Project, "startDate" | "dueDate">>): Promise<Project> {
    const now = new Date().toISOString();
    const project: Project = { id: crypto.randomUUID(), name: input.name.trim(), description: input.description.trim(),
      status: "draft", startDate: input.startDate ?? null, dueDate: input.dueDate ?? null,
      lastActiveAt: now, createdAt: now, updatedAt: now };
    if (!project.name) throw new Error("Project name is required.");
    await this.service.saveProject(project); this.emit({ type: "ProjectCreated", project }); return project;
  }

  async updateProject(project: Project): Promise<Project> {
    const existing = await this.requireProject(project.id);
    if (!canTransitionProject(existing.status, project.status)) throw new Error("Project status transition is not allowed.");
    const updated = { ...project, name: project.name.trim(), updatedAt: new Date().toISOString(), lastActiveAt: new Date().toISOString() };
    await this.service.saveProject(updated);
    this.emit({ type: updated.status === "completed" ? "ProjectCompleted" : updated.status === "archived" ? "ProjectArchived" : "ProjectUpdated", project: updated } as ProjectEvent);
    return updated;
  }

  async setStatus(id: string, status: ProjectStatus): Promise<Project> {
    return this.updateProject({ ...(await this.requireProject(id)), status });
  }

  async saveTask(task: ProjectTask): Promise<void> { await this.requireProject(task.projectId); await this.service.saveTask(task); }
  async deleteTask(id: string): Promise<void> { await this.service.deleteTask(id); }
  async saveMilestone(item: ProjectMilestone): Promise<void> {
    await this.requireProject(item.projectId);
    const normalized = { ...item, completionPercentage: Math.min(100, Math.max(0, item.completionPercentage)), updatedAt: new Date().toISOString() };
    await this.service.saveMilestone(normalized);
    if (normalized.completionPercentage === 100 && normalized.completedAt) this.emit({ type: "MilestoneCompleted", milestone: normalized });
  }
  async completeMilestone(id: string): Promise<ProjectMilestone> {
    const item = await this.service.loadMilestone(id); if (!item) throw new Error("Milestone was not found.");
    const completed = { ...item, completionPercentage: 100, completedAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    await this.service.saveMilestone(completed); this.emit({ type: "MilestoneCompleted", milestone: completed }); return completed;
  }
  async deleteMilestone(id: string): Promise<void> { await this.service.deleteMilestone(id); }

  async getProject(id: string, now: Date = new Date()): Promise<ProjectSnapshot> {
    const project = await this.requireProject(id);
    const [tasks, milestones] = await Promise.all([this.service.listTasks(id), this.service.listMilestones(id)]);
    const progress = this.progressEngine.calculate(project, tasks, milestones, now);
    const health = this.healthEngine.evaluate(project, tasks, milestones, progress, now);
    if (this.healthCache.get(id) && this.healthCache.get(id) !== health) this.emit({ type: "HealthChanged", projectId: id, health });
    this.healthCache.set(id, health);
    const recommendations = this.recommendationEngine.generate(project, tasks, milestones, now);
    recommendations.forEach((recommendation) => this.emit({ type: "RecommendationCreated", projectId: id, recommendation }));
    return { project, tasks, milestones, progress, health, recommendations };
  }

  async listProjects(now: Date = new Date()): Promise<ProjectSnapshot[]> {
    const projects = await this.service.listProjects();
    return Promise.all(projects.map(({ id }) => this.getProject(id, now)));
  }

  async getStatistics(): Promise<ProjectStatistics> {
    const projects = await this.service.listProjects();
    return { projectCount: projects.length, activeCount: projects.filter(({ status }) => status === "active").length,
      completedCount: projects.filter(({ status }) => status === "completed").length,
      blockedCount: projects.filter(({ status }) => status === "blocked").length };
  }

  subscribe(listener: ProjectEventListener): () => void { this.listeners.add(listener); return () => this.listeners.delete(listener); }
  private emit(event: ProjectEvent): void { this.listeners.forEach((listener) => listener(event)); }
  private async requireProject(id: string): Promise<Project> { const project = await this.service.loadProject(id); if (!project) throw new Error("Project was not found."); return project; }
}
