use super::{error::ProjectIntelligenceError, types::TaskSummary};
use std::{
    collections::{BTreeMap, BTreeSet},
    fs,
    path::{Path, PathBuf},
};

const MAX_DOCUMENT_BYTES: u64 = 2 * 1024 * 1024;
const NOT_FOUND: &str = "NOT_FOUND";

#[derive(Default)]
struct Evidence {
    id: String,
    status: String,
    explicit_completed: bool,
    explicit_blocked: bool,
}

pub fn analyze(root: &Path) -> Result<TaskSummary, ProjectIntelligenceError> {
    let documents = find_documents(root);
    let mut warnings = vec![];
    let mut stale = vec![];
    let mut conflicts = vec![];
    let mut tasks = BTreeMap::<u32, Evidence>::new();
    let mut current_epic = NOT_FOUND.into();
    let mut current_story = NOT_FOUND.into();
    let mut current_task = NOT_FOUND.into();
    let mut task_status = NOT_FOUND.into();
    for path in documents {
        let relative = path
            .strip_prefix(root)
            .unwrap_or(&path)
            .to_string_lossy()
            .replace('\\', "/");
        let metadata = match fs::metadata(&path) {
            Ok(v) => v,
            Err(_) => {
                warnings.push(format!("Could not inspect {relative}."));
                continue;
            }
        };
        if metadata.len() > MAX_DOCUMENT_BYTES {
            warnings.push(format!("Skipped oversized document {relative}."));
            continue;
        }
        let content = match fs::read_to_string(&path) {
            Ok(v) => v,
            Err(_) => {
                warnings.push(format!("Could not read {relative}."));
                continue;
            }
        };
        if malformed_heading(&content) {
            conflicts.push(format!("Malformed Markdown heading in {relative}."));
        }
        if content.matches("```").count() % 2 != 0 {
            conflicts.push(format!("Unmatched code fence in {relative}."));
        }
        let upper_name = path
            .file_name()
            .and_then(|v| v.to_str())
            .unwrap_or("")
            .to_ascii_uppercase();
        if upper_name.starts_with("EPIC") {
            if let Some(id) = explicit_id(&content, "EPIC-") {
                current_epic = id;
            }
        }
        if upper_name.starts_with("STORY") {
            if let Some(id) = explicit_id(&content, "STORY-") {
                current_story = id;
            }
        }
        if upper_name.starts_with("TASK") {
            if let Some(id) = explicit_id(&content, "TASK-") {
                let number = id.trim_start_matches("TASK-").parse::<u32>().ok();
                let status = status_from(&content);
                let evidence = Evidence {
                    id: id.clone(),
                    status: status.clone(),
                    explicit_completed: matches!(status.as_str(), "COMPLETED" | "DONE"),
                    explicit_blocked: status == "BLOCKED",
                };
                if let Some(number) = number {
                    if tasks.insert(number, evidence).is_some() {
                        conflicts.push(format!("Duplicated task ID {id}."));
                    }
                }
                if explicit_field_id(&content, "Current Task", "TASK-").as_deref()
                    == Some(id.as_str())
                {
                    current_task = id;
                    task_status = status;
                }
            } else {
                stale.push(relative.clone());
            }
        }
        if relative.eq_ignore_ascii_case("docs/Architecture.md") {
            if let Some(max) = architecture_task_baseline(&content) {
                for number in 1..=max {
                    tasks.entry(number).or_insert_with(|| Evidence {
                        id: format!("TASK-{number:03}"),
                        status: NOT_FOUND.into(),
                        ..Default::default()
                    });
                }
            }
        }
    }
    let explicit_numbers: BTreeSet<u32> = tasks
        .iter()
        .filter(|(_, v)| v.status != NOT_FOUND || v.explicit_completed || v.explicit_blocked)
        .map(|(k, _)| *k)
        .collect();
    let documented_max = tasks.keys().next_back().copied().unwrap_or(0);
    let missing: Vec<String> = (1..=documented_max)
        .filter(|n| !explicit_numbers.contains(n))
        .map(|n| format!("TASK-{n:03}"))
        .collect();
    if !missing.is_empty() {
        conflicts.push(
            "Architecture or planning documents reference task numbers whose task files are missing."
                .into(),
        );
    }
    let mut completed = vec![];
    let mut blocked = vec![];
    let mut pending = vec![];
    for evidence in tasks.values() {
        if evidence.explicit_blocked {
            blocked.push(evidence.id.clone());
        } else if evidence.explicit_completed {
            completed.push(evidence.id.clone());
        } else {
            pending.push(evidence.id.clone());
        }
    }
    if current_task == NOT_FOUND {
        warnings.push("Current task was not found in authoritative documents.".into());
    }
    Ok(TaskSummary {
        current_epic,
        current_story,
        current_task,
        task_status,
        completed_tasks: completed,
        pending_tasks: pending,
        blocked_tasks: blocked,
        missing_task_numbers: missing,
        stale_documents: stale,
        document_conflicts: conflicts,
        warnings,
    })
}

