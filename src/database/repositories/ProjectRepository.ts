import type { Project } from "../../project/ProjectTypes";
import type { Database } from "../Database";

interface ProjectRecord {
  id: string; name: string; description: string; status: Project["status"];
  start_date: string | null; due_date: string | null; last_active_at: string;
  created_at: string; updated_at: string;
}

export class ProjectRepository {
  constructor(private readonly database: Database) {}

  async save(project: Project): Promise<void> {
    await this.database.execute(
      `INSERT INTO projects (id,name,description,status,start_date,due_date,last_active_at,created_at,updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT(id) DO UPDATE SET name=excluded.name,description=excluded.description,
       status=excluded.status,start_date=excluded.start_date,due_date=excluded.due_date,
       last_active_at=excluded.last_active_at,updated_at=excluded.updated_at`,
      [project.id, project.name, project.description, project.status, project.startDate, project.dueDate,
        project.lastActiveAt, project.createdAt, project.updatedAt],
    );
  }

  async load(id: string): Promise<Project | null> {
    const rows = await this.database.select<ProjectRecord[]>("SELECT * FROM projects WHERE id=$1 LIMIT 1", [id]);
    return rows[0] ? mapProject(rows[0]) : null;
  }

  async list(): Promise<Project[]> {
    const rows = await this.database.select<ProjectRecord[]>("SELECT * FROM projects ORDER BY updated_at DESC, id ASC");
    return rows.map(mapProject);
  }

  async delete(id: string): Promise<void> {
    await this.database.execute("DELETE FROM projects WHERE id=$1", [id]);
  }

  async exists(id: string): Promise<boolean> {
    const rows = await this.database.select<Array<{ count: number }>>("SELECT COUNT(*) AS count FROM projects WHERE id=$1", [id]);
    return (rows[0]?.count ?? 0) > 0;
  }
}

function mapProject(row: ProjectRecord): Project {
  return { id: row.id, name: row.name, description: row.description, status: row.status,
    startDate: row.start_date, dueDate: row.due_date, lastActiveAt: row.last_active_at,
    createdAt: row.created_at, updatedAt: row.updated_at };
}
