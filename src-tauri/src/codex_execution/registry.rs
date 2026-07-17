use std::{sync::Mutex, time::Instant};
use tokio::sync::watch;

use super::{
    error::CodexExecutionError,
    types::MAX_ACTIVE_CODEX_TASKS,
    types::{CodexExecutionState, CodexExecutionStatus},
};

#[derive(Clone)]
struct ActiveExecution {
    request_id: String,
    status: CodexExecutionState,
    started_at: Option<String>,
    started: Instant,
    output_bytes: usize,
    cancel: watch::Sender<bool>,
}

#[derive(Default)]
struct ExecutionRecords {
    active: Option<ActiveExecution>,
    last: Option<CodexExecutionStatus>,
}

#[derive(Default)]
pub struct CodexProcessRegistry(Mutex<ExecutionRecords>);

impl CodexProcessRegistry {
    pub fn begin(&self, request_id: &str) -> Result<watch::Receiver<bool>, CodexExecutionError> {
        let mut records = self
            .0
            .lock()
            .map_err(|_| CodexExecutionError::unknown(Some(request_id)))?;
        if usize::from(records.active.is_some()) >= MAX_ACTIVE_CODEX_TASKS {
            return Err(CodexExecutionError::active(request_id));
        }
        let (cancel, receiver) = watch::channel(false);
        records.active = Some(ActiveExecution {
            request_id: request_id.to_owned(),
            status: CodexExecutionState::Starting,
            started_at: None,
            started: Instant::now(),
            output_bytes: 0,
            cancel,
        });
        Ok(receiver)
    }
    pub fn running(&self, request_id: &str, started_at: String) {
        self.update(
            request_id,
            CodexExecutionState::Running,
            Some(started_at),
            None,
        );
    }
    pub fn update_output(&self, request_id: &str, output_bytes: usize) {
        if let Ok(mut records) = self.0.lock() {
            if let Some(active) = records
                .active
                .as_mut()
                .filter(|a| a.request_id == request_id)
            {
                active.output_bytes = output_bytes;
            }
        }
    }
    pub fn finish(&self, request_id: &str, status: CodexExecutionState, output_bytes: usize) {
        if let Ok(mut records) = self.0.lock() {
            if let Some(active) = records.active.take().filter(|a| a.request_id == request_id) {
                records.last = Some(CodexExecutionStatus {
                    request_id: request_id.to_owned(),
                    status,
                    started_at: active.started_at,
                    duration_ms: active.started.elapsed().as_millis() as u64,
                    output_bytes,
                });
            }
        }
    }
    pub fn abort(&self, request_id: &str) {
        if let Ok(mut records) = self.0.lock() {
            if records
                .active
                .as_ref()
                .is_some_and(|active| active.request_id == request_id)
            {
                records.active = None;
            }
        }
    }
    pub fn cancel(&self, request_id: &str) -> Result<bool, CodexExecutionError> {
        let mut records = self
            .0
            .lock()
            .map_err(|_| CodexExecutionError::unknown(Some(request_id)))?;
        if let Some(active) = records
            .active
            .as_mut()
            .filter(|a| a.request_id == request_id)
        {
            active.status = CodexExecutionState::Cancelling;
            let _ = active.cancel.send(true);
            return Ok(true);
        }
        Ok(false)
    }
    pub fn cancel_all(&self) {
        if let Ok(mut records) = self.0.lock() {
            if let Some(active) = records.active.as_mut() {
                active.status = CodexExecutionState::Cancelling;
                let _ = active.cancel.send(true);
            }
        }
    }
    pub fn has_active(&self) -> bool {
        self.0.lock().map(|r| r.active.is_some()).unwrap_or(true)
    }
    pub fn status(&self, request_id: &str) -> Result<CodexExecutionStatus, CodexExecutionError> {
        let records = self
            .0
            .lock()
            .map_err(|_| CodexExecutionError::unknown(Some(request_id)))?;
        if let Some(active) = records
            .active
            .as_ref()
            .filter(|a| a.request_id == request_id)
        {
            return Ok(CodexExecutionStatus {
                request_id: request_id.to_owned(),
                status: active.status.clone(),
                started_at: active.started_at.clone(),
                duration_ms: active.started.elapsed().as_millis() as u64,
                output_bytes: active.output_bytes,
            });
        }
        records
            .last
            .clone()
            .filter(|s| s.request_id == request_id)
            .ok_or_else(|| {
                CodexExecutionError::new(
                    "INVALID_TASK",
                    "No matching Codex execution was found.",
                    Some(request_id),
                )
            })
    }
    fn update(
        &self,
        request_id: &str,
        status: CodexExecutionState,
        started_at: Option<String>,
        output_bytes: Option<usize>,
    ) {
        if let Ok(mut records) = self.0.lock() {
            if let Some(active) = records
                .active
                .as_mut()
                .filter(|a| a.request_id == request_id)
            {
                active.status = status;
                if let Some(value) = started_at {
                    active.started_at = Some(value)
                }
                if let Some(value) = output_bytes {
                    active.output_bytes = value
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn concurrent_execution_is_rejected_and_cleanup_allows_next() {
        let registry = CodexProcessRegistry::default();
        registry.begin("one").unwrap();
        assert_eq!(
            registry.begin("two").unwrap_err().code,
            "EXECUTION_ALREADY_ACTIVE"
        );
        registry.finish("one", CodexExecutionState::Completed, 0);
        assert!(registry.begin("two").is_ok());
    }
    #[test]
    fn aborted_reservation_is_cleaned_without_status_history() {
        let registry = CodexProcessRegistry::default();
        registry.begin("one").unwrap();
        registry.abort("one");
        assert!(!registry.has_active());
        assert!(registry.status("one").is_err());
    }
}
