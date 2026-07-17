use std::{
    env,
    path::{Path, PathBuf},
    time::Duration,
};

use super::error::CodexExecutionError;

const DEFAULT_TIMEOUT_MS: u64 = 900_000;
const DEFAULT_MAX_OUTPUT_BYTES: usize = 10_485_760;
const MAX_TIMEOUT_MS: u64 = 900_000;
const MIN_OUTPUT_BYTES: usize = 1024;
const MAX_OUTPUT_BYTES: usize = 10_485_760;

pub struct CodexConfig {
    executable: PathBuf,
    timeout: Duration,
    max_output_bytes: usize,
}

impl CodexConfig {
    pub fn load() -> Result<Self, CodexExecutionError> {
        let _ = dotenvy::dotenv();
        let executable = env::var_os("CODEX_CLI_PATH")
            .filter(|v| !v.is_empty())
            .map(PathBuf::from)
            .or_else(find_native_codex)
            .ok_or_else(CodexExecutionError::not_installed)?;
        if !executable.is_file() || !is_codex_name(&executable) {
            return Err(CodexExecutionError::not_installed());
        }
        let timeout_ms = env::var("CODEX_TIMEOUT_MS")
            .ok()
            .and_then(|v| v.parse().ok())
            .filter(|v| *v > 0 && *v <= MAX_TIMEOUT_MS)
            .unwrap_or(DEFAULT_TIMEOUT_MS);
        let max_output_bytes = env::var("CODEX_MAX_OUTPUT_BYTES")
            .ok()
            .and_then(|v| v.parse().ok())
            .filter(|v| (MIN_OUTPUT_BYTES..=MAX_OUTPUT_BYTES).contains(v))
            .unwrap_or(DEFAULT_MAX_OUTPUT_BYTES);
        Ok(Self {
            executable,
            timeout: Duration::from_millis(timeout_ms),
            max_output_bytes,
        })
    }
    pub fn executable(&self) -> &Path {
        &self.executable
    }
    pub fn timeout(&self, requested: Option<u64>) -> Duration {
        requested
            .filter(|v| *v > 0)
            .map(|v| Duration::from_millis(v.min(self.timeout.as_millis() as u64)))
            .unwrap_or(self.timeout)
    }
    pub fn max_output_bytes(&self) -> usize {
        self.max_output_bytes
    }
}

fn is_codex_name(path: &Path) -> bool {
    path.file_stem()
        .and_then(|v| v.to_str())
        .is_some_and(|v| v.eq_ignore_ascii_case("codex"))
}

fn find_native_codex() -> Option<PathBuf> {
    let path = env::var_os("PATH")?;
    for directory in env::split_paths(&path) {
        #[cfg(windows)]
        let candidates = [directory.join("codex.exe")];
        #[cfg(not(windows))]
        let candidates = [directory.join("codex")];
        if let Some(found) = candidates.into_iter().find(|candidate| candidate.is_file()) {
            return Some(found);
        }
    }
    #[cfg(windows)]
    if let Some(app_data) = env::var_os("APPDATA") {
        let vendor = PathBuf::from(app_data).join("npm/node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe");
        if vendor.is_file() {
            return Some(vendor);
        }
    }
    None
}
