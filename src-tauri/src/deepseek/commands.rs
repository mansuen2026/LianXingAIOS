use std::{collections::HashMap, sync::Mutex, time::Duration};

use tauri::{AppHandle, State};
use tokio::sync::watch;

use super::{
    client::{emit_terminal_error, send_chat},
    config::DeepSeekConfig,
    error::DeepSeekError,
    types::{
        validate_request_id, DeepSeekCancelResponse, DeepSeekChatRequest, DeepSeekChatResponse,
        DeepSeekHealthResponse,
    },
};

#[derive(Default)]
pub struct ActiveRequests(Mutex<HashMap<String, watch::Sender<bool>>>);

impl ActiveRequests {
    fn register(&self, request_id: &str) -> Result<watch::Receiver<bool>, DeepSeekError> {
        let mut requests = self
            .0
            .lock()
            .map_err(|_| DeepSeekError::unknown(request_id))?;
        if requests.contains_key(request_id) {
            return Err(DeepSeekError::validation(
                request_id,
                "The request identifier is already active",
            ));
        }
        let (sender, receiver) = watch::channel(false);
        requests.insert(request_id.to_owned(), sender);
        Ok(receiver)
    }

    fn complete(&self, request_id: &str) {
        if let Ok(mut requests) = self.0.lock() {
            requests.remove(request_id);
        }
    }

    fn cancel(&self, request_id: &str) -> bool {
        let sender = self
            .0
            .lock()
            .ok()
            .and_then(|mut requests| requests.remove(request_id));
        sender
            .map(|sender| sender.send(true).is_ok())
            .unwrap_or(false)
    }
}

#[tauri::command]
pub async fn deepseek_chat(
    app: AppHandle,
    state: State<'_, ActiveRequests>,
    request: DeepSeekChatRequest,
) -> Result<DeepSeekChatResponse, DeepSeekError> {
    request.validate()?;
    let config = DeepSeekConfig::load(&request.request_id)?;
    let model = request
        .model
        .as_deref()
        .map(str::trim)
        .unwrap_or(config.model());
    let timeout = request
        .timeout_ms
        .map(Duration::from_millis)
        .unwrap_or_else(|| config.timeout());
    let cancellation = state.register(&request.request_id)?;
    let result = send_chat(&app, &config, &request, model, timeout, cancellation).await;
    state.complete(&request.request_id);

    match result {
        Ok(content) => Ok(DeepSeekChatResponse {
            request_id: request.request_id,
            content,
        }),
        Err(error) => {
            if request.stream {
                emit_terminal_error(&app, &error);
            }
            Err(error)
        }
    }
}

#[tauri::command]
pub fn deepseek_health() -> DeepSeekHealthResponse {
    match DeepSeekConfig::load("health") {
        Ok(_) => DeepSeekHealthResponse {
            configured: true,
            message: "DeepSeek backend configuration is available".to_owned(),
        },
        Err(_) => DeepSeekHealthResponse {
            configured: false,
            message: "DeepSeek backend configuration is unavailable".to_owned(),
        },
    }
}

#[tauri::command]
pub fn deepseek_cancel(
    state: State<'_, ActiveRequests>,
    request_id: String,
) -> Result<DeepSeekCancelResponse, DeepSeekError> {
    validate_request_id(&request_id)?;
    let cancelled = state.cancel(&request_id);
    Ok(DeepSeekCancelResponse {
        request_id,
        cancelled,
    })
}

#[cfg(test)]
mod tests {
    use super::ActiveRequests;

    #[tokio::test]
    async fn cancellation_targets_and_removes_only_the_matching_request() {
        let state = ActiveRequests::default();
        let mut first = state
            .register("first")
            .ok()
            .expect("first request should register");
        let second = state
            .register("second")
            .ok()
            .expect("second request should register");

        assert!(state.cancel("first"));
        first.changed().await.unwrap();
        assert!(*first.borrow());
        assert!(!*second.borrow());
        assert!(!state.cancel("first"));
        assert!(state.register("first").is_ok());
    }

    #[test]
    fn completion_removes_the_request() {
        let state = ActiveRequests::default();
        state
            .register("completed")
            .ok()
            .expect("request should register");
        state.complete("completed");
        assert!(!state.cancel("completed"));
    }
}
