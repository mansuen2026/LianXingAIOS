use serde::Serialize;

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectIntelligenceError {
    pub code: &'static str,
    pub safe_message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub relative_path: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub operation: Option<&'static str>,
}

impl ProjectIntelligenceError {
    pub fn new(code: &'static str, message: &str, operation: &'static str) -> Self {
        Self {
            code,
            safe_message: message.to_owned(),
            relative_path: None,
            operation: Some(operation),
        }
    }
    pub fn not_configured(operation: &'static str) -> Self {
        Self::new(
            "NOT_CONFIGURED",
            "Approve a project root before continuing.",
            operation,
        )
    }
    pub fn invalid_root() -> Self {
        Self::new(
            "INVALID_ROOT",
            "The selected project root is not allowed.",
            "set_root",
        )
    }
    pub fn access_denied(operation: &'static str) -> Self {
        Self::new("ACCESS_DENIED", "The project could not be read.", operation)
    }
    pub fn git(code: &'static str, message: &str) -> Self {
        Self::new(code, message, "repository_status")
    }
}
