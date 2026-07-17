# Product Requirements Document — LianXing AI OS v2

## Vision
Create a local-first Windows AI environment that the user can speak to naturally, trust with authorized projects, and extend through interchangeable characters, voices, tools and providers.

## Core outcomes
- Direct voice conversation, interruption and persistent transcripts.
- Full pages for conversations, projects, tasks, documents and knowledge.
- Explicitly authorized folder access; no silent full-disk scan.
- Project progress, blockers, risks, decisions and next actions.
- Switchable desktop characters with size, position, emotion and motion.
- Character creation from prompts or optional reference images.

## Functional requirements
### Voice
Push-to-talk, optional wake word, continuous mode, streaming, TTS, lip sync and interruption.

### Conversation and documents
Local message persistence, session summaries, search, archive, export, private mode and source links. Raw audio is not retained by default.

### Knowledge
Separate conversations, memories, documents, tasks, decisions, risks and attachments. Retrieve only relevant passages for model context.

### File access
Folder authorization with none, filename-only, read, create, modify and delete permissions. Sensitive/system paths are excluded by default. File changes trigger incremental reindexing.

### Project intelligence
Project registry, timeline, health, progress, blockers, risks, task/decision extraction, recent changes and specification-drift detection.

### Character factory
Prompt, single-reference and multi-reference modes; preservation rules; expressions, eyes, mouth shapes, metadata, validation and portable packages.

### Desktop runtime
Transparent window, drag, smart scale, multi-monitor, dock, click-through, opacity, always-on-top, saved placement, lip sync, emotion and motions including walk, run, sit, lie, crawl out, laugh, cry and anger.

### Ecosystem
Import/export/version character, animation, style and voice packs. Future adapters may support Live2D, sprite, video avatar and 3D/VRM.

## Non-functional requirements
- Rust-side secret handling and strict Tauri command allowlist.
- Local-first storage and visible cloud excerpt transmission.
- Incremental indexing and bounded resource use.
- Crash-safe persistence, migrations, cancellation and recovery.
- Stable provider and renderer interfaces.

## Success criteria
- Authorized project files can be found by voice quickly.
- At least 95% of completed voice sessions have recoverable transcripts.
- No unauthorized folder content is indexed.
- Character switching requires no application code change.
- Every derived task or decision retains provenance.
