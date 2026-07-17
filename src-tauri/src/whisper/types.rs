use serde::{Deserialize, Serialize};

use super::error::WhisperError;

pub const MAX_AUDIO_SIZE_BYTES: usize = 25 * 1024 * 1024;
const MAX_REQUEST_ID_CHARS: usize = 128;
const MAX_LANGUAGE_CHARS: usize = 32;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WhisperTranscribeRequest {
    pub request_id: String,
    pub audio: Vec<u8>,
    pub mime_type: String,
    pub language: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WhisperTranscribeResponse {
    pub request_id: String,
    pub transcript: String,
    pub language: Option<String>,
    pub duration_ms: Option<u64>,
    pub provider: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WhisperHealthResponse {
    pub configured: bool,
    pub message: String,
    pub provider: String,
    pub code: Option<String>,
    pub component: String,
    pub language: Option<String>,
    pub threads: Option<usize>,
    pub timeout_ms: Option<u64>,
    pub checks: Vec<WhisperHealthCheck>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WhisperHealthCheck {
    pub id: String,
    pub label: String,
    pub status: String,
    pub message: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WhisperCancelResponse {
    pub request_id: String,
    pub cancelled: bool,
}

impl WhisperTranscribeRequest {
    pub fn validate(&self) -> Result<(), WhisperError> {
        validate_request_id(&self.request_id)?;
        if self.audio.is_empty() || self.audio.len() > MAX_AUDIO_SIZE_BYTES {
            return Err(WhisperError::invalid_audio(&self.request_id));
        }
        if !matches!(
            self.mime_type.split(';').next().unwrap_or_default(),
            "audio/webm" | "audio/ogg"
        ) {
            return Err(WhisperError::invalid_audio(&self.request_id));
        }
        if let Some(language) = &self.language {
            let valid = !language.trim().is_empty()
                && language.chars().count() <= MAX_LANGUAGE_CHARS
                && language
                    .chars()
                    .all(|character| character.is_ascii_alphanumeric() || character == '-');
            if !valid {
                return Err(WhisperError::invalid_audio(&self.request_id));
            }
        }
        Ok(())
    }
}

pub fn validate_request_id(request_id: &str) -> Result<(), WhisperError> {
    let valid = !request_id.is_empty()
        && request_id.chars().count() <= MAX_REQUEST_ID_CHARS
        && request_id
            .chars()
            .all(|character| character.is_ascii_alphanumeric() || matches!(character, '-' | '_'));
    if valid {
        Ok(())
    } else {
        Err(WhisperError::invalid_audio("invalid"))
    }
}

#[cfg(test)]
mod tests {
    use super::{WhisperTranscribeRequest, MAX_AUDIO_SIZE_BYTES};

    fn request() -> WhisperTranscribeRequest {
        WhisperTranscribeRequest {
            request_id: "request-1".to_owned(),
            audio: vec![1, 2, 3],
            mime_type: "audio/webm;codecs=opus".to_owned(),
            language: None,
        }
    }

    #[test]
    fn accepts_supported_audio() {
        assert!(request().validate().is_ok());
    }

    #[test]
    fn rejects_empty_oversized_and_unsupported_audio() {
        let mut empty = request();
        empty.audio.clear();
        assert!(empty.validate().is_err());

        let mut oversized = request();
        oversized.audio = vec![0; MAX_AUDIO_SIZE_BYTES + 1];
        assert!(oversized.validate().is_err());

        let mut unsupported = request();
        unsupported.mime_type = "audio/wav".to_owned();
        assert!(unsupported.validate().is_err());

        let mut invalid_language = request();
        invalid_language.language = Some("../../unsafe".to_owned());
        assert!(invalid_language.validate().is_err());
    }
}
