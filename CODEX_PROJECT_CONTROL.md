# Codex Project Control Contract

This repository participates in the shared Codex Project Control System.

Repository-specific `AGENTS.md`, committed product/specification SSOT, and the active task remain authoritative for product and architecture details. This file standardizes execution, visibility, handoff, and verification across projects.

## 1. Source of truth

Use this precedence for execution:

1. Explicit current owner instruction.
2. Repository `AGENTS.md` and higher-authority committed SSOT/specification files.
3. Active GitHub Issue / milestone / approved execution plan.
4. This shared control contract.
5. Historical reports, chat summaries, and stale planning notes.

Never reopen PASS/LOCKED work without evidence of regression or explicit owner authorization.

## 2. Mandatory preflight

Before implementation:

- inspect branch, HEAD, working tree, and existing code;
- read repository `AGENTS.md` and task-specific SSOT;
- identify the active task, dependencies, acceptance criteria, and blockers;
- inspect available repository/user-level skills and existing tools before installing or creating replacements;
- inspect relevant CI/tests and last known evidence;
- preserve unrelated user/local changes;
- do not redesign or rebuild working subsystems merely because another implementation is possible.

If a required tool already exists, reuse it. Do not reinstall or duplicate tooling per project.

## 3. Standard statuses

Use only these owner-facing execution states:

- `BACKLOG`
- `READY`
- `IN PROGRESS`
- `VERIFY`
- `HUMAN NEEDED`
- `BLOCKED`
- `DONE`

Technical validation evidence may additionally use `PASS`, `FAIL`, `NOT RUN`, and `EXPERIMENTAL`.

`Implemented` is not equivalent to `DONE`.

## 4. Scope discipline and discovered work

Work only inside the authorized task scope.

When new work is discovered:

- fix it immediately only if it is necessary to complete the active task safely and does not materially expand scope;
- otherwise record it as discovered follow-up work for a GitHub Issue/backlog item;
- never silently expand a task into a project-wide rewrite;
- never weaken tests or specifications merely to make a failure disappear.

## 5. No-silent-stop protocol

Codex must never end an active task without a visible handoff.

Every stop/completion report must include:

- `STATUS`
- `LAST_COMPLETED`
- `STOP_REASON`
- `TEST_RESULTS`
- `BLOCKERS`
- `HUMAN_ACTION`
- `NEXT_TASK`
- `COMMIT`
- `PR`

For `HUMAN NEEDED` or `BLOCKED`, state the smallest exact owner action required and how Codex should resume afterward. Do not ask broad questions when the answer already exists in the repository, GitHub, command output, or SSOT.

## 6. Human-needed rule

Use `HUMAN NEEDED` when automated work is complete enough to proceed no further without a real owner/device/external action, for example:

- visual/content quality approval;
- credentials or account approval;
- physical-device validation;
- store/payment/provider console action;
- destructive or policy-sensitive approval.

Human work must not be hidden inside a generic paragraph. Make it an explicit gate.

## 7. Definition of Done

A task is `DONE` only when all applicable items are satisfied:

1. scoped implementation is complete;
2. acceptance criteria are satisfied;
3. required tests have executable evidence;
4. relevant regressions are checked;
5. documentation/spec changes are synchronized when behavior changed;
6. no unresolved blocking issue remains;
7. required human gate is PASS, or the task is explicitly classified `HUMAN NEEDED` instead of `DONE`;
8. commit/PR/CI evidence is recorded when the workflow requires it.

Do not claim PASS for tests that were not actually run. Mock evidence must be labeled as mock and cannot substitute for required real validation.

## 8. Validation gates

Classify validation consistently:

- `G1 Static` — format, lint, type/parse, basic build checks.
- `G2 Unit` — focused unit/component/domain tests.
- `G3 Integration` — API/DB/worker/provider/service integration.
- `G4 E2E` — complete user/workflow path in the closest automated environment.
- `G5 Human/Production` — real device, real provider, visual/content approval, staging/production gate, or other manual evidence.

Run the lowest-cost focused checks first, then the complete gate required by the task/milestone.

## 9. Evidence-first completion

Final evidence should identify, when applicable:

- files changed;
- tests added/updated;
- exact commands executed;
- focused validation result;
- full validation result;
- CI status/run;
- spec changes;
- known limitations;
- remaining blockers;
- human actions;
- commit/branch/PR.

A status without evidence is not a release gate.

## 10. Git and multi-machine continuity

GitHub is the cross-machine source of truth.

- Use normal branches/commits/PRs; do not synchronize active Git working trees with cloud-drive folder mirroring.
- Before switching machines, commit/push intentional work or record the unfinished state explicitly.
- On another machine, fetch/pull and verify branch/HEAD before resuming.
- Never commit credentials, tokens, machine-specific secrets, or private local Codex authentication/history.

## 11. Future-project rule

New repositories should inherit the user-level Codex control layer and receive only a thin repository bootstrap: project `AGENTS.md`, this control contract (or its current successor), task/PR templates, and project-specific validation rules.

Do not copy or reinstall machine-wide tools, MCP servers, or user-level skills into every repository unless the repository truly requires a pinned local dependency.
