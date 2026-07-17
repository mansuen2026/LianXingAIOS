use super::{
    error::ApprovalError,
    registry::ApprovalRegistry,
    types::{ApprovalCreateInput, ApprovalIdInput, ApprovalRecord},
};
use tauri::State;

#[tauri::command]
pub fn approval_create(
    input: ApprovalCreateInput,
    state: State<'_, ApprovalRegistry>,
) -> Result<ApprovalRecord, ApprovalError> {
    state.create(input)
}
#[tauri::command]
pub fn approval_get(
    input: ApprovalIdInput,
    state: State<'_, ApprovalRegistry>,
) -> Result<ApprovalRecord, ApprovalError> {
    state.get(&input.approval_id)
}
#[tauri::command]
pub fn approval_list(
    state: State<'_, ApprovalRegistry>,
) -> Result<Vec<ApprovalRecord>, ApprovalError> {
    state.list()
}
#[tauri::command]
pub fn approval_approve(
    input: ApprovalIdInput,
    state: State<'_, ApprovalRegistry>,
) -> Result<ApprovalRecord, ApprovalError> {
    state.approve(&input.approval_id)
}
#[tauri::command]
pub fn approval_reject(
    input: ApprovalIdInput,
    state: State<'_, ApprovalRegistry>,
) -> Result<ApprovalRecord, ApprovalError> {
    state.reject(&input.approval_id)
}
#[tauri::command]
pub fn approval_cancel(
    input: ApprovalIdInput,
    state: State<'_, ApprovalRegistry>,
) -> Result<ApprovalRecord, ApprovalError> {
    state.cancel(&input.approval_id)
}
#[tauri::command]
pub fn approval_supersede(
    input: ApprovalIdInput,
    state: State<'_, ApprovalRegistry>,
) -> Result<ApprovalRecord, ApprovalError> {
    state.supersede(&input.approval_id)
}
#[tauri::command]
pub fn approval_clear_completed(
    state: State<'_, ApprovalRegistry>,
) -> Result<usize, ApprovalError> {
    state.clear_completed()
}
