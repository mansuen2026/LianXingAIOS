# LianXing AI OS v2

**Version:** 2.0 Architecture Refresh  
**Status:** Active specification and source of truth

## Product definition
LianXing AI OS is a Windows desktop, voice-first AI operating environment combining an AI core, project intelligence, local knowledge management, authorized file access, and a modular desktop character platform.

## Design principles
- Desktop-first, voice-first, local-first, permission-first.
- Replaceable providers for Chat, STT, TTS, image, embeddings and rendering.
- AI Core, character, voice, profile and assets are fully decoupled.
- Conversations, documents, projects, tasks, decisions, risks and memories are distinct records.
- Important file changes and destructive actions are reviewable and auditable.

## Architecture map
```text
User -> Desktop Character / Main Workspace -> Conversation Orchestrator
     -> AI Core | Voice | Knowledge | Project Intelligence
     -> File Access Manager | Tool Runtime | Character Runtime
```

## v2 files
```text
README.md  PRD.md  Architecture.md  EPIC.md  STORY.md  REVIEW.md
TASK-039.md ... TASK-043.md
docs/Knowledge-Engine.md
docs/File-Access-Manager.md
docs/Conversation-Document-Center.md
docs/Project-Intelligence.md
docs/Character-Platform.md
docs/Desktop-Runtime.md
docs/Animation-Library.md
docs/Security-Permissions.md
```

## Relationship to v1
TASK-001 through TASK-038 remain historical implementation records unless v2 explicitly replaces their architecture or acceptance criteria. All work beginning with TASK-039 follows v2.

## Execution sequence
1. TASK-039 Knowledge Engine
2. TASK-040 Project & Document Center
3. TASK-041 AI Character Factory
4. TASK-042 Desktop Character Runtime
5. TASK-043 Character Ecosystem & v2 Integration

## Current v1 foundation: System Control Center
The Settings workspace contains the v1 System Control Center. It owns only
configuration and diagnostics presentation; runtime ownership stays with the
existing Chat, Voice, TTS, Memory, Codex, Approval, Project Intelligence,
Conversation and Command Center services.

Provider settings are independent. Chat can switch between Mock and DeepSeek,
STT can switch between Mock STT and Whisper.cpp, and TTS remains local Browser
Speech. Provider changes are forwarded to the active runtime service without
restarting the app or silently falling back to another provider.

Diagnostics normalize subsystem health as PASS, WARNING, ERROR or UNKNOWN for
DeepSeek, Whisper, Windows Speech, Codex, SQLite, Memory, Voice, Approval and
Project Intelligence. Whisper.cpp health is reported as separate checks for
the executable, model, FFmpeg, temporary directory, language, thread count and
timeout instead of collapsing every failure into one generic message.

Privacy boundaries: `.env.example` is a template only and must not contain real
keys. API keys, tokens, authorization headers, raw environment values, audio
recordings and hidden configuration paths are not displayed in Settings.
Approved project roots are entered by the user and shown in shortened form
after approval.

## Local wake word
The optional wake phrase is `憐星`. It is disabled by default and can be enabled
only after the native health check confirms that Windows has a local Chinese
speech recognizer and a usable default microphone. Detection uses a constrained
single-phrase grammar through Windows local speech services; it does not run
Whisper continuously and does not make network requests.

Wake listening has a visible status indicator. Sensitivity and cooldown prevent
low-confidence or duplicate activations. Listening pauses while speech playback
is active, stops immediately when disabled or when the application exits, and
resumes after playback. A successful activation emits `WakeActivated`, plays
`我在`, and transfers microphone ownership to the 45-second voice session.

## 45-second voice conversation
Wake activation or the manual Start control can open a hands-free voice
conversation. Microphone ownership moves from WakeWordService to the voice
conversation state machine, which cycles through recording, transcription,
active Chat provider processing, active TTS playback, and follow-up listening.
Only a valid non-empty user transcript resets the 45-second inactivity window.

The inactivity timer continues while waiting for speech and pauses during
transcription, Chat processing, and TTS. Ending, timeout, cancellation, provider
failure, app minimization, or microphone denial releases capture and returns
ownership to WakeWordService. Controls are available for mute, immediate
submission, stopping speech, extending the session, automatic listening, and
manual end.

## Voice interruption and echo controls
During assistant playback, normal STT recording remains stopped and a local Web
Audio VAD watches only for speech activity. Confirmed user activity cancels the
current TTS operation, invalidates the previous turn generation, waits through
a short output guard interval, and starts a fresh recording. Rapid repeated
events are idempotent.

VAD reuses the active recorder stream during normal utterances and temporarily
owns one stream during TTS, so there is never a second recorder. Its adaptive
energy gate reports speech start, speech end, silence, energy, confidence, and
health without retaining audio. Transcript similarity filtering rejects strong
matches to the assistant's last spoken text. These layers reduce echo loops but
are not full acoustic echo cancellation.
