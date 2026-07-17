# TASK-039 — Knowledge Engine

## Objective
Implement persistent local-first storage for conversations, documents, memories, tasks, decisions, risks, attachments and provenance.

## Scope
- Domain entities and repositories.
- SQLite schema/migrations.
- Conversation/message persistence and session summaries.
- Separate memory from operational records.
- Source links and provenance.
- Local lexical search plus embedding-provider interface.
- Retention, archive, private sessions and recovery.

## Rules
Every extracted record references its source. Raw audio is off by default. Private sessions are not durable unless saved. Index deletion never deletes source files. Summaries never replace transcripts.

## Acceptance
Conversation survives restart; search works; records link to project/document; provenance is visible; retention works; post-processing failure does not lose messages; migrations are tested; no renderer dependency.

## Deliverables
Types, repositories, migrations, services, search API, tests and docs/Knowledge-Engine.md.
