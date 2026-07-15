use std::time::Duration;

use reqwest::Client;
use tauri::{AppHandle, Emitter};
use tokio::sync::watch;

use super::{
    config::DeepSeekConfig,
    error::DeepSeekError,
    types::{
        DeepSeekApiRequest, DeepSeekApiResponse, DeepSeekChatRequest, DeepSeekStreamData,
        DeepSeekStreamEvent,
    },
};

pub const STREAM_EVENT_NAME: &str = "deepseek-stream";

pub async fn send_chat(
    app: &AppHandle,
    config: &DeepSeekConfig,
    request: &DeepSeekChatRequest,
    model: &str,
    timeout: Duration,
    mut cancellation: watch::Receiver<bool>,
) -> Result<String, DeepSeekError> {
    let client = Client::builder()
        .timeout(timeout)
        .build()
        .map_err(|_| DeepSeekError::unknown(&request.request_id))?;
    let payload = DeepSeekApiRequest {
        model,
        messages: &request.messages,
        stream: request.stream,
    };
    let send = client
        .post(config.endpoint().clone())
        .bearer_auth(config.api_key())
        .json(&payload)
        .send();

    let response = tokio::select! {
        _ = cancellation.changed() => return Err(DeepSeekError::cancelled(&request.request_id)),
        result = send => result.map_err(|error| map_reqwest_error(&request.request_id, &error))?,
    };
    let status = response.status();
    if !status.is_success() {
        return Err(DeepSeekError::from_status(
            &request.request_id,
            status.as_u16(),
        ));
    }

    if request.stream {
        read_stream(app, response, request, cancellation).await
    } else {
        let parsed = tokio::select! {
            _ = cancellation.changed() => return Err(DeepSeekError::cancelled(&request.request_id)),
            result = response.json::<DeepSeekApiResponse>() => {
                result.map_err(|_| DeepSeekError::invalid_response(&request.request_id))?
            },
        };
        parsed
            .choices
            .first()
            .and_then(|choice| choice.message.content.as_deref())
            .filter(|content| !content.is_empty())
            .map(str::to_owned)
            .ok_or_else(|| DeepSeekError::invalid_response(&request.request_id))
    }
}

async fn read_stream(
    app: &AppHandle,
    mut response: reqwest::Response,
    request: &DeepSeekChatRequest,
    mut cancellation: watch::Receiver<bool>,
) -> Result<String, DeepSeekError> {
    let mut buffer = Vec::<u8>::new();
    let mut received_content = false;

    loop {
        let chunk = tokio::select! {
            _ = cancellation.changed() => return Err(DeepSeekError::cancelled(&request.request_id)),
            result = response.chunk() => result.map_err(|error| map_reqwest_error(&request.request_id, &error))?,
        };
        let Some(chunk) = chunk else { break };
        buffer.extend_from_slice(&chunk);

        while let Some(newline) = buffer.iter().position(|byte| *byte == b'\n') {
            let line = buffer.drain(..=newline).collect::<Vec<_>>();
            match process_stream_line(&line, &request.request_id)? {
                StreamLine::Content(content) => {
                    received_content = true;
                    emit_event(app, &request.request_id, "chunk", Some(content), None)?;
                }
                StreamLine::Done => {
                    emit_event(app, &request.request_id, "done", None, None)?;
                    return Ok(String::new());
                }
                StreamLine::Ignore => {}
            }
        }
    }

    if !buffer.is_empty() {
        if let StreamLine::Content(content) = process_stream_line(&buffer, &request.request_id)? {
            received_content = true;
            emit_event(app, &request.request_id, "chunk", Some(content), None)?;
        }
    }
    if !received_content {
        return Err(DeepSeekError::invalid_response(&request.request_id));
    }
    emit_event(app, &request.request_id, "done", None, None)?;
    Ok(String::new())
}

enum StreamLine {
    Content(String),
    Done,
    Ignore,
}

fn process_stream_line(line: &[u8], request_id: &str) -> Result<StreamLine, DeepSeekError> {
    let line = std::str::from_utf8(line)
        .map_err(|_| DeepSeekError::invalid_response(request_id))?
        .trim();
    let Some(data) = line.strip_prefix("data:") else {
        return Ok(StreamLine::Ignore);
    };
    let data = data.trim();
    if data.is_empty() {
        return Ok(StreamLine::Ignore);
    }
    if data == "[DONE]" {
        return Ok(StreamLine::Done);
    }
    let parsed: DeepSeekStreamData =
        serde_json::from_str(data).map_err(|_| DeepSeekError::invalid_response(request_id))?;
    Ok(parsed
        .choices
        .first()
        .and_then(|choice| choice.delta.content.as_deref())
        .filter(|content| !content.is_empty())
        .map(|content| StreamLine::Content(content.to_owned()))
        .unwrap_or(StreamLine::Ignore))
}

pub fn emit_terminal_error(app: &AppHandle, error: &DeepSeekError) {
    let kind = if error.code == "CANCELLED" {
        "cancelled"
    } else {
        "error"
    };
    let _ = emit_event(app, &error.request_id, kind, None, Some(error.clone()));
}

fn emit_event(
    app: &AppHandle,
    request_id: &str,
    kind: &str,
    content: Option<String>,
    error: Option<DeepSeekError>,
) -> Result<(), DeepSeekError> {
    app.emit(
        STREAM_EVENT_NAME,
        DeepSeekStreamEvent {
            request_id: request_id.to_owned(),
            kind: kind.to_owned(),
            content,
            error,
        },
    )
    .map_err(|_| DeepSeekError::unknown(request_id))
}

fn map_reqwest_error(request_id: &str, error: &reqwest::Error) -> DeepSeekError {
    if error.is_timeout() {
        DeepSeekError::timeout(request_id)
    } else if let Some(status) = error.status() {
        DeepSeekError::from_status(request_id, status.as_u16())
    } else {
        DeepSeekError::network(request_id)
    }
}

#[cfg(test)]
mod tests {
    use super::{process_stream_line, StreamLine};

    #[test]
    fn parses_stream_content_and_done_without_provider_secrets() {
        let content = br#"data: {"choices":[{"delta":{"content":"hello"}}]}"#;
        assert!(matches!(
            process_stream_line(content, "request-1")
                .ok()
                .expect("content event should parse"),
            StreamLine::Content(value) if value == "hello"
        ));
        assert!(matches!(
            process_stream_line(b"data: [DONE]", "request-1")
                .ok()
                .expect("done event should parse"),
            StreamLine::Done
        ));
    }
}
