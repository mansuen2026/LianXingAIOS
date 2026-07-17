use serde::Serialize;

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ApprovalError {
    pub code: &'static str,
    pub safe_message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub approval_id: Option<String>,
}

impl ApprovalError {
    pub fn new(code: &'static str, message: &str, id: Option<&str>) -> Self {
        Self {
            code,
            safe_message: message.into(),
            approval_id: id.map(str::to_owned),
        }
    }
    pub fn not_found(id: &str) -> Self {
        Self::new(
            "APPROVAL_NOT_FOUND",
            "The approval request was not found.",
            Some(id),
        )
    }
    pub fn invalid_transition(id: &str) -> Self {
        Self::new(
            "APPROVAL_INVALID_TRANSITION",
            "This approval state cannot perform that action.",
            Some(id),
        )
    }
    pub fn full() -> Self {
        Self::new(
            "APPROVAL_REGISTRY_FULL",
            "The local approval registry is full.",
            None,
        )
    }
    pub fn unknown() -> Self {
        Self::new(
            "UNKNOWN_APPROVAL_ERROR",
            "The approval request could not be processed safely.",
            None,
        )
    }
}
