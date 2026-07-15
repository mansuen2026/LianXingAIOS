use serde::{Deserialize, Serialize};

use super::error::DeepSeekError;

pub const MAX_MESSAGES: usize = 200;
pub const MAX_CONTENT_CHARS: usize = 100_000;
pub const MAX_TOTAL_CONTENT_CHARS: usize = 500_000;
pub const MAX_REQUEST_ID_CHARS: usize = 128;
pub const MAX_MODEL_CHARS: usize = 200;
pub const MAX_TIMEOUT_MS: u64 = 300_000;

#[derive(Clone, Deserialize, Serialize)]
pub struct DeepSeekMessage {
    pub role: String,
    pub content: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeepSeekChatRequest {
    pub request_id: String,
    pub messages: Vec<DeepSeekMessage>,
    pub model: Option<String>,
    pub timeout_ms: Option<u64>,
    #[serde(default)]
    pub stream: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeepSeekChatResponse {
    pub request_id: String,
    pub content: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeepSeekHealthResponse {
    pub configured: bool,
    pub message: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeepSeekCancelResponse {
    pub request_id: String,
    pub cancelled: bool,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeepSeekStreamEvent {
    pub request_id: String,
    pub kind: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub content: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<DeepSeekError>,
}

#[derive(Serialize)]
pub struct DeepSeekApiRequest<'a> {
    pub model: &'a str,
    pub messages: &'a [DeepSeekMessage],
    pub stream: bool,
}

#[derive(Deserialize)]
pub struct DeepSeekApiResponse {
    pub choices: Vec<DeepSeekChoice>,
}

#[derive(Deserialize)]
pub struct DeepSeekChoice {
    pub message: DeepSeekResponseMessage,
}

#[derive(Deserialize)]
pub struct DeepSeekResponseMessage {
    pub content: Option<String>,
}

#[derive(Deserialize)]
pub struct DeepSeekStreamData {
    pub choices: Vec<DeepSeekStreamChoice>,
}

#[derive(Deserialize)]
pub struct DeepSeekStreamChoice {
    pub delta: DeepSeekStreamDelta,
}

#[derive(Deserialize)]
pub struct DeepSeekStreamDelta {
    pub content: Option<String>,
}

impl DeepSeekChatRequest {
    pub fn validate(&self) -> Result<(), DeepSeekError> {
        validate_request_id(&self.request_id)?;
        if self.messages.is_empty() {
            return Err(DeepSeekError::validation(
                &self.request_id,
                "At least one message is required",
            ));
        }
        if self.messages.len() > MAX_MESSAGES {
            return Err(DeepSeekError::validation(
                &self.request_id,
                "The request contains too many messages",
            ));
        }

        let mut total_chars = 0usize;
        for message in &self.messages {
            if !matches!(message.role.as_str(), "user" | "assistant" | "system") {
                return Err(DeepSeekError::validation(
                    &self.request_id,
                    "A message has an invalid role",
                ));
            }
            let content_chars = message.content.chars().count();
            if content_chars == 0 {
                return Err(DeepSeekError::validation(
                    &self.request_id,
                    "Messages must not be empty",
                ));
            }
            if content_chars > MAX_CONTENT_CHARS {
                return Err(DeepSeekError::validation(
                    &self.request_id,
                    "A message exceeds the content limit",
                ));
            }
            total_chars = total_chars.saturating_add(content_chars);
        }
        if total_chars > MAX_TOTAL_CONTENT_CHARS {
            return Err(DeepSeekError::validation(
                &self.request_id,
                "The request exceeds the total content limit",
            ));
        }
        if let Some(model) = &self.model {
            if model.trim().is_empty() || model.chars().count() > MAX_MODEL_CHARS {
                return Err(DeepSeekError::validation(
                    &self.request_id,
                    "The model is invalid",
                ));
            }
        }
        if let Some(timeout_ms) = self.timeout_ms {
            if timeout_ms == 0 || timeout_ms > MAX_TIMEOUT_MS {
                return Err(DeepSeekError::validation(
                    &self.request_id,
                    "The timeout is outside the allowed range",
                ));
            }
        }
        Ok(())
    }
}

pub fn validate_request_id(request_id: &str) -> Result<(), DeepSeekError> {
    let valid = !request_id.is_empty()
        && request_id.chars().count() <= MAX_REQUEST_ID_CHARS
        && request_id
            .chars()
            .all(|character| character.is_ascii_alphanumeric() || matches!(character, '-' | '_'));
    if valid {
        Ok(())
    } else {
        Err(DeepSeekError::validation(
            "invalid",
            "The request identifier is invalid",
        ))
    }
}

#[cfg(test)]
mod tests {
    use super::{DeepSeekChatRequest, DeepSeekMessage, MAX_CONTENT_CHARS, MAX_MESSAGES};

    fn valid_request() -> DeepSeekChatRequest {
        DeepSeekChatRequest {
            request_id: "request-1".to_owned(),
            messages: vec![DeepSeekMessage {
                role: "user".to_owned(),
                content: "hello".to_owned(),
            }],
            model: None,
            timeout_ms: None,
            stream: false,
        }
    }

    #[test]
    fn accepts_valid_input() {
        assert!(valid_request().validate().is_ok());
    }

    #[test]
    fn rejects_invalid_role_and_limits() {
        let mut request = valid_request();
        request.messages[0].role = "tool".to_owned();
        assert!(request.validate().is_err());

        let mut request = valid_request();
        request.messages = (0..=MAX_MESSAGES)
            .map(|_| DeepSeekMessage {
                role: "user".to_owned(),
                content: "hello".to_owned(),
            })
            .collect();
        assert!(request.validate().is_err());

        let mut request = valid_request();
        request.messages[0].content = "x".repeat(MAX_CONTENT_CHARS + 1);
        assert!(request.validate().is_err());
    }
}
