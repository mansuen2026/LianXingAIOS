# TASK-040 — Project & Document Center

## Objective
Build project workspace, authorized folder access, document center, incremental indexing and project intelligence.

## Scope
- Project registry and root-folder associations.
- Folder authorization, permissions, exclusions and canonical path checks.
- Metadata/content parsers, watcher, incremental reindex and audit.
- Document list/search/open/version/source/export/archive.
- Project brief, health, blockers, risks, tasks, decisions, recent changes and spec drift.

## Defaults
New roots are read-only. Sensitive/system paths are denied. Delete requires confirmation. Modify shows preview/diff where possible. Cloud excerpt transmission is visible.

## Acceptance
Authorize/revoke works; path/symlink escape fails; supported files are searchable; watcher only reindexes changes; project page unifies evidence; source files are visible; generated folders are excluded; index deletion preserves files; writes are audited.

## Deliverables
Project/document/file-access UI, Rust file service, parser registry, watcher, jobs, intelligence service, tests and supporting docs.
