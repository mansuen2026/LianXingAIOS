use serde::{Deserialize, Serialize};

use super::error::CodexExecutionError;

pub const MAX_TASK_TITLE_LENGTH: usize = 300;
pub const MAX_TASK_PROMPT_LENGTH: usize = 100_000;
pub const MAX_ACTIVE_CODEX_TASKS: usize = 1;
const MAX_REQUEST_ID_LENGTH: usize = 128;

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CodexExecutionRequest {
    pub request_id: String,
    pub task_title: String,
    pub task_prompt: String,
    pub project_root_id: String,
    pub approval_id: String,
    pub timeout_ms: Option<u64>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CodexHealthResponse {
    pub available: bool,
    pub version: Option<String>,
    pub configured: bool,
    pub project_root_approved: bool,
    pub message: String,
}

#[derive(Clone, Debug, Serialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum CodexExecutionState {
    #[allow(dead_code)]
    PendingApproval,
    #[allow(dead_code)]
    Approved,
    Starting,
    Running,
    Cancelling,
    Cancelled,
    Completed,
    Failed,
    TimedOut,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CodexExecutionResult {
    pub request_id: String,
    pub status: CodexExecutionState,
    pub exit_code: Option<i32>,
    pub summary: String,
    pub stdout: String,
    pub stderr_summary: String,
    pub started_at: Option<String>,
    pub completed_at: Option<String>,
    pub duration_ms: u64,
    pub truncated: bool,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CodexExecutionStatus {
    pub request_id: String,
    pub status: CodexExecutionState,
    pub started_at: Option<String>,
    pub duration_ms: u64,
    pub output_bytes: usize,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CodexRequestId {
    pub request_id: String,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CodexCancelResponse {
    pub request_id: String,
    pub cancelled: bool,
    pub status: CodexExecutionState,
}

impl CodexExecutionRequest {
    pub fn validate(&self) -> Result<(), CodexExecutionError> {
        let valid_id = !self.request_id.is_empty()
            && self.request_id.len() <= MAX_REQUEST_ID_LENGTH
            && self
                .request_id
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_'));
        if !valid_id
            || self.approval_id.trim().is_empty()
            || self.project_root_id.trim().is_empty()
            || self.task_title.trim().is_empty()
            || self.task_prompt.trim().is_empty()
        {
            return Err(CodexExecutionError::invalid_task(&self.request_id));
        }
        if self.task_title.chars().count() > MAX_TASK_TITLE_LENGTH
            || self.task_prompt.chars().count() > MAX_TASK_PROMPT_LENGTH
        {
            return Err(CodexExecutionError::too_large(&self.request_id));
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn request() -> CodexExecutionRequest {
        CodexExecutionRequest {
            request_id: "request-1".into(),
            task_title: "Safe task".into(),
            task_prompt: "Inspect one file".into(),
            project_root_id: "root".into(),
            approval_id: "approval".into(),
            timeout_ms: None,
        }
    }
    #[test]
    fn validates_normal_tasks() {
        assert!(request().validate().is_ok());
    }
    #[test]
    fn rejects_empty_and_invalid_tasks() {
        let mut r = request();
        r.task_prompt.clear();
        assert_eq!(r.validate().unwrap_err().code, "INVALID_TASK");
    }
    #[test]
    fn enforces_named_prompt_and_title_limits() {
        let mut r = request();
        r.task_prompt = "x".repeat(MAX_TASK_PROMPT_LENGTH + 1);
        assert_eq!(r.validate().unwrap_err().code, "TASK_TOO_LARGE");
        let mut r = request();
        r.task_title = "x".repeat(MAX_TASK_TITLE_LENGTH + 1);
        assert_eq!(r.validate().unwrap_err().code, "TASK_TOO_LARGE");
    }
}
