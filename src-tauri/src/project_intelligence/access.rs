use super::{error::ProjectIntelligenceError, types::ApprovedRootMetadata};
use std::{
    env,
    path::{Component, Path, PathBuf},
    sync::Mutex,
};

#[derive(Default)]
pub struct ProjectAccessState(Mutex<Option<PathBuf>>);

impl ProjectAccessState {
    pub fn set_root(&self, input: &str) -> Result<ApprovedRootMetadata, ProjectIntelligenceError> {
        let raw = Path::new(input.trim());
        if input.trim().is_empty()
            || !raw.is_absolute()
            || raw.components().any(|part| part == Component::ParentDir)
        {
            return Err(ProjectIntelligenceError::invalid_root());
        }
        let root = raw.canonicalize().map_err(|_| {
            ProjectIntelligenceError::new(
                "ROOT_NOT_FOUND",
                "The selected project root was not found.",
                "set_root",
            )
        })?;
        if !root.is_dir() || is_disallowed_root(&root) {
            return Err(ProjectIntelligenceError::invalid_root());
        }
        let metadata = metadata(&root);
        *self.0.lock().map_err(|_| {
            ProjectIntelligenceError::new(
                "UNKNOWN_PROJECT_INTELLIGENCE_ERROR",
                "Project access is unavailable.",
                "set_root",
            )
        })? = Some(root);
        Ok(metadata)
    }
    pub fn get_root(&self, operation: &'static str) -> Result<PathBuf, ProjectIntelligenceError> {
        self.0
            .lock()
            .map_err(|_| ProjectIntelligenceError::access_denied(operation))?
            .clone()
            .ok_or_else(|| ProjectIntelligenceError::not_configured(operation))
    }
    pub fn get_metadata(&self) -> Result<ApprovedRootMetadata, ProjectIntelligenceError> {
        Ok(metadata(&self.get_root("get_root")?))
    }
    pub fn clear(&self) -> Result<(), ProjectIntelligenceError> {
        *self
            .0
            .lock()
            .map_err(|_| ProjectIntelligenceError::access_denied("clear_root"))? = None;
        Ok(())
    }
}

fn metadata(root: &Path) -> ApprovedRootMetadata {
    ApprovedRootMetadata {
        name: root
            .file_name()
            .and_then(|v| v.to_str())
            .unwrap_or("project")
            .to_owned(),
        canonical_path: root.to_string_lossy().into_owned(),
        is_git_repository: root.join(".git").exists(),
    }
}

fn is_disallowed_root(root: &Path) -> bool {
    if root.parent().is_none() {
        return true;
    }
    ["USERPROFILE", "WINDIR", "PROGRAMFILES", "PROGRAMFILES(X86)"]
        .iter()
        .filter_map(|name| env::var_os(name))
        .map(PathBuf::from)
        .filter_map(|path| path.canonicalize().ok())
        .any(|protected| same_path(&protected, root))
}

pub fn canonical_child(root: &Path, child: &Path) -> Result<PathBuf, ProjectIntelligenceError> {
    let canonical = child
        .canonicalize()
        .map_err(|_| ProjectIntelligenceError::access_denied("path_validation"))?;
    if !path_within(root, &canonical) {
        return Err(ProjectIntelligenceError::new(
            "PATH_ESCAPE",
            "The requested path is outside the approved project.",
            "path_validation",
        ));
    }
    Ok(canonical)
}

#[cfg(windows)]
fn path_within(root: &Path, child: &Path) -> bool {
    child
        .to_string_lossy()
        .to_lowercase()
        .starts_with(&(root.to_string_lossy().to_lowercase() + "\\"))
        || same_path(root, child)
}
#[cfg(not(windows))]
fn path_within(root: &Path, child: &Path) -> bool {
    child.starts_with(root)
}
#[cfg(windows)]
fn same_path(left: &Path, right: &Path) -> bool {
    left.to_string_lossy()
        .eq_ignore_ascii_case(&right.to_string_lossy())
}
#[cfg(not(windows))]
fn same_path(left: &Path, right: &Path) -> bool {
    left == right
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rejects_empty_relative_and_traversal_roots() {
        let state = ProjectAccessState::default();
        assert!(state.set_root("").is_err());
        assert!(state.set_root("relative").is_err());
        assert!(state.set_root("C:\\tmp\\..\\Windows").is_err());
    }
    #[test]
    fn containment_accepts_root_and_children() {
        let root = env::current_dir().unwrap().canonicalize().unwrap();
        assert!(path_within(&root, &root));
        assert!(path_within(&root, &root.join("src")));
    }
    #[test]
    fn canonical_child_rejects_escape() {
        let root = env::current_dir().unwrap().canonicalize().unwrap();
        let outside = root.parent().unwrap();
        assert_eq!(
            canonical_child(&root, outside).unwrap_err().code,
            "PATH_ESCAPE"
        );
    }
    #[test]
    fn symlink_or_junction_escape_is_rejected_when_supported() {
        let base = env::temp_dir().join(format!("lianxing-boundary-{}", std::process::id()));
        let root = base.join("root");
        let outside = base.join("outside");
        std::fs::create_dir_all(&root).unwrap();
        std::fs::create_dir_all(&outside).unwrap();
        let link = root.join("escape");
        #[cfg(windows)]
        let linked = std::os::windows::fs::symlink_dir(&outside, &link).is_ok();
        #[cfg(unix)]
        let linked = std::os::unix::fs::symlink(&outside, &link).is_ok();
        if linked {
            assert_eq!(
                canonical_child(&root.canonicalize().unwrap(), &link)
                    .unwrap_err()
                    .code,
                "PATH_ESCAPE"
            );
        }
        let _ = std::fs::remove_dir_all(base);
    }
}
