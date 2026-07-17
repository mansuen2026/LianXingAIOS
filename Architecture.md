# Architecture — LianXing AI OS v2

## Boundaries
1. Interaction: desktop character, workspace UI, shortcuts, microphone.
2. Intelligence: orchestration, providers, planning, project analysis.
3. Knowledge: conversations, documents, memory, index, provenance.
4. Execution: authorized file operations, Codex/tools, exports and rendering.

The character never owns conversation data, permissions or AI logic.

## Logical architecture
```text
React UI / Character Window
        -> Application Services
        -> Conversation | Project | Character Orchestrators
        -> Knowledge | File Access | Provider | Tool | Audit services
        -> Tauri/Rust Core
        -> SQLite | Filesystem | Watcher | HTTP/SSE | OS APIs
```

## Core services
- Conversation Orchestrator: session restore, context, streaming, TTS, persistence and extraction.
- Knowledge Engine: distinct entities and provenance.
- File Access Manager: roots, permissions, exclusions, parsers, watcher, safe write plans.
- Project Intelligence: status, tasks, decisions, risks, contradictions and next action.
- Character Orchestrator: event -> behavior -> emotion -> motion -> renderer.

## Storage
SQLite tables include settings, conversations, messages, summaries, projects, documents, versions, memories, tasks, decisions, risks, roots, permissions, file entries, chunks, jobs, source links, packages and audit events.

Large files remain on the filesystem under database/, projects/, documents/, attachments/, characters/, animations/, indexes/, backups/ and logs/.

## Permission model
Denied, FilenameOnly, Read, Create, Modify, Delete. Evaluation is path-based, canonicalized and deny-first. Delete and high-impact modifications require confirmation.

## Character package contract
```json
{"schemaVersion":"2.0","id":"character-id","displayName":"Character","style":"xianxia","renderer":{"type":"live2d","entry":"model/model3.json"},"expressions":{},"motions":{},"mouthMap":{},"capabilities":[]}
```

## Runtime events
conversation.listening.started, conversation.thinking.started, conversation.speaking.started, conversation.speaking.interrupted, project.task.completed, project.risk.detected, file.changed, file.permission.required, system.idle and system.error.

## Recovery
Transactional migrations, resume-safe indexing, rebuildable indexes, persistence before post-processing, character failure isolation and end-to-end cancellation.
