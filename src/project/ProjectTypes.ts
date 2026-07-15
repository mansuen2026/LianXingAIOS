import type { ProjectHealthLevel } from "./ProjectHealth";
import type { ProjectProgressSnapshot } from "./ProjectProgress";
import type { ProjectRecommendation } from "./ProjectRecommendation";
import type { ProjectStatus } from "./ProjectStatus";

export interface Project {
  id: string;
  name: string;
  description: string;
  status: ProjectStatus;
  startDate: string | null;
  dueDate: string | null;
  lastActiveAt: string;
  createdAt: string;
  updatedAt: string;
}

export type ProjectTaskStatus = "pending" | "in_progress" | "blocked" | "completed";

export interface ProjectTask {
  id: string;
  projectId: string;
  parentTaskId: string | null;
  title: string;
  description: string;
  status: ProjectTaskStatus;
  estimatedHours: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectMilestone {
  id: string;
  projectId: string;
  title: string;
  description: string;
  dueDate: string | null;
  completionPercentage: number;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectSnapshot {
  project: Project;
  tasks: readonly ProjectTask[];
  milestones: readonly ProjectMilestone[];
  progress: ProjectProgressSnapshot;
  health: ProjectHealthLevel;
  recommendations: readonly ProjectRecommendation[];
}

export interface ProjectStatistics {
  projectCount: number;
  activeCount: number;
  completedCount: number;
  blockedCount: number;
}
