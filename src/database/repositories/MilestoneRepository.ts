import type { ProjectMilestone } from "../../project/ProjectTypes";
import type { Database } from "../Database";

interface MilestoneRecord {
  id: string; project_id: string; title: string; description: string; due_date: string | null;
  completion_percentage: number; completed_at: string | null; created_at: string; updated_at: string;
}

export class MilestoneRepository {
  constructor(private readonly database: Database) {}
  async save(item: ProjectMilestone): Promise<void> {
    await this.database.execute(
      `INSERT INTO milestones (id,project_id,title,description,due_date,completion_percentage,completed_at,created_at,updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT(id) DO UPDATE SET title=excluded.title,description=excluded.description,
       due_date=excluded.due_date,completion_percentage=excluded.completion_percentage,
       completed_at=excluded.completed_at,updated_at=excluded.updated_at`,
      [item.id, item.projectId, item.title, item.description, item.dueDate, item.completionPercentage,
        item.completedAt, item.createdAt, item.updatedAt],
    );
  }
  async load(id: string): Promise<ProjectMilestone | null> {
    const rows = await this.database.select<MilestoneRecord[]>("SELECT * FROM milestones WHERE id=$1 LIMIT 1", [id]);
    return rows[0] ? mapMilestone(rows[0]) : null;
  }
  async listByProject(projectId: string): Promise<ProjectMilestone[]> {
    const rows = await this.database.select<MilestoneRecord[]>("SELECT * FROM milestones WHERE project_id=$1 ORDER BY due_date,created_at,id", [projectId]);
    return rows.map(mapMilestone);
  }
  async delete(id: string): Promise<void> { await this.database.execute("DELETE FROM milestones WHERE id=$1", [id]); }
}

function mapMilestone(row: MilestoneRecord): ProjectMilestone {
  return { id: row.id, projectId: row.project_id, title: row.title, description: row.description,
    dueDate: row.due_date, completionPercentage: row.completion_percentage, completedAt: row.completed_at,
    createdAt: row.created_at, updatedAt: row.updated_at };
}
