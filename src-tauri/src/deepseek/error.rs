use serde::Serialize;

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeepSeekError {
    pub code: String,
    pub message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub http_status: Option<u16>,
    pub request_id: String,
}

impl DeepSeekError {
    pub fn new(
        request_id: impl Into<String>,
        code: &str,
        message: &str,
        http_status: Option<u16>,
    ) -> Self {
        Self {
            code: code.to_owned(),
            message: message.to_owned(),
            http_status,
            request_id: request_id.into(),
        }
    }

    pub fn configuration(request_id: &str, message: &str) -> Self {
        Self::new(request_id, "CONFIGURATION_ERROR", message, None)
    }

    pub fn validation(request_id: &str, message: &str) -> Self {
        Self::new(request_id, "VALIDATION_ERROR", message, None)
    }

    pub fn cancelled(request_id: &str) -> Self {
        Self::new(
            request_id,
            "CANCELLED",
            "DeepSeek request was cancelled",
            None,
        )
    }

    pub fn timeout(request_id: &str) -> Self {
        Self::new(request_id, "TIMEOUT", "DeepSeek request timed out", None)
    }

    pub fn network(request_id: &str) -> Self {
        Self::new(
            request_id,
            "NETWORK_ERROR",
            "Unable to reach DeepSeek",
            None,
        )
    }

    pub fn invalid_response(request_id: &str) -> Self {
        Self::new(
            request_id,
            "INVALID_RESPONSE",
            "DeepSeek returned an invalid response",
            None,
        )
    }

    pub fn unknown(request_id: &str) -> Self {
        Self::new(request_id, "UNKNOWN_ERROR", "DeepSeek request failed", None)
    }

    pub fn from_status(request_id: &str, status: u16) -> Self {
        let (code, message) = match status {
            400 => ("BAD_REQUEST", "DeepSeek rejected the request"),
            401 => ("UNAUTHORIZED", "DeepSeek authentication failed"),
            403 => ("FORBIDDEN", "DeepSeek access was forbidden"),
            429 => ("RATE_LIMITED", "DeepSeek rate limit was reached"),
            500..=599 => ("SERVER_ERROR", "DeepSeek service is unavailable"),
            _ => ("NETWORK_ERROR", "DeepSeek request failed"),
        };
        Self::new(request_id, code, message, Some(status))
    }
}
