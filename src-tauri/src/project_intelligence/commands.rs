use super::{
    access::ProjectAccessState,
    error::ProjectIntelligenceError,
    git, scanner, tasks,
    types::{ApprovedRootMetadata, ProjectScan, RepositoryStatus, TaskSummary},
};
use tauri::State;

#[tauri::command]
pub fn project_access_set_root(
    state: State<'_, ProjectAccessState>,
    path: String,
) -> Result<ApprovedRootMetadata, ProjectIntelligenceError> {
    state.set_root(&path)
}
#[tauri::command]
pub fn project_access_get_root(
    state: State<'_, ProjectAccessState>,
) -> Result<ApprovedRootMetadata, ProjectIntelligenceError> {
    state.get_metadata()
}
#[tauri::command]
pub fn project_access_clear_root(
    state: State<'_, ProjectAccessState>,
) -> Result<(), ProjectIntelligenceError> {
    state.clear()
}
#[tauri::command]
pub async fn project_scan(
    state: State<'_, ProjectAccessState>,
) -> Result<ProjectScan, ProjectIntelligenceError> {
    let root = state.get_root("scan")?;
    tauri::async_runtime::spawn_blocking(move || scanner::scan(&root))
        .await
        .map_err(|_| {
            ProjectIntelligenceError::new(
                "UNKNOWN_PROJECT_INTELLIGENCE_ERROR",
                "Project scanning failed.",
                "scan",
            )
        })?
}
#[tauri::command]
pub async fn project_task_summary(
    state: State<'_, ProjectAccessState>,
) -> Result<TaskSummary, ProjectIntelligenceError> {
    let root = state.get_root("task_summary")?;
    tauri::async_runtime::spawn_blocking(move || tasks::analyze(&root))
        .await
        .map_err(|_| {
            ProjectIntelligenceError::new(
                "TASK_PARSE_FAILED",
                "Task documents could not be analyzed.",
                "task_summary",
            )
        })?
}
#[tauri::command]
pub async fn project_repository_status(
    state: State<'_, ProjectAccessState>,
) -> Result<RepositoryStatus, ProjectIntelligenceError> {
    let root = state.get_root("repository_status")?;
    git::status(&root).await
}
