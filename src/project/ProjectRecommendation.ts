import type { Project, ProjectMilestone, ProjectTask } from "./ProjectTypes";

export type ProjectRecommendationType = "review" | "risk" | "split_task" | "health";

export interface ProjectRecommendation {
  id: string;
  type: ProjectRecommendationType;
  title: string;
  reason: string;
  sourceId: string;
}

const INACTIVE_MS = 14 * 24 * 60 * 60 * 1_000;
const LARGE_TASK_HOURS = 16;

export class ProjectRecommendationEngine {
  generate(
    project: Project,
    tasks: readonly ProjectTask[],
    milestones: readonly ProjectMilestone[],
    now: Date = new Date(),
  ): ProjectRecommendation[] {
    const recommendations: ProjectRecommendation[] = [];
    if (now.getTime() - new Date(project.lastActiveAt).getTime() >= INACTIVE_MS && project.status !== "archived") {
      recommendations.push(create("review", project.id, `Review ${project.name}`, "The project has been inactive for at least 14 days."));
    }
    milestones.filter((item) => !item.completedAt && item.dueDate && new Date(item.dueDate).getTime() < now.getTime())
      .forEach((item) => recommendations.push(create("risk", item.id, `Review overdue milestone: ${item.title}`, "The milestone due date has passed.")));
    tasks.filter((task) => (task.estimatedHours ?? 0) >= LARGE_TASK_HOURS && task.status !== "completed")
      .forEach((task) => recommendations.push(create("split_task", task.id, `Split task: ${task.title}`, "The estimated work is large enough to review as smaller tasks.")));
    if (tasks.filter(({ status }) => status === "blocked").length >= 3) {
      recommendations.push(create("health", project.id, "Review blocked work", "Three or more project tasks are blocked."));
    }
    return recommendations;
  }
}

function create(type: ProjectRecommendationType, sourceId: string, title: string, reason: string): ProjectRecommendation {
  return { id: `${type}:${sourceId}`, type, title, reason, sourceId };
}
