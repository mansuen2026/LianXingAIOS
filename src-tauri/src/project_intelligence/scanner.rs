use super::{
    access::canonical_child,
    error::ProjectIntelligenceError,
    types::{FileMetadata, ProjectScan},
};
use std::{
    collections::BTreeMap,
    fs,
    path::{Path, PathBuf},
    time::UNIX_EPOCH,
};

pub const MAX_SCAN_FILES: usize = 20_000;
pub const MAX_SCAN_DIRECTORIES: usize = 5_000;
pub const MAX_TOTAL_METADATA_BYTES: usize = 10 * 1024 * 1024;
pub const MAX_SCAN_DEPTH: usize = 20;
const MAX_LARGEST_FILES: usize = 20;

const IGNORED_DIRECTORIES: &[&str] = &[
    ".git",
    "node_modules",
    "dist",
    "build",
    "target",
    "coverage",
    ".next",
    ".nuxt",
    "out",
    ".cache",
    ".venv",
    "venv",
    "__pycache__",
    "vendor",
    "tmp",
    "temp",
];

pub fn scan(root: &Path) -> Result<ProjectScan, ProjectIntelligenceError> {
    let mut result = ProjectScan {
        project_name: root
            .file_name()
            .and_then(|v| v.to_str())
            .unwrap_or("project")
            .into(),
        root: root.to_string_lossy().into_owned(),
        file_count: 0,
        directory_count: 0,
        total_bytes: 0,
        languages: BTreeMap::new(),
        largest_files: vec![],
        configuration_files: vec![],
        documentation_files: vec![],
        task_files: vec![],
        ignored_count: 0,
        warnings: vec![],
    };
    let mut stack = vec![(root.to_path_buf(), 0usize)];
    let mut metadata_bytes = 0usize;
    while let Some((directory, depth)) = stack.pop() {
        if depth > MAX_SCAN_DEPTH {
            result.warnings.push("Maximum scan depth reached.".into());
            continue;
        }
        if result.directory_count >= MAX_SCAN_DIRECTORIES {
            result.warnings.push("Directory scan limit reached.".into());
            break;
        }
        result.directory_count += 1;
        let entries = match fs::read_dir(&directory) {
            Ok(v) => v,
            Err(_) => {
                result
                    .warnings
                    .push("A directory could not be read.".into());
                continue;
            }
        };
        for entry in entries.flatten() {
            let path = entry.path();
            let kind = match entry.file_type() {
                Ok(v) => v,
                Err(_) => {
                    result.ignored_count += 1;
                    continue;
                }
            };
            if kind.is_symlink() {
                result.ignored_count += 1;
                continue;
            }
            let name = entry.file_name().to_string_lossy().into_owned();
            if kind.is_dir() {
                if is_ignored_directory(&name) {
                    result.ignored_count += 1;
                } else if canonical_child(root, &path).is_ok() {
                    stack.push((path, depth + 1));
                } else {
                    result.ignored_count += 1;
                }
                continue;
            }
            if !kind.is_file() {
                result.ignored_count += 1;
                continue;
            }
            if is_ignored_file(&name) {
                result.ignored_count += 1;
                continue;
            }
            if result.file_count >= MAX_SCAN_FILES || metadata_bytes >= MAX_TOTAL_METADATA_BYTES {
                result
                    .warnings
                    .push("File or metadata scan limit reached.".into());
                return Ok(result);
            }
            let relative = relative(root, &path);
            metadata_bytes += relative.len() + 64;
            let metadata = match entry.metadata() {
                Ok(v) => v,
                Err(_) => {
                    result.ignored_count += 1;
                    continue;
                }
            };
            result.file_count += 1;
            result.total_bytes = result.total_bytes.saturating_add(metadata.len());
            if let Some(language) = language_for(&path) {
                *result.languages.entry(language.into()).or_insert(0) += 1;
            }
            if is_configuration(&name) {
                result.configuration_files.push(relative.clone());
            }
            if is_documentation(&relative) {
                result.documentation_files.push(relative.clone());
            }
            if is_task_file(&name) {
                result.task_files.push(relative.clone());
            }
            result.largest_files.push(FileMetadata {
                relative_path: relative,
                size: metadata.len(),
                modified_at: metadata
                    .modified()
                    .ok()
                    .and_then(|v| v.duration_since(UNIX_EPOCH).ok())
                    .map(|v| v.as_secs().to_string()),
            });
            result.largest_files.sort_by(|a, b| b.size.cmp(&a.size));
            result.largest_files.truncate(MAX_LARGEST_FILES);
        }
    }
    result.configuration_files.sort();
    result.documentation_files.sort();
    result.task_files.sort();
    Ok(result)
}

