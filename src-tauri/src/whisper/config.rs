use std::{env, path::PathBuf, time::Duration};

use super::error::WhisperError;

const DEFAULT_LANGUAGE: &str = "auto";
const DEFAULT_THREADS: usize = 4;
const DEFAULT_TIMEOUT_MS: u64 = 120_000;
const MAX_THREADS: usize = 32;
const MAX_TIMEOUT_MS: u64 = 300_000;

pub struct WhisperConfig {
    executable: PathBuf,
    model: PathBuf,
    ffmpeg: PathBuf,
    language: String,
    threads: usize,
    timeout: Duration,
}

impl WhisperConfig {
    pub fn load(request_id: &str) -> Result<Self, WhisperError> {
        let _ = dotenvy::dotenv();
        let executable = required_path("WHISPER_CPP_PATH", request_id)?;
        if !executable.is_file() {
            return Err(WhisperError::executable_missing(request_id));
        }
        let model = required_path("WHISPER_MODEL_PATH", request_id)?;
        if !model.is_file() {
            return Err(WhisperError::model_missing(request_id));
        }

        let ffmpeg = env::var_os("FFMPEG_PATH")
            .filter(|value| !value.is_empty())
            .map(PathBuf::from)
            .unwrap_or_else(|| PathBuf::from("ffmpeg"));
        if ffmpeg.components().count() > 1 && !ffmpeg.is_file() {
            return Err(WhisperError::ffmpeg_missing(request_id));
        }

        let language = env::var("WHISPER_LANGUAGE")
            .unwrap_or_else(|_| DEFAULT_LANGUAGE.to_owned())
            .trim()
            .to_owned();
        if language.is_empty()
            || !language
                .chars()
                .all(|character| character.is_ascii_alphanumeric() || character == '-')
        {
            return Err(WhisperError::not_configured(request_id));
        }
        let threads = env::var("WHISPER_THREADS")
            .ok()
            .and_then(|value| value.parse::<usize>().ok())
            .filter(|value| (1..=MAX_THREADS).contains(value))
            .unwrap_or(DEFAULT_THREADS);
        let timeout_ms = env::var("WHISPER_TIMEOUT_MS")
            .ok()
            .and_then(|value| value.parse::<u64>().ok())
            .filter(|value| *value > 0 && *value <= MAX_TIMEOUT_MS)
            .unwrap_or(DEFAULT_TIMEOUT_MS);

        Ok(Self {
            executable,
            model,
            ffmpeg,
            language,
            threads,
            timeout: Duration::from_millis(timeout_ms),
        })
    }

    pub fn executable(&self) -> &PathBuf {
        &self.executable
    }

    pub fn model(&self) -> &PathBuf {
        &self.model
    }

    pub fn ffmpeg(&self) -> &PathBuf {
        &self.ffmpeg
    }

    pub fn language(&self) -> &str {
        &self.language
    }

    pub fn threads(&self) -> usize {
        self.threads
    }

    pub fn timeout(&self) -> Duration {
        self.timeout
    }
}

fn required_path(variable: &str, request_id: &str) -> Result<PathBuf, WhisperError> {
    env::var_os(variable)
        .filter(|value| !value.is_empty())
        .map(PathBuf::from)
        .ok_or_else(|| WhisperError::not_configured(request_id))
}

#[cfg(test)]
mod tests {
    use std::env;

    use super::WhisperConfig;

    #[test]
    fn missing_configuration_returns_a_safe_error_without_running_a_process() {
        if env::var_os("WHISPER_CPP_PATH").is_some() && env::var_os("WHISPER_MODEL_PATH").is_some()
        {
            return;
        }

        let error = WhisperConfig::load("health")
            .err()
            .expect("missing configuration should fail");
        assert!(matches!(
            error.code.as_str(),
            "WHISPER_NOT_CONFIGURED" | "WHISPER_EXECUTABLE_NOT_FOUND" | "WHISPER_MODEL_NOT_FOUND"
        ));
        let serialized = serde_json::to_string(&error).expect("safe error should serialize");
        assert!(!serialized.contains("WHISPER_CPP_PATH"));
        assert!(!serialized.contains("WHISPER_MODEL_PATH"));
    }
}
