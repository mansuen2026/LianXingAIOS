import type { Project, ProjectMilestone, ProjectTask } from "./ProjectTypes";

export interface ProjectProgressSnapshot {
  taskCompletion: number;
  milestoneCompletion: number;
  timeProgress: number;
  overallProgress: number;
  estimatedRemainingHours: number;
}

export class ProjectProgress {
  calculate(
    project: Project,
    tasks: readonly ProjectTask[],
    milestones: readonly ProjectMilestone[],
    now: Date = new Date(),
  ): ProjectProgressSnapshot {
    const taskCompletion = percentage(tasks.filter(({ status }) => status === "completed").length, tasks.length);
    const milestoneCompletion = milestones.length === 0
      ? 0
      : average(milestones.map(({ completionPercentage }) => clamp(completionPercentage)));
    const timeProgress = calculateTimeProgress(project, now);
    const available = [tasks.length > 0 ? taskCompletion : null, milestones.length > 0 ? milestoneCompletion : null]
      .filter((value): value is number => value !== null);
    const overallProgress = available.length > 0 ? average(available) : project.status === "completed" ? 100 : 0;
    const estimatedRemainingHours = tasks
      .filter(({ status }) => status !== "completed")
      .reduce((total, task) => total + (task.estimatedHours ?? 0), 0);
    return { taskCompletion, milestoneCompletion, timeProgress, overallProgress, estimatedRemainingHours };
  }
}

function calculateTimeProgress(project: Project, now: Date): number {
  if (!project.startDate || !project.dueDate) return 0;
  const start = new Date(project.startDate).getTime();
  const due = new Date(project.dueDate).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(due) || due <= start) return 0;
  return clamp(((now.getTime() - start) / (due - start)) * 100);
}

function percentage(completed: number, total: number): number {
  return total === 0 ? 0 : (completed / total) * 100;
}

function average(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function clamp(value: number): number {
  return Math.min(100, Math.max(0, value));
}
