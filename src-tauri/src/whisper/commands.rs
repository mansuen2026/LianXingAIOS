use std::{collections::HashMap, sync::Mutex};

use tauri::{AppHandle, State};
use tokio::sync::watch;

use super::{
    config::WhisperConfig,
    error::WhisperError,
    process::{check_health, transcribe},
    types::{
        validate_request_id, WhisperCancelResponse, WhisperHealthResponse,
        WhisperTranscribeRequest, WhisperTranscribeResponse,
    },
};

#[derive(Default)]
pub struct ActiveTranscriptions(Mutex<HashMap<String, watch::Sender<bool>>>);

impl ActiveTranscriptions {
    fn register(&self, request_id: &str) -> Result<watch::Receiver<bool>, WhisperError> {
        let mut requests = self
            .0
            .lock()
            .map_err(|_| WhisperError::unknown(request_id))?;
        if requests.contains_key(request_id) {
            return Err(WhisperError::invalid_audio(request_id));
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
        self.0
            .lock()
            .ok()
            .and_then(|mut requests| requests.remove(request_id))
            .map(|sender| sender.send(true).is_ok())
            .unwrap_or(false)
    }
}

#[tauri::command]
pub async fn whisper_health(app: AppHandle) -> WhisperHealthResponse {
    let result = match WhisperConfig::load("health") {
        Ok(config) => check_health(&app, &config).await,
        Err(error) => Err(error),
    };
    WhisperHealthResponse {
        configured: result.is_ok(),
        message: if result.is_ok() {
            "Local speech recognition is available".to_owned()
        } else {
            "Local speech recognition is not configured".to_owned()
        },
        provider: "whisper-cpp".to_owned(),
    }
}

#[tauri::command]
pub async fn whisper_transcribe(
    app: AppHandle,
    state: State<'_, ActiveTranscriptions>,
    request: WhisperTranscribeRequest,
) -> Result<WhisperTranscribeResponse, WhisperError> {
    request.validate()?;
    let config = WhisperConfig::load(&request.request_id)?;
    let language = request
        .language
        .as_deref()
        .map(str::trim)
        .unwrap_or(config.language())
        .to_owned();
    let mut cancellation = state.register(&request.request_id)?;
    let result = transcribe(&app, &config, &request, &language, &mut cancellation).await;
    state.complete(&request.request_id);
    result.map(|transcript| WhisperTranscribeResponse {
        request_id: request.request_id,
        transcript,
        language: if language == "auto" {
            None
        } else {
            Some(language)
        },
        duration_ms: None,
        provider: "whisper-cpp".to_owned(),
    })
}

#[tauri::command]
pub fn whisper_cancel(
    state: State<'_, ActiveTranscriptions>,
    request_id: String,
) -> Result<WhisperCancelResponse, WhisperError> {
    validate_request_id(&request_id)?;
    let cancelled = state.cancel(&request_id);
    Ok(WhisperCancelResponse {
        request_id,
        cancelled,
    })
}

#[cfg(test)]
mod tests {
    use super::ActiveTranscriptions;

    #[tokio::test]
    async fn cancellation_is_request_scoped_and_removes_registration() {
        let state = ActiveTranscriptions::default();
        let mut first = state.register("first").ok().expect("first should register");
        let second = state
            .register("second")
            .ok()
            .expect("second should register");
        assert!(state.cancel("first"));
        first.changed().await.expect("cancel should signal");
        assert!(*first.borrow());
        assert!(!*second.borrow());
        assert!(!state.cancel("first"));
    }
}
