use serde::Serialize;

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CodexExecutionError {
    pub code: &'static str,
    pub safe_message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub request_id: Option<String>,
}

impl CodexExecutionError {
    pub fn new(code: &'static str, message: &str, request_id: Option<&str>) -> Self {
        Self {
            code,
            safe_message: message.to_owned(),
            request_id: request_id.map(str::to_owned),
        }
    }
    pub fn not_installed() -> Self {
        Self::new(
            "CODEX_NOT_INSTALLED",
            "Codex CLI is not installed or could not be verified.",
            None,
        )
    }
    pub fn project_root() -> Self {
        Self::new(
            "PROJECT_ROOT_NOT_APPROVED",
            "Approve a project root before running Codex.",
            None,
        )
    }
    pub fn invalid_task(request_id: &str) -> Self {
        Self::new(
            "INVALID_TASK",
            "The Codex task is invalid.",
            Some(request_id),
        )
    }
    pub fn too_large(request_id: &str) -> Self {
        Self::new(
            "TASK_TOO_LARGE",
            "The Codex task exceeds the allowed size.",
            Some(request_id),
        )
    }
    pub fn approval(code: &'static str, request_id: &str, message: &str) -> Self {
        Self::new(code, message, Some(request_id))
    }
    pub fn active(request_id: &str) -> Self {
        Self::new(
            "EXECUTION_ALREADY_ACTIVE",
            "Another Codex task is already active.",
            Some(request_id),
        )
    }
    pub fn start(request_id: &str) -> Self {
        Self::new(
            "CODEX_START_FAILED",
            "Codex could not be started.",
            Some(request_id),
        )
    }
    pub fn execution(request_id: &str) -> Self {
        Self::new(
            "CODEX_EXECUTION_FAILED",
            "Codex execution failed.",
            Some(request_id),
        )
    }
    pub fn unknown(request_id: Option<&str>) -> Self {
        Self::new(
            "UNKNOWN_CODEX_ERROR",
            "Codex execution could not complete safely.",
            request_id,
        )
    }
}

impl From<crate::approval::error::ApprovalError> for CodexExecutionError {
    fn from(error: crate::approval::error::ApprovalError) -> Self {
        Self::new(
            error.code,
            &error.safe_message,
            error.approval_id.as_deref(),
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn safe_errors_do_not_include_diagnostics_or_environment() {
        let serialized = serde_json::to_string(&CodexExecutionError::start("request-1")).unwrap();
        assert!(!serialized.contains("PATH="));
        assert!(!serialized.contains("API_KEY"));
        assert!(serialized.contains("CODEX_START_FAILED"));
    }
}
