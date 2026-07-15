import type { ProjectHealthLevel } from "./ProjectHealth";
import type { ProjectRecommendation } from "./ProjectRecommendation";
import type { Project, ProjectMilestone } from "./ProjectTypes";

export type ProjectEvent =
  | { type: "ProjectCreated"; project: Project }
  | { type: "ProjectUpdated"; project: Project }
  | { type: "ProjectCompleted"; project: Project }
  | { type: "ProjectArchived"; project: Project }
  | { type: "MilestoneCompleted"; milestone: ProjectMilestone }
  | { type: "HealthChanged"; projectId: string; health: ProjectHealthLevel }
  | { type: "RecommendationCreated"; projectId: string; recommendation: ProjectRecommendation };

export type ProjectEventListener = (event: ProjectEvent) => void;
