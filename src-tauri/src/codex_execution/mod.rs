pub(crate) mod commands;
mod config;
mod error;
mod process;
mod registry;
mod types;

pub use registry::CodexProcessRegistry;

fn process_timestamp() -> String {
    use std::time::{SystemTime, UNIX_EPOCH};
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|v| v.as_millis().to_string())
        .unwrap_or_else(|_| "0".into())
}
