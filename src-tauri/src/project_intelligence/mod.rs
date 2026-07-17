mod access;
pub(crate) mod commands;
mod error;
mod git;
mod scanner;
mod tasks;
mod types;

pub use access::ProjectAccessState;

#[cfg(test)]
mod boundary_tests {
    use super::*;

    #[tokio::test]
    async fn approved_repository_snapshot_is_read_only_and_clear_disables_access() {
        let project_root = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .parent()
            .unwrap()
            .canonicalize()
            .unwrap();
        let state = ProjectAccessState::default();
        state.set_root(project_root.to_str().unwrap()).unwrap();
        let before = git::status(&project_root).await.unwrap();
        let scan = scanner::scan(&project_root).unwrap();
        let tasks = tasks::analyze(&project_root).unwrap();
        let after = git::status(&project_root).await.unwrap();

        assert!(scan.file_count > 0);
        assert!(!scan.languages.is_empty());
        assert!(!tasks.missing_task_numbers.is_empty());
        assert!(before.is_git_repository);
        assert_eq!(before.modified_files, after.modified_files);
        assert_eq!(before.untracked_files, after.untracked_files);
        assert_eq!(before.staged_files, after.staged_files);

        state.clear().unwrap();
        assert_eq!(state.get_root("scan").unwrap_err().code, "NOT_CONFIGURED");
    }
}
