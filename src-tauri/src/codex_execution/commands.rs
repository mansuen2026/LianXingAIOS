use super::{
    config::CodexConfig, error::CodexExecutionError, process, registry::CodexProcessRegistry,
    types::*,
};
use crate::approval::{registry::ApprovalRegistry, types::ApprovalCategory};
use crate::project_intelligence::ProjectAccessState;
use tauri::State;

#[tauri::command]
pub async fn codex_health(
    root: State<'_, ProjectAccessState>,
    processes: State<'_, CodexProcessRegistry>,
) -> Result<CodexHealthResponse, CodexExecutionError> {
    let project_root_approved = root
        .get_root("codex_health")
        .map(|path| path.is_dir())
        .unwrap_or(false);
    let config = match CodexConfig::load() {
        Ok(value) => value,
        Err(_) => {
            return Ok(CodexHealthResponse {
                available: false,
                version: None,
                configured: false,
                project_root_approved,
                message: "Install Codex CLI or configure CODEX_CLI_PATH.".into(),
            })
        }
    };
    match process::version(&config).await {
        Ok(version) => Ok(CodexHealthResponse {
            available: true,
            version: Some(version),
            configured: true,
            project_root_approved,
            message: if processes.has_active() {
                "Codex is available, but another task is active."
            } else if project_root_approved {
                "Codex is ready."
            } else {
                "Approve a project root before execution."
            }
            .into(),
        }),
        Err(_) => Ok(CodexHealthResponse {
            available: false,
            version: None,
            configured: false,
            project_root_approved,
            message: "Codex CLI could not be verified.".into(),
        }),
    }
}

#[tauri::command]
pub async fn codex_execute(
    request: CodexExecutionRequest,
    root: State<'_, ProjectAccessState>,
    approvals: State<'_, ApprovalRegistry>,
    processes: State<'_, CodexProcessRegistry>,
) -> Result<CodexExecutionResult, CodexExecutionError> {
    request.validate()?;
    let approved_root = root
        .get_root("codex_execute")
        .map_err(|_| CodexExecutionError::project_root())?;
    if request.project_root_id != approved_root.to_string_lossy() {
        return Err(CodexExecutionError::approval(
            "APPROVAL_INVALID",
            &request.request_id,
            "The selected project does not match the approved root.",
        ));
    }
    let config = CodexConfig::load()?;
    process::version(&config).await?;
    let payload = codex_action_payload(&request);
    let mut cancellation = processes.begin(&request.request_id)?;
    if let Err(error) = approvals.consume(
        &request.approval_id,
        &ApprovalCategory::CodexExecution,
        &approved_root.to_string_lossy(),
        "execute",
        &payload,
    ) {
        processes.abort(&request.request_id);
        return Err(error.into());
    }
    let started_at = super::process_timestamp();
    processes.running(&request.request_id, started_at);
    let result = process::execute(&config, &request, &approved_root, &mut cancellation).await;
    match result {
        Ok(value) => {
            let bytes = value.stdout.len() + value.stderr_summary.len();
            processes.update_output(&request.request_id, bytes);
            processes.finish(&request.request_id, value.status.clone(), bytes);
            Ok(value)
        }
        Err(error) => {
            processes.finish(&request.request_id, CodexExecutionState::Failed, 0);
            Err(error)
        }
    }
}

fn codex_action_payload(request: &CodexExecutionRequest) -> serde_json::Value {
    serde_json::json!({"requestId":request.request_id,"taskTitle":request.task_title,"taskPrompt":request.task_prompt})
}

#[tauri::command]
pub fn codex_cancel(
    input: CodexRequestId,
    processes: State<'_, CodexProcessRegistry>,
) -> Result<CodexCancelResponse, CodexExecutionError> {
    let cancelled = processes.cancel(&input.request_id)?;
    let status = if cancelled {
        CodexExecutionState::Cancelling
    } else {
        processes
            .status(&input.request_id)
            .map(|value| value.status)
            .unwrap_or(CodexExecutionState::Completed)
    };
    Ok(CodexCancelResponse {
        request_id: input.request_id,
        status,
        cancelled,
    })
}

#[tauri::command]
pub fn codex_execution_status(
    input: CodexRequestId,
    processes: State<'_, CodexProcessRegistry>,
) -> Result<CodexExecutionStatus, CodexExecutionError> {
    processes.status(&input.request_id)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::approval::{
        registry::ApprovalRegistry,
        types::{ApprovalCategory, ApprovalCreateInput},
    };
    #[test]
    fn codex_payload_is_verified_and_consumed_by_unified_registry() {
        let registry = ApprovalRegistry::default();
        let request = CodexExecutionRequest {
            request_id: "request-1".into(),
            task_title: "Task".into(),
            task_prompt: "Prompt".into(),
            project_root_id: "root".into(),
            approval_id: "approval-1".into(),
            timeout_ms: None,
        };
        registry
            .create(ApprovalCreateInput {
                id: request.approval_id.clone(),
                category: ApprovalCategory::CodexExecution,
                title: request.task_title.clone(),
                description: "Codex task".into(),
                reason: "Requested".into(),
                source: "codex_execution".into(),
                project_root: request.project_root_id.clone(),
                action_type: "execute".into(),
                action_payload: codex_action_payload(&request),
                metadata: Default::default(),
            })
            .unwrap();
        registry.approve(&request.approval_id).unwrap();
        registry
            .consume(
                &request.approval_id,
                &ApprovalCategory::CodexExecution,
                &request.project_root_id,
                "execute",
                &codex_action_payload(&request),
            )
            .unwrap();
        assert_eq!(
            registry.get(&request.approval_id).unwrap().status,
            crate::approval::types::ApprovalStatus::Consumed
        );
    }
}
