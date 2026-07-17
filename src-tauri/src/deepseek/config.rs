use std::{env, time::Duration};

use reqwest::Url;

use super::error::DeepSeekError;

const DEFAULT_BASE_URL: &str = "https://api.deepseek.com";
const DEFAULT_MODEL: &str = "deepseek-chat";
const DEFAULT_TIMEOUT_MS: u64 = 60_000;
const CHAT_COMPLETIONS_PATH: &str = "chat/completions";

pub struct DeepSeekConfig {
    api_key: String,
    endpoint: Url,
    model: String,
    timeout: Duration,
}

impl DeepSeekConfig {
    pub fn load(request_id: &str) -> Result<Self, DeepSeekError> {
        let _ = dotenvy::dotenv();
        let api_key = env::var("DEEPSEEK_API_KEY")
            .unwrap_or_default()
            .trim()
            .to_owned();
        if api_key.is_empty() {
            return Err(DeepSeekError::configuration(
                request_id,
                "DeepSeek is not configured",
            ));
        }

        let base_url =
            env::var("DEEPSEEK_BASE_URL").unwrap_or_else(|_| DEFAULT_BASE_URL.to_owned());
        let mut endpoint = Url::parse(base_url.trim()).map_err(|_| {
            DeepSeekError::configuration(request_id, "DeepSeek base URL is invalid")
        })?;
        if endpoint.scheme() != "http" && endpoint.scheme() != "https" {
            return Err(DeepSeekError::configuration(
                request_id,
                "DeepSeek base URL must use HTTP or HTTPS",
            ));
        }
        let normalized_path = endpoint.path().trim_end_matches('/');
        if !normalized_path.ends_with(CHAT_COMPLETIONS_PATH) {
            let path = if normalized_path.is_empty() {
                format!("/{CHAT_COMPLETIONS_PATH}")
            } else {
                format!("{normalized_path}/{CHAT_COMPLETIONS_PATH}")
            };
            endpoint.set_path(&path);
        }

        let model = env::var("DEEPSEEK_MODEL")
            .unwrap_or_else(|_| DEFAULT_MODEL.to_owned())
            .trim()
            .to_owned();
        if model.is_empty() {
            return Err(DeepSeekError::configuration(
                request_id,
                "DeepSeek model is not configured",
            ));
        }

        let timeout_ms = env::var("DEEPSEEK_TIMEOUT_MS")
            .ok()
            .and_then(|value| value.parse::<u64>().ok())
            .filter(|value| *value > 0)
            .unwrap_or(DEFAULT_TIMEOUT_MS);

        Ok(Self {
            api_key,
            endpoint,
            model,
            timeout: Duration::from_millis(timeout_ms),
        })
    }

    pub fn api_key(&self) -> &str {
        &self.api_key
    }

    pub fn endpoint(&self) -> &Url {
        &self.endpoint
    }

    pub fn model(&self) -> &str {
        &self.model
    }

    pub fn timeout(&self) -> Duration {
        self.timeout
    }
}

#[cfg(test)]
mod tests {
    use std::env;

    use super::DeepSeekConfig;

    #[test]
    fn missing_key_returns_a_safe_configuration_error() {
        let _ = dotenvy::dotenv();
        if env::var_os("DEEPSEEK_API_KEY").is_some() {
            return;
        }

        let error = DeepSeekConfig::load("health")
            .err()
            .expect("missing key should fail configuration");
        assert_eq!(error.code, "CONFIGURATION_ERROR");
        assert_eq!(error.request_id, "health");

        let serialized = serde_json::to_string(&error).expect("safe error should serialize");
        assert!(!serialized.contains("DEEPSEEK_API_KEY"));
        assert!(!serialized.contains("Authorization"));
        assert!(!serialized.contains("Bearer"));
    }
}
