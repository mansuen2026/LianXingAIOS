use serde::Serialize;
use std::collections::BTreeMap;

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ApprovedRootMetadata {
    pub name: String,
    pub canonical_path: String,
    pub is_git_repository: bool,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileMetadata {
    pub relative_path: String,
    pub size: u64,
    pub modified_at: Option<String>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectScan {
    pub project_name: String,
    pub root: String,
    pub file_count: usize,
    pub directory_count: usize,
    pub total_bytes: u64,
    pub languages: BTreeMap<String, usize>,
    pub largest_files: Vec<FileMetadata>,
    pub configuration_files: Vec<String>,
    pub documentation_files: Vec<String>,
    pub task_files: Vec<String>,
    pub ignored_count: usize,
    pub warnings: Vec<String>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TaskSummary {
    pub current_epic: String,
    pub current_story: String,
    pub current_task: String,
    pub task_status: String,
    pub completed_tasks: Vec<String>,
    pub pending_tasks: Vec<String>,
    pub blocked_tasks: Vec<String>,
    pub missing_task_numbers: Vec<String>,
    pub stale_documents: Vec<String>,
    pub document_conflicts: Vec<String>,
    pub warnings: Vec<String>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CommitMetadata {
    pub hash: String,
    pub short_hash: String,
    pub subject: String,
    pub author_name: String,
    pub author_email: String,
    pub committed_at: String,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RepositoryStatus {
    pub is_git_repository: bool,
    pub branch: String,
    pub head_commit: String,
    pub head_short_commit: String,
    pub head_subject: String,
    pub author_name: String,
    pub author_email: String,
    pub committed_at: String,
    pub working_tree_clean: bool,
    pub modified_files: Vec<String>,
    pub untracked_files: Vec<String>,
    pub staged_files: Vec<String>,
    pub conflicted_files: Vec<String>,
    pub tags_at_head: Vec<String>,
    pub warnings: Vec<String>,
}

impl RepositoryStatus {
    pub fn non_repository() -> Self {
        Self {
            is_git_repository: false,
            branch: "NOT_FOUND".into(),
            head_commit: "NOT_FOUND".into(),
            head_short_commit: "NOT_FOUND".into(),
            head_subject: "NOT_FOUND".into(),
            author_name: "NOT_FOUND".into(),
            author_email: "NOT_FOUND".into(),
            committed_at: "NOT_FOUND".into(),
            working_tree_clean: true,
            modified_files: vec![],
            untracked_files: vec![],
            staged_files: vec![],
            conflicted_files: vec![],
            tags_at_head: vec![],
            warnings: vec!["The approved root is not a Git repository.".into()],
        }
    }
}
