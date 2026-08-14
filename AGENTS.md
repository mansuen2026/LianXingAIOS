# AGENTS.md — LianXing AI OS

This file is the repository-level execution entrypoint for Codex.

## Required reading

Before making changes:

1. Read `CODEX_PROJECT_CONTROL.md`.
2. Inspect `README.md`, `docs/`, current GitHub Issue/PR, and the existing implementation relevant to the active task.
3. Treat committed project specifications and explicit current owner instructions as higher authority than historical chat summaries.

## Project preservation

- Preserve existing architecture and completed work.
- Do not rebuild a working subsystem simply because an alternative design exists.
- Do not reopen work already evidenced as PASS/locked unless there is a regression or explicit owner instruction.
- Inspect existing tools, skills, dependencies, and scripts before adding or installing replacements.
- Keep one active task scope at a time; discovered non-blocking work becomes follow-up work instead of silent scope expansion.

## Verification and handoff

Follow the statuses, G1-G5 validation gates, Definition of Done, Human Needed rule, and no-silent-stop handoff required by `CODEX_PROJECT_CONTROL.md`.

Do not claim tests, runtime behavior, device behavior, voice/provider behavior, persistence, or release readiness without executable evidence.

## Safety / Git

- Never commit API keys, tokens, credentials, local auth/session data, or machine-specific secrets.
- Inspect branch/HEAD/working tree before editing.
- Preserve unrelated user changes.
- Prefer scoped branches and reviewable commits/PRs.
- Do not merge, deploy, publish, or perform destructive shared-history actions unless explicitly authorized.
