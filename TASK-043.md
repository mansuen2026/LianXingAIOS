# TASK-043 — Character Ecosystem & v2 Integration

## Objective
Complete package ecosystem, compatibility, backup/restore and end-to-end v2 integration.

## Scope
Character/animation/style/voice pack metadata, import/export, versions, dependencies, compatibility validation, quarantine, uninstall/rollback; connect conversation/project events to behaviors and exact source navigation; database/settings/package backup and restore; renderer-neutral future adapters.

## Acceptance
Valid packs import/activate/export/remove; incompatible packs are blocked; failed installs do not corrupt settings; project events trigger behavior; bubbles open exact source; clean-install restore succeeds; modules stay decoupled; package traversal/executable/malicious manifest threats are covered.

## End-to-end scenario
Authorize folder -> index -> ask project status by voice -> retrieve evidence -> speak/display transcript -> extract risk/tasks with provenance -> show emotion -> open project from bubble -> export report -> back up workspace.
