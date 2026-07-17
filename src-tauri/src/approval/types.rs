use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum ApprovalCategory {
    CodexExecution,
    FileWrite,
    FileDelete,
    GitWrite,
    ExternalApiPaid,
    ExternalSystemWrite,
    ProjectStateChange,
    SettingsSensitive,
    FutureToolExecution,
}
impl ApprovalCategory {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::CodexExecution => "codex_execution",
            Self::FileWrite => "file_write",
            Self::FileDelete => "file_delete",
            Self::GitWrite => "git_write",
            Self::ExternalApiPaid => "external_api_paid",
            Self::ExternalSystemWrite => "external_system_write",
            Self::ProjectStateChange => "project_state_change",
            Self::SettingsSensitive => "settings_sensitive",
            Self::FutureToolExecution => "future_tool_execution",
        }
    }
}
#[derive(Clone, Debug, Deserialize, Serialize, PartialEq, PartialOrd)]
#[serde(rename_all = "snake_case")]
pub enum ApprovalRisk {
    Low,
    Medium,
    High,
    Critical,
}
#[derive(Clone, Debug, Deserialize, Serialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum ApprovalStatus {
    Pending,
    Approved,
    Rejected,
    Expired,
    Consumed,
    Cancelled,
    Superseded,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ApprovalCreateInput {
    pub id: String,
    pub category: ApprovalCategory,
    pub title: String,
    pub description: String,
    pub reason: String,
    pub source: String,
    pub project_root: String,
    pub action_type: String,
    pub action_payload: serde_json::Value,
    pub metadata: BTreeMap<String, String>,
}
#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ApprovalIdInput {
    pub approval_id: String,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ApprovalRecord {
    pub id: String,
    pub category: ApprovalCategory,
    pub risk_level: ApprovalRisk,
    pub title: String,
    pub description: String,
    pub reason: String,
    pub source: String,
    pub project_root: String,
    pub action_type: String,
    pub action_payload_hash: String,
    pub created_at: String,
    pub expires_at: String,
    pub status: ApprovalStatus,
    pub requires_reauthentication: bool,
    pub metadata: BTreeMap<String, String>,
    pub warnings: Vec<String>,
    #[serde(skip)]
    pub(crate) content_hash: String,
    #[serde(skip)]
    pub(crate) expires_at_ms: u128,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ApprovalPolicyDecision {
    pub approval_required: bool,
    pub effective_risk: ApprovalRisk,
    pub expires_in_ms: u64,
    pub requires_explicit_phrase: Option<String>,
    pub warnings: Vec<String>,
}
