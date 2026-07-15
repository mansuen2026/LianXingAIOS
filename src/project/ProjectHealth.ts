import type { ProjectProgressSnapshot } from "./ProjectProgress";
import type { Project, ProjectMilestone, ProjectTask } from "./ProjectTypes";

export type ProjectHealthLevel = "excellent" | "good" | "warning" | "critical";

export class ProjectHealth {
  evaluate(
    project: Project,
    tasks: readonly ProjectTask[],
    milestones: readonly ProjectMilestone[],
    progress: ProjectProgressSnapshot,
    now: Date = new Date(),
  ): ProjectHealthLevel {
    if (project.status === "blocked") return "critical";
    const blockedTasks = tasks.filter(({ status }) => status === "blocked").length;
    const overdueMilestones = milestones.filter((milestone) =>
      !milestone.completedAt && milestone.dueDate && new Date(milestone.dueDate).getTime() < now.getTime(),
    ).length;
    if (blockedTasks >= 3 || overdueMilestones >= 2) return "critical";
    if (blockedTasks > 0 || overdueMilestones > 0 || progress.timeProgress - progress.overallProgress >= 20) return "warning";
    if (project.status === "completed" || progress.overallProgress >= 80) return "excellent";
    return "good";
  }
}
