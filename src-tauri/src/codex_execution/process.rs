use std::{
    path::Path,
    process::Stdio,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};
use tokio::{
    io::{AsyncRead, AsyncReadExt, AsyncWriteExt},
    process::Command,
    sync::watch,
    time,
};

use super::{
    config::CodexConfig,
    error::CodexExecutionError,
    types::{CodexExecutionRequest, CodexExecutionResult, CodexExecutionState},
};

struct CapturedOutput {
    bytes: Vec<u8>,
    truncated: bool,
}

pub async fn version(config: &CodexConfig) -> Result<String, CodexExecutionError> {
    let output = time::timeout(
        Duration::from_secs(10),
        Command::new(config.executable())
            .arg("--version")
            .stdin(Stdio::null())
            .output(),
    )
    .await
    .map_err(|_| CodexExecutionError::not_installed())?
    .map_err(|_| CodexExecutionError::not_installed())?;
    let value = String::from_utf8_lossy(&output.stdout).trim().to_owned();
    if !output.status.success() || !value.to_ascii_lowercase().starts_with("codex-cli ") {
        return Err(CodexExecutionError::not_installed());
    }
    Ok(value)
}

pub async fn execute(
    config: &CodexConfig,
    request: &CodexExecutionRequest,
    root: &Path,
    cancellation: &mut watch::Receiver<bool>,
) -> Result<CodexExecutionResult, CodexExecutionError> {
    let started = Instant::now();
    let started_at = timestamp();
    let mut command = Command::new(config.executable());
    command
        .args([
            "-a",
            "never",
            "-s",
            "workspace-write",
            "exec",
            "--ephemeral",
            "--color",
            "never",
            "-",
        ])
        .current_dir(root)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true);
    let mut child = command
        .spawn()
        .map_err(|_| CodexExecutionError::start(&request.request_id))?;
    let mut stdin = child
        .stdin
        .take()
        .ok_or_else(|| CodexExecutionError::start(&request.request_id))?;
    stdin
        .write_all(request.task_prompt.as_bytes())
        .await
        .map_err(|_| CodexExecutionError::start(&request.request_id))?;
    drop(stdin);
    let stdout = child.stdout.take();
    let stderr = child.stderr.take();
    let stdout_limit = config.max_output_bytes() * 3 / 4;
    let stderr_limit = config.max_output_bytes() - stdout_limit;
    let stdout_task = tokio::spawn(read_limited(stdout, stdout_limit));
    let stderr_task = tokio::spawn(read_limited(stderr, stderr_limit));
    enum Outcome {
        Status(std::process::ExitStatus),
        Cancelled,
        TimedOut,
    }
    let outcome = tokio::select! {
        _=cancellation.changed()=>{terminate(&mut child).await;Outcome::Cancelled},
        result=time::timeout(config.timeout(request.timeout_ms),child.wait())=>match result {
            Ok(Ok(status))=>Outcome::Status(status),
            Ok(Err(_))=>return Err(CodexExecutionError::execution(&request.request_id)),
            Err(_)=>{terminate(&mut child).await;Outcome::TimedOut}
        }
    };
    let stdout = stdout_task.await.unwrap_or(CapturedOutput {
        bytes: Vec::new(),
        truncated: true,
    });
    let stderr = stderr_task.await.unwrap_or(CapturedOutput {
        bytes: Vec::new(),
        truncated: true,
    });
    let stdout_text = redact(&String::from_utf8_lossy(&stdout.bytes));
    let stderr_text = redact(&String::from_utf8_lossy(&stderr.bytes));
    let (status, exit_code, summary) = match outcome {
        Outcome::Cancelled => (
            CodexExecutionState::Cancelled,
            None,
            "Codex execution was cancelled.".to_owned(),
        ),
        Outcome::TimedOut => (
            CodexExecutionState::TimedOut,
            None,
            "Codex execution timed out.".to_owned(),
        ),
        Outcome::Status(exit) => {
            let success = exit.success();
            let summary = if success {
                first_summary(&stdout_text)
            } else {
                "Codex execution failed.".to_owned()
            };
            (
                if success {
                    CodexExecutionState::Completed
                } else {
                    CodexExecutionState::Failed
                },
                exit.code(),
                summary,
            )
        }
    };
    Ok(CodexExecutionResult {
        request_id: request.request_id.clone(),
        status,
        exit_code,
        summary,
        stdout: stdout_text,
        stderr_summary: stderr_text,
        started_at: Some(started_at),
        completed_at: Some(timestamp()),
        duration_ms: started.elapsed().as_millis() as u64,
        truncated: stdout.truncated || stderr.truncated,
    })
}

async fn terminate(child: &mut tokio::process::Child) {
    let _ = child.kill().await;
    let _ = child.wait().await;
}
async fn read_limited<R: AsyncRead + Unpin>(reader: Option<R>, limit: usize) -> CapturedOutput {
    let mut bytes = Vec::new();
    if let Some(reader) = reader {
        let _ = reader
            .take((limit + 1) as u64)
            .read_to_end(&mut bytes)
            .await;
    }
    let truncated = bytes.len() > limit;
    bytes.truncate(limit);
    CapturedOutput { bytes, truncated }
}
fn timestamp() -> String {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|v| v.as_millis().to_string())
        .unwrap_or_else(|_| "0".into())
}
fn first_summary(output: &str) -> String {
    output
        .lines()
        .map(str::trim)
        .find(|line| !line.is_empty())
        .unwrap_or("Codex execution completed.")
        .chars()
        .take(500)
        .collect()
}

pub fn redact(value: &str) -> String {
    value
        .lines()
        .map(|line| {
            let lower = line.to_ascii_lowercase();
            if [
                "api_key=",
                "apikey=",
                "token=",
                "password=",
                "secret=",
                "credential=",
            ]
            .iter()
            .any(|key| lower.contains(key))
            {
                return "[REDACTED SECRET ASSIGNMENT]".to_owned();
            }
            let mut words = line
                .split_whitespace()
                .map(str::to_owned)
                .collect::<Vec<_>>();
            for index in 0..words.len() {
                if words[index].eq_ignore_ascii_case("bearer") && index + 1 < words.len() {
                    words[index + 1] = "[REDACTED]".into()
                }
                if words[index].starts_with("sk-") && words[index].len() > 12 {
                    words[index] = "[REDACTED API KEY]".into()
                }
            }
            words.join(" ")
        })
        .collect::<Vec<_>>()
        .join("\n")
}

#[cfg(test)]
mod tests {
    use super::*;
    #[tokio::test]
    async fn output_is_truncated_to_limit() {
        let data = &b"123456789"[..];
        let output = read_limited(Some(data), 4).await;
        assert_eq!(output.bytes, b"1234");
        assert!(output.truncated);
    }
    #[test]
    fn common_secrets_are_redacted() {
        let value = redact("Authorization: Bearer abcdef\nAPI_KEY=secret\nsk-123456789012345");
        assert!(!value.contains("abcdef"));
        assert!(!value.contains("secret"));
        assert!(!value.contains("sk-123"));
    }
}
