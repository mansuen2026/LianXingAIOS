use std::{collections::HashMap, sync::Mutex};

use tauri::{AppHandle, State};
use tokio::sync::watch;

use super::{
    config::WhisperConfig,
    error::WhisperError,
    process::{check_health, transcribe},
    types::{
        validate_request_id, WhisperCancelResponse, WhisperHealthCheck, WhisperHealthResponse,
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
    match WhisperConfig::load("health") {
        Ok(config) => {
            let language = config.language().to_owned();
            let threads = config.threads();
            let timeout_ms = config.timeout().as_millis() as u64;
            match check_health(&app, &config).await {
                Ok(()) => WhisperHealthResponse {
                    configured: true,
                    message: "Local speech recognition is available".to_owned(),
                    provider: "whisper-cpp".to_owned(),
                    code: None,
                    component: "ready".to_owned(),
                    language: Some(language.clone()),
                    threads: Some(threads),
                    timeout_ms: Some(timeout_ms),
                    checks: vec![
                        health_check(
                            "executable_exists",
                            "Whisper executable exists",
                            "PASS",
                            "Configured executable was found.",
                        ),
                        health_check(
                            "executable_runnable",
                            "Whisper executable is runnable",
                            "PASS",
                            "Executable responded to a health probe.",
                        ),
                        health_check(
                            "model_exists",
                            "Model exists",
                            "PASS",
                            "Configured model file was found.",
                        ),
                        health_check(
                            "model_readable",
                            "Model is readable",
                            "PASS",
                            "Model file can be opened for reading.",
                        ),
                        health_check(
                            "ffmpeg_exists",
                            "FFmpeg exists",
                            "PASS",
                            "FFmpeg command was found.",
                        ),
                        health_check(
                            "temporary_directory_writable",
                            "Temporary directory is writable",
                            "PASS",
                            "Application cache accepted a temporary probe.",
                        ),
                        health_check("language", "Language", "PASS", &language),
                        health_check("threads", "Threads", "PASS", &threads.to_string()),
                        health_check("timeout", "Timeout", "PASS", &format!("{timeout_ms} ms")),
                    ],
                },
                Err(error) => health_failure(error),
            }
        }
        Err(error) => health_failure(error),
    }
}

fn health_failure(error: WhisperError) -> WhisperHealthResponse {
    #[cfg(debug_assertions)]
    eprintln!("Whisper health failed: {}", error.code);
    let code = error.code;
    let component = match code.as_str() {
        "WHISPER_EXECUTABLE_NOT_FOUND" => "executable",
        "WHISPER_MODEL_NOT_FOUND" => "model",
        "FFMPEG_NOT_FOUND" => "ffmpeg",
        "WHISPER_NOT_CONFIGURED" => "configuration",
        _ => "health",
    }
    .to_owned();
    WhisperHealthResponse {
        configured: false,
        message: error.message,
        provider: "whisper-cpp".to_owned(),
        component,
        code: Some(code.clone()),
        language: None,
        threads: None,
        timeout_ms: None,
        checks: failure_checks(&code),
    }
}

fn health_check(id: &str, label: &str, status: &str, message: &str) -> WhisperHealthCheck {
    WhisperHealthCheck {
        id: id.to_owned(),
        label: label.to_owned(),
        status: status.to_owned(),
        message: message.to_owned(),
    }
}

fn failure_checks(code: &str) -> Vec<WhisperHealthCheck> {
    let failed = match code {
        "WHISPER_EXECUTABLE_NOT_FOUND" | "WHISPER_NOT_CONFIGURED" => Some("executable_exists"),
        "WHISPER_MODEL_NOT_FOUND" => Some("model_exists"),
        "FFMPEG_NOT_FOUND" => Some("ffmpeg_exists"),
        _ => Some("temporary_directory_writable"),
    };
    [
        ("executable_exists", "Whisper executable exists"),
        ("executable_runnable", "Whisper executable is runnable"),
        ("model_exists", "Model exists"),
        ("model_readable", "Model is readable"),
        ("ffmpeg_exists", "FFmpeg exists"),
        (
            "temporary_directory_writable",
            "Temporary directory is writable",
        ),
        ("language", "Language"),
        ("threads", "Threads"),
        ("timeout", "Timeout"),
    ]
    .into_iter()
    .map(|(id, label)| {
        if failed == Some(id) {
            health_check(id, label, "ERROR", code)
        } else {
            health_check(
                id,
                label,
                "UNKNOWN",
                "Not checked because an earlier health requirement failed.",
            )
        }
    })
    .collect()
}

#[tauri::command]
pub async fn whisper_transcribe(
    app: AppHandle,
    state: State<'_, ActiveTranscriptions>,
    request: WhisperTranscribeRequest,
) -> Result<WhisperTranscribeResponse, WhisperError> {
    #[cfg(debug_assertions)]
    eprintln!("Whisper transcription invoked");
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
