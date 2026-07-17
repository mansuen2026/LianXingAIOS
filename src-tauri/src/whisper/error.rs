use serde::Serialize;

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WhisperError {
    pub code: String,
    pub message: String,
    pub request_id: String,
}

impl WhisperError {
    pub fn new(request_id: impl Into<String>, code: &str, message: &str) -> Self {
        Self {
            code: code.to_owned(),
            message: message.to_owned(),
            request_id: request_id.into(),
        }
    }

    pub fn not_configured(request_id: &str) -> Self {
        Self::new(
            request_id,
            "WHISPER_NOT_CONFIGURED",
            "Local speech recognition is not configured",
        )
    }

    pub fn executable_missing(request_id: &str) -> Self {
        Self::new(
            request_id,
            "WHISPER_EXECUTABLE_NOT_FOUND",
            "The local speech recognition executable was not found",
        )
    }

    pub fn model_missing(request_id: &str) -> Self {
        Self::new(
            request_id,
            "WHISPER_MODEL_NOT_FOUND",
            "The local speech recognition model was not found",
        )
    }

    pub fn ffmpeg_missing(request_id: &str) -> Self {
        Self::new(
            request_id,
            "FFMPEG_NOT_FOUND",
            "FFmpeg is required for local speech recognition",
        )
    }

    pub fn conversion_failed(request_id: &str) -> Self {
        Self::new(
            request_id,
            "AUDIO_CONVERSION_FAILED",
            "The recorded audio could not be prepared",
        )
    }

    pub fn transcription_failed(request_id: &str) -> Self {
        Self::new(
            request_id,
            "WHISPER_EXECUTION_FAILED",
            "Local speech recognition failed",
        )
    }

    pub fn timeout(request_id: &str) -> Self {
        Self::new(
            request_id,
            "WHISPER_TIMEOUT",
            "Local speech recognition timed out",
        )
    }

    pub fn cancelled(request_id: &str) -> Self {
        Self::new(
            request_id,
            "CANCELLED",
            "Local speech recognition was cancelled",
        )
    }

    pub fn empty_transcript(request_id: &str) -> Self {
        Self::new(
            request_id,
            "EMPTY_TRANSCRIPT",
            "Local speech recognition returned no text",
        )
    }

    pub fn invalid_audio(request_id: &str) -> Self {
        Self::new(request_id, "INVALID_AUDIO", "The recorded audio is invalid")
    }

    pub fn unknown(request_id: &str) -> Self {
        Self::new(
            request_id,
            "UNKNOWN_STT_ERROR",
            "Local speech recognition could not be completed",
        )
    }

    pub fn health_failed(request_id: &str) -> Self {
        Self::new(
            request_id,
            "WHISPER_HEALTH_FAILED",
            "Local speech recognition health validation failed",
        )
    }
}
