use super::{
    error::ProjectIntelligenceError,
    types::{CommitMetadata, RepositoryStatus},
};
use std::{path::Path, process::Stdio};
use tokio::{
    io::AsyncReadExt,
    process::Command,
    time::{timeout, Duration},
};

const GIT_TIMEOUT: Duration = Duration::from_secs(10);
const MAX_OUTPUT: usize = 1024 * 1024;

pub async fn status(root: &Path) -> Result<RepositoryStatus, ProjectIntelligenceError> {
    match run_git(root, &["rev-parse", "--is-inside-work-tree"]).await {
        Ok(value) if value.trim() == "true" => {}
        Ok(_) => return Ok(RepositoryStatus::non_repository()),
        Err(error) if error.code == "GIT_FAILED" => return Ok(RepositoryStatus::non_repository()),
        Err(error) => return Err(error),
    }
    let branch = run_git(root, &["branch", "--show-current"])
        .await?
        .trim()
        .to_owned();
    let porcelain = run_git(root, &["status", "--porcelain=v1"]).await?;
    let commit = parse_commit(
        &run_git(
            root,
            &[
                "log",
                "-1",
                "--pretty=format:%H%x1f%h%x1f%s%x1f%an%x1f%ae%x1f%aI",
            ],
        )
        .await?,
    );
    let tags = run_git(root, &["tag", "--points-at", "HEAD"])
        .await?
        .lines()
        .filter(|v| !v.trim().is_empty())
        .map(str::to_owned)
        .collect();
    let (modified, untracked, staged, conflicted) = parse_porcelain(&porcelain);
    Ok(RepositoryStatus {
        is_git_repository: true,
        branch: not_empty(branch),
        head_commit: commit.hash,
        head_short_commit: commit.short_hash,
        head_subject: commit.subject,
        author_name: commit.author_name,
        author_email: commit.author_email,
        committed_at: commit.committed_at,
        working_tree_clean: porcelain.trim().is_empty(),
        modified_files: modified,
        untracked_files: untracked,
        staged_files: staged,
        conflicted_files: conflicted,
        tags_at_head: tags,
        warnings: vec![],
    })
}

async fn run_git(root: &Path, args: &[&str]) -> Result<String, ProjectIntelligenceError> {
    const ALLOWED: &[&str] = &["rev-parse", "branch", "status", "log", "tag"];
    if args.is_empty() || !ALLOWED.contains(&args[0]) {
        return Err(ProjectIntelligenceError::git(
            "GIT_FAILED",
            "The Git request is not allowed.",
        ));
    }
    let mut child = Command::new("git");
    child
        .args(args)
        .current_dir(root)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .kill_on_drop(true);
    let mut child = child
        .spawn()
        .map_err(|_| ProjectIntelligenceError::git("GIT_NOT_INSTALLED", "Git is not available."))?;
    let stdout = child.stdout.take().ok_or_else(|| {
        ProjectIntelligenceError::git("GIT_FAILED", "Git output was unavailable.")
    })?;
    let read = tokio::spawn(async move {
        let mut data = Vec::new();
        stdout
            .take(MAX_OUTPUT as u64)
            .read_to_end(&mut data)
            .await
            .map(|_| data)
    });
    let status = timeout(GIT_TIMEOUT, child.wait())
        .await
        .map_err(|_| ProjectIntelligenceError::git("GIT_TIMEOUT", "Git status timed out."))?
        .map_err(|_| ProjectIntelligenceError::git("GIT_FAILED", "Git status failed."))?;
    let data = read
        .await
        .map_err(|_| ProjectIntelligenceError::git("GIT_FAILED", "Git output failed."))?
        .map_err(|_| ProjectIntelligenceError::git("GIT_FAILED", "Git output failed."))?;
    if !status.success() {
        return Err(ProjectIntelligenceError::git(
            "GIT_FAILED",
            "Git status failed.",
        ));
    }
    Ok(String::from_utf8_lossy(&data).into_owned())
}

fn parse_commit(value: &str) -> CommitMetadata {
    let mut parts = value.split('\x1f');
    CommitMetadata {
        hash: found(parts.next()),
        short_hash: found(parts.next()),
        subject: found(parts.next()),
        author_name: found(parts.next()),
        author_email: found(parts.next()),
        committed_at: found(parts.next()),
    }
}
fn parse_porcelain(value: &str) -> (Vec<String>, Vec<String>, Vec<String>, Vec<String>) {
    let (mut modified, mut untracked, mut staged, mut conflicted) =
        (vec![], vec![], vec![], vec![]);
    for line in value.lines() {
        if line.len() < 3 {
            continue;
        }
        let code = &line[..2];
        let path = line[3..].to_owned();
        if code == "??" {
            untracked.push(path);
            continue;
        }
        if ["DD", "AU", "UD", "UA", "DU", "AA", "UU"].contains(&code) {
            conflicted.push(path);
            continue;
        }
        let bytes = code.as_bytes();
        if bytes[0] != b' ' {
            staged.push(path.clone());
        }
        if bytes[1] != b' ' {
            modified.push(path);
        }
    }
    (modified, untracked, staged, conflicted)
}
fn found(value: Option<&str>) -> String {
    not_empty(value.unwrap_or("").trim().to_owned())
}
fn not_empty(value: String) -> String {
    if value.is_empty() {
        "NOT_FOUND".into()
    } else {
        value
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};
    #[test]
    fn parses_git_porcelain() {
        let (m, u, s, c) =
            parse_porcelain(" M src/a.ts\nM  src/b.ts\n?? new.txt\nUU conflict.txt\n");
        assert_eq!(m, vec!["src/a.ts"]);
        assert_eq!(s, vec!["src/b.ts"]);
        assert_eq!(u, vec!["new.txt"]);
        assert_eq!(c, vec!["conflict.txt"]);
    }
    #[test]
    fn parses_missing_commit_safely() {
        assert_eq!(parse_commit("").hash, "NOT_FOUND");
    }
    #[tokio::test]
    async fn non_repository_is_normalized() {
        let root = std::env::temp_dir().join(format!(
            "lianxing-git-test-{}",
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        std::fs::create_dir_all(&root).unwrap();
        let result = status(&root).await.unwrap();
        assert!(!result.is_git_repository);
        assert_eq!(result.branch, "NOT_FOUND");
        std::fs::remove_dir_all(root).unwrap();
    }
}