fn find_documents(root: &Path) -> Vec<PathBuf> {
    let mut paths = vec![];
    for directory in [root.to_path_buf(), root.join("docs")] {
        let Ok(entries) = fs::read_dir(directory) else {
            continue;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            if !path.is_file() {
                continue;
            }
            let name = entry.file_name().to_string_lossy().to_ascii_uppercase();
            if name == "MASTER_PROMPT.MD"
                || name == "README.MD"
                || name == "ARCHITECTURE.MD"
                || name == "PRD.MD"
                || name == "ROADMAP.MD"
                || ["EPIC", "STORY", "TASK", "REVIEW"]
                    .iter()
                    .any(|p| name.starts_with(p) && name.ends_with(".MD"))
            {
                paths.push(path);
            }
        }
    }
    paths.sort();
    paths
}
fn explicit_id(content: &str, prefix: &str) -> Option<String> {
    for token in content.split(|c: char| !(c.is_ascii_alphanumeric() || c == '-')) {
        if let Some(number) = token.strip_prefix(prefix) {
            if !number.is_empty() && number.chars().all(|c| c.is_ascii_digit()) {
                return Some(format!("{prefix}{number}"));
            }
        }
    }
    None
}
fn status_from(content: &str) -> String {
    for line in content.lines() {
        let lower = line.to_ascii_lowercase();
        if lower.contains("status") {
            for status in [
                "BLOCKED",
                "COMPLETED",
                "DONE",
                "REVIEW",
                "IN PROGRESS",
                "READY",
                "PLANNED",
            ] {
                if lower.contains(&status.to_ascii_lowercase()) {
                    return status.into();
                }
            }
        }
    }
    NOT_FOUND.into()
}
fn explicit_field_id(content: &str, field: &str, prefix: &str) -> Option<String> {
    content.lines().find_map(|line| {
        if line
            .to_ascii_lowercase()
            .contains(&field.to_ascii_lowercase())
        {
            explicit_id(line, prefix)
        } else {
            None
        }
    })
}
fn malformed_heading(content: &str) -> bool {
    content.lines().any(|line| line.starts_with("\\#"))
}
fn architecture_task_baseline(content: &str) -> Option<u32> {
    let marker = "TASK-";
    content
        .split(marker)
        .filter_map(|part| {
            part.chars()
                .take_while(|c| c.is_ascii_digit())
                .collect::<String>()
                .parse()
                .ok()
        })
        .max()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};
    #[test]
    fn parses_explicit_ids() {
        assert_eq!(
            explicit_id("Task ID: TASK-026", "TASK-").as_deref(),
            Some("TASK-026")
        );
        assert!(explicit_id("nothing", "TASK-").is_none());
    }
    #[test]
    fn detects_malformed_documents() {
        assert!(malformed_heading("\\# Bad"));
        assert!(!malformed_heading("# Good"));
    }
    #[test]
    fn detects_baseline() {
        assert_eq!(architecture_task_baseline("through TASK-017"), Some(17));
    }
    #[test]
    fn reports_only_explicit_task_evidence_and_missing_files() {
        let root = std::env::temp_dir().join(format!(
            "lianxing-task-test-{}",
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        fs::create_dir_all(root.join("docs")).unwrap();
        fs::write(root.join("TASK-001.md"), "# TASK-001\nStatus: Completed\n").unwrap();
        fs::write(
            root.join("docs/Architecture.md"),
            "Baseline through TASK-003\n",
        )
        .unwrap();
        let result = analyze(&root).unwrap();
        assert_eq!(result.current_task, "NOT_FOUND");
        assert_eq!(result.completed_tasks, vec!["TASK-001"]);
        assert_eq!(result.missing_task_numbers, vec!["TASK-002", "TASK-003"]);
        fs::remove_dir_all(root).unwrap();
    }
}