pub fn is_ignored_directory(name: &str) -> bool {
    IGNORED_DIRECTORIES
        .iter()
        .any(|value| name.eq_ignore_ascii_case(value))
}
fn is_ignored_file(name: &str) -> bool {
    let lower = name.to_ascii_lowercase();
    lower == ".env"
        || lower.starts_with(".env.")
        || lower.ends_with(".pem")
        || lower.ends_with(".key")
        || lower.ends_with(".p12")
        || lower.ends_with(".pfx")
        || lower.ends_with(".crt")
        || lower.ends_with(".cer")
        || lower.contains("secret")
}
fn relative(root: &Path, path: &Path) -> String {
    path.strip_prefix(root)
        .unwrap_or(path)
        .to_string_lossy()
        .replace('\\', "/")
}
fn is_task_file(name: &str) -> bool {
    let upper = name.to_ascii_uppercase();
    upper.starts_with("TASK") && upper.ends_with(".MD")
}
fn is_configuration(name: &str) -> bool {
    matches!(
        name.to_ascii_lowercase().as_str(),
        "package.json"
            | "tsconfig.json"
            | "vite.config.ts"
            | "cargo.toml"
            | "tauri.conf.json"
            | ".gitignore"
    )
}
fn is_documentation(path: &str) -> bool {
    let name = PathBuf::from(path)
        .file_name()
        .and_then(|v| v.to_str())
        .unwrap_or("")
        .to_ascii_uppercase();
    name.starts_with("README")
        || name.starts_with("CHANGELOG")
        || name.starts_with("CONTRIBUTING")
        || name.starts_with("SECURITY")
        || ["ARCHITECTURE.MD", "PRD.MD", "ROADMAP.MD"].contains(&name.as_str())
        || ["EPIC", "STORY", "TASK", "REVIEW"]
            .iter()
            .any(|p| name.starts_with(p) && name.ends_with(".MD"))
}
fn language_for(path: &Path) -> Option<&'static str> {
    match path.extension()?.to_str()?.to_ascii_lowercase().as_str() {
        "ts" | "tsx" => Some("TypeScript"),
        "js" | "jsx" => Some("JavaScript"),
        "rs" => Some("Rust"),
        "py" => Some("Python"),
        "go" => Some("Go"),
        "java" => Some("Java"),
        "cs" => Some("C#"),
        "c" | "h" | "cpp" | "hpp" => Some("C/C++"),
        "html" => Some("HTML"),
        "css" => Some("CSS"),
        "json" => Some("JSON"),
        "yaml" | "yml" => Some("YAML"),
        "toml" => Some("TOML"),
        "md" => Some("Markdown"),
        "sh" => Some("Shell"),
        "ps1" => Some("PowerShell"),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};
    #[test]
    fn ignores_required_directories() {
        for name in [".git", "node_modules", "target", "TEMP"] {
            assert!(is_ignored_directory(name));
        }
    }
    #[test]
    fn limits_are_bounded() {
        assert!(MAX_SCAN_FILES <= 20_000);
        assert!(MAX_SCAN_DIRECTORIES <= 5_000);
        assert!(MAX_SCAN_DEPTH <= 20);
    }
    #[test]
    fn ignores_secret_files() {
        for name in [".env", ".env.local", "private.key", "client-secret.json"] {
            assert!(is_ignored_file(name));
        }
        assert!(is_ignored_file(".env.example"));
    }
    #[test]
    fn scan_excludes_ignored_and_secret_entries() {
        let root = std::env::temp_dir().join(format!(
            "lianxing-scan-test-{}",
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        fs::create_dir_all(root.join("node_modules")).unwrap();
        fs::write(root.join("main.ts"), "export const ready = true;").unwrap();
        fs::write(root.join(".env"), "SECRET=never-read").unwrap();
        fs::write(root.join("node_modules/ignored.js"), "ignored").unwrap();
        let result = scan(&root).unwrap();
        assert_eq!(result.file_count, 1);
        assert_eq!(result.languages.get("TypeScript"), Some(&1));
        assert!(result
            .largest_files
            .iter()
            .all(|file| !file.relative_path.contains(".env")));
        fs::remove_dir_all(root).unwrap();
    }
}
