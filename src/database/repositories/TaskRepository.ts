import type { ProjectTask } from "../../project/ProjectTypes";
import type { Database } from "../Database";

interface TaskRecord {
  id: string; project_id: string; parent_task_id: string | null; title: string; description: string;
  status: ProjectTask["status"]; estimated_hours: number | null; created_at: string; updated_at: string;
}

export class TaskRepository {
  constructor(private readonly database: Database) {}
  async save(task: ProjectTask): Promise<void> {
    await this.database.execute(
      `INSERT INTO tasks (id,project_id,parent_task_id,title,description,status,estimated_hours,created_at,updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT(id) DO UPDATE SET parent_task_id=excluded.parent_task_id,title=excluded.title,
       description=excluded.description,status=excluded.status,estimated_hours=excluded.estimated_hours,
       updated_at=excluded.updated_at`,
      [task.id, task.projectId, task.parentTaskId, task.title, task.description, task.status,
        task.estimatedHours, task.createdAt, task.updatedAt],
    );
  }
  async load(id: string): Promise<ProjectTask | null> {
    const rows = await this.database.select<TaskRecord[]>("SELECT * FROM tasks WHERE id=$1 LIMIT 1", [id]);
    return rows[0] ? mapTask(rows[0]) : null;
  }
  async listByProject(projectId: string): Promise<ProjectTask[]> {
    const rows = await this.database.select<TaskRecord[]>("SELECT * FROM tasks WHERE project_id=$1 ORDER BY created_at,id", [projectId]);
    return rows.map(mapTask);
  }
  async delete(id: string): Promise<void> { await this.database.execute("DELETE FROM tasks WHERE id=$1", [id]); }
}

function mapTask(row: TaskRecord): ProjectTask {
  return { id: row.id, projectId: row.project_id, parentTaskId: row.parent_task_id, title: row.title,
    description: row.description, status: row.status, estimatedHours: row.estimated_hours,
    createdAt: row.created_at, updatedAt: row.updated_at };
}
