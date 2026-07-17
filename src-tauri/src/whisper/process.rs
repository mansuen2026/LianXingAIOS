use std::{path::PathBuf, process::Stdio, time::Duration};

use tauri::{AppHandle, Manager};
use tokio::{
    fs,
    io::{AsyncRead, AsyncReadExt},
    process::Command,
    sync::watch,
    time,
};

use super::{config::WhisperConfig, error::WhisperError, types::WhisperTranscribeRequest};

const MAX_PROCESS_OUTPUT_BYTES: u64 = 1024 * 1024;

pub async fn check_health(app: &AppHandle, config: &WhisperConfig) -> Result<(), WhisperError> {
    let cache = cache_directory(app, "health")?;
    fs::create_dir_all(&cache)
        .await
        .map_err(|_| WhisperError::health_failed("health"))?;
    let probe = cache.join("health-check.tmp");
    fs::write(&probe, b"health")
        .await
        .map_err(|_| WhisperError::health_failed("health"))?;
    let _ = fs::remove_file(&probe).await;

    fs::File::open(config.model())
        .await
        .map_err(|_| WhisperError::model_missing("health"))?;

    let mut command = Command::new(config.ffmpeg());
    command.arg("-version");
    let (_sender, mut receiver) = watch::channel(false);
    run_command(
        &mut command,
        Duration::from_secs(10),
        &mut receiver,
        "health",
        WhisperError::ffmpeg_missing,
    )
    .await?;

    let mut whisper = Command::new(config.executable());
    whisper.arg("--help");
    run_command(
        &mut whisper,
        Duration::from_secs(10),
        &mut receiver,
        "health",
        WhisperError::executable_missing,
    )
    .await
}

pub async fn transcribe(
    app: &AppHandle,
    config: &WhisperConfig,
    request: &WhisperTranscribeRequest,
    language: &str,
    cancellation: &mut watch::Receiver<bool>,
) -> Result<String, WhisperError> {
    let cache = cache_directory(app, &request.request_id)?;
    fs::create_dir_all(&cache)
        .await
        .map_err(|_| WhisperError::unknown(&request.request_id))?;
    let extension = if request.mime_type.starts_with("audio/ogg") {
        "ogg"
    } else {
        "webm"
    };
    let input = cache.join(format!("{}-input.{extension}", request.request_id));
    let wav = cache.join(format!("{}-audio.wav", request.request_id));
    let output_base = cache.join(format!("{}-transcript", request.request_id));
    let transcript_file = output_base.with_extension("txt");
    let temporary_files =
        TemporaryFiles::new(vec![input.clone(), wav.clone(), transcript_file.clone()]);

    fs::write(&input, &request.audio)
        .await
        .map_err(|_| WhisperError::invalid_audio(&request.request_id))?;

    let mut ffmpeg = Command::new(config.ffmpeg());
    ffmpeg.args(["-y", "-hide_banner", "-loglevel", "error", "-i"]);
    ffmpeg.arg(&input);
    ffmpeg.args(["-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le"]);
    ffmpeg.arg(&wav);
    run_command(
        &mut ffmpeg,
        config.timeout(),
        cancellation,
        &request.request_id,
        WhisperError::conversion_failed,
    )
    .await?;

    let mut whisper = Command::new(config.executable());
    whisper.arg("-m").arg(config.model());
    whisper.arg("-f").arg(&wav);
    whisper.args(["-l", language, "-t", &config.threads().to_string()]);
    whisper.arg("-otxt").arg("-of").arg(&output_base);
    run_command(
        &mut whisper,
        config.timeout(),
        cancellation,
        &request.request_id,
        WhisperError::transcription_failed,
    )
    .await?;

    let transcript = fs::read_to_string(&transcript_file)
        .await
        .map_err(|_| WhisperError::transcription_failed(&request.request_id))?;
    drop(temporary_files);
    let transcript = transcript.trim().to_owned();
    if transcript.is_empty() {
        return Err(WhisperError::empty_transcript(&request.request_id));
    }
    Ok(transcript)
}

async fn run_command(
    command: &mut Command,
    timeout: Duration,
    cancellation: &mut watch::Receiver<bool>,
    request_id: &str,
    failure: fn(&str) -> WhisperError,
) -> Result<(), WhisperError> {
    command
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true);
    let mut child = command.spawn().map_err(|_| failure(request_id))?;
    let stdout = child.stdout.take();
    let stderr = child.stderr.take();
    let stdout_task = tokio::spawn(read_limited(stdout));
    let stderr_task = tokio::spawn(read_limited(stderr));

    let status_result = tokio::select! {
        _ = cancellation.changed() => {
            terminate(&mut child).await;
            Err(WhisperError::cancelled(request_id))
        },
        result = time::timeout(timeout, child.wait()) => match result {
            Ok(Ok(status)) => Ok(status),
            Ok(Err(_)) => Err(failure(request_id)),
            Err(_) => {
                terminate(&mut child).await;
                Err(WhisperError::timeout(request_id))
            }
        },
    };
    let _ = stdout_task.await;
    let _ = stderr_task.await;
    let status = status_result?;
    if status.success() {
        Ok(())
    } else {
        Err(failure(request_id))
    }
}

async fn terminate(child: &mut tokio::process::Child) {
    let _ = child.kill().await;
    let _ = child.wait().await;
}

async fn read_limited<R>(reader: Option<R>)
where
    R: AsyncRead + Unpin,
{
    if let Some(reader) = reader {
        let mut output = Vec::new();
        let _ = reader
            .take(MAX_PROCESS_OUTPUT_BYTES)
            .read_to_end(&mut output)
            .await;
    }
}

fn cache_directory(app: &AppHandle, request_id: &str) -> Result<PathBuf, WhisperError> {
    app.path()
        .app_cache_dir()
        .map(|path| path.join("whisper"))
        .map_err(|_| WhisperError::unknown(request_id))
}

struct TemporaryFiles {
    paths: Vec<PathBuf>,
}

impl TemporaryFiles {
    fn new(paths: Vec<PathBuf>) -> Self {
        Self { paths }
    }
}

impl Drop for TemporaryFiles {
    fn drop(&mut self) {
        for path in &self.paths {
            let _ = std::fs::remove_file(path);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::TemporaryFiles;

    #[test]
    fn temporary_files_are_deleted_on_drop() {
        let path = std::env::temp_dir().join("lianxing-whisper-cleanup-test.tmp");
        std::fs::write(&path, b"audio").expect("test file should be created");
        let files = TemporaryFiles::new(vec![path.clone()]);
        drop(files);
        assert!(!path.exists());
    }
}
