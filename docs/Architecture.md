# LianXing AI OS Architecture

**Document version:** 1.0  
**Application version:** 0.2  
**Architecture baseline:** Sprint 2 through TASK-017  
**Status:** Current source of truth

This document describes the implemented Sprint 1 architecture and the rules that
future work must preserve. Capabilities described as future work are not part of
the current application.

## 1. Project Overview

### Purpose

LianXing AI OS is a desktop-first foundation for an extensible AI productivity
application. It separates user interface, application state, AI providers,
memory, and persistence so that each capability can evolve or be replaced
without requiring unrelated modules to change.

### Goals

- Deliver a stable, maintainable desktop application built with Tauri 2.
- Keep React UI code independent from provider and persistence implementations.
- Make AI providers and memory providers replaceable through typed contracts.
- Isolate SQLite behind repositories and retain one shared database connection.
- Use small modules with explicit ownership and one primary responsibility.
- Establish boundaries that future contributors can extend safely.

### Non-goals

The current baseline does not provide project management, persistent memory,
wake word, text-to-speech, continuous listening, authentication, cloud sync, or
automatic model routing.
It does not use a vector database, embeddings, RAG, or an ORM.

## 2. System Architecture

LianXing AI OS is a single-window Tauri desktop application. React renders the
desktop workspace, while Tauri hosts the WebView and supplies native plugin
capabilities. SQLite is available through the official Tauri SQL plugin.

```mermaid
flowchart TB
    User["Desktop user"] --> UI["React desktop UI"]
    UI --> Nav["Workspace navigation"]
    UI --> State["Application state"]

    subgraph Frontend["TypeScript frontend"]
        UI
        Nav
        State
        Services["Service layer"]
        Providers["Chat provider contracts"]
        Memory["Memory service and providers"]
        Voice["Voice input service and STT contract"]
        Repositories["Repository layer"]
    end

    Tauri["Tauri 2 host"] --> WebView["System WebView"]
    WebView --> UI
    Repositories --> SqlPlugin["Tauri SQL plugin"]
    SqlPlugin --> SQLite["SQLite application database"]
    Providers --> Mock["MockProvider"]
    Providers --> DeepSeek["DeepSeekProvider IPC adapter"]
    DeepSeek --> RustProxy["Tauri Rust DeepSeek proxy"]
    Memory --> MockMemory["MockMemoryProvider"]
    Voice --> BrowserMedia["Browser microphone and MediaRecorder APIs"]
    Voice --> MockSTT["Mock speech-to-text provider"]
    Tooling["Tool calling framework"] --> ToolRegistry["Tool registry and policy"]
    ToolRegistry --> ProjectIntel["Project intelligence tools"]
    ToolRegistry --> MemoryTools["Memory and settings read tools"]
    Workflow["Deterministic workflow engine"] --> Tooling
    Agents["Deterministic multi-agent orchestrator"] --> Workflow

    Future["Future modules"] -. "must use contracts" .-> Services
```

### Desktop

Tauri 2 owns the native application lifecycle and creates the single desktop
window. The Rust entry point registers the SQL plugin and otherwise contains no
business logic. The frontend is served by Vite during development and bundled
as static assets for production.

### React

React 19 renders the current desktop shell: top status navigation, workspace
menu, center workspace content, task summary, and bottom input area. Only the
Dashboard workspace is implemented. Other workspace entries render a
`Coming Soon` placeholder.

### Tauri

Tauri is the native boundary. The current capability set contains the standard
core permissions and SQL plugin permissions plus narrow DeepSeek commands.
Voice input uses browser media APIs and adds no native plugin permission. There
are no shell or unrestricted filesystem plugin capabilities. Project
intelligence uses dedicated internal Rust commands for one user-approved root;
it does not expose generic filesystem or process access to the frontend.

### SQLite

SQLite persistence is implemented as an isolated TypeScript database and
repository layer over `@tauri-apps/plugin-sql`. The only schema created today is
the `settings` table. Connection and schema initialization are lazy: they occur
when the database provider is first requested.

### Memory

Memory is represented by provider-independent interfaces and a service facade.
The only implementation is `MockMemoryProvider`, which stores copied values in
an in-process `Map`. It is not persistent and performs no semantic search.

### Provider

Chat provider interfaces define identity, chat, streaming, cancellation, and
health behavior. `MockProvider` is the default. `DeepSeekProvider` is available
when explicitly requested and delegates secret-bearing requests to the Tauri
Rust backend through narrow commands and request-isolated stream events.

### Navigation

Navigation is internal React state, not URL routing. `NavigationMenu` updates the
workspace value in the global AppState through a small navigation context
adapter.

### State

`AppStateProvider` is the single owner of application name, version, theme,
current provider name, current workspace, and loading status. State is
in-memory React Context state with no persistence.

### Voice Input

Voice input is an independent frontend module. `VoiceInputService` owns the
recording state machine and coordinates one `VoiceRecorder` with one
provider-independent speech-to-text contract. `VoiceRecorder` uses browser
microphone and `MediaRecorder` APIs only after an explicit user action. The
default Mock STT provider returns a deterministic preview and does not inspect
audio contents. The optional `WhisperCppSpeechToTextProvider` crosses narrow
Tauri commands to a Rust module that validates configuration, converts a
temporary recording with FFmpeg, runs a configured local whisper.cpp executable,
and returns only transcript metadata.

Recorded audio is never uploaded, logged, or written to SQLite. Local Whisper
transcription uses the application cache only for bounded temporary input, WAV,
and transcript files; all are deleted on success, error, cancellation, and
timeout. Voice state stays local to the voice and conversation services; it is
not ChatProvider state or global AppState. Wake word and continuous listening
remain outside the production voice loop.

### Voice Conversation

The end-to-end voice loop reuses one `VoiceInputService` owned by
`ConversationManager`: browser recording is transcribed by the selected Mock or
local Whisper provider, the transcript is sent automatically through
`ChatEngine`, the assistant message is displayed, and `TtsService` plays it
through the browser SpeechSynthesis API. Audio and transcripts remain
process-local and are not persisted.

Conversation state advances deterministically through listening, processing,
thinking, speaking, and ready/error/cancelled states. Starting a new turn
interrupts current speech. Cancellation propagates to recording, transcription,
chat providers that support cancellation, and speech playback. Browser speech
supports rate, pitch, volume, and future voice selection through provider
preferences. Available voices and playback behavior depend on the host browser
and operating-system voice installation.

Chat, STT, and TTS provider selection are independent. Changing the selected
STT provider replaces the provider held by the existing `VoiceInputService`
without replacing its recorder or restarting the application. Mock STT runs
only when explicitly selected; Whisper failures are surfaced and never trigger
a fallback. Native Whisper health returns a safe structured result covering the
configured executable, readable model, FFmpeg invocation, writable temporary
directory, language, and bounded timeout. Development diagnostics log provider
identity and health/invocation outcomes only, never audio, transcripts, paths,
credentials, or authorization data.

### System Control Center

The Settings workspace is a configuration layer owned by `src/settings/`.
`SettingsService` aggregates existing Chat, Voice, TTS, Codex, Project
Intelligence, Memory, Approval, and SQLite services; it does not reproduce their
business logic. Provider switching and project-root changes are forwarded to
the owning runtime service. React settings cards contain presentation and user
input only.

`HealthCheckService` and `DiagnosticsService` normalize subsystem availability
as PASS, WARNING, ERROR, or UNKNOWN. One manual refresh and one ten-second
polling loop are owned by `useSettings`; polling exists only while Settings is
visible, page-hidden intervals are skipped, and a newer refresh generation makes
older unfinished refreshes unable to overwrite the UI. A narrow native
`system_information` command returns non-sensitive application/backend version
and platform metadata. No environment variables, secret values, API keys,
tokens, executable paths, telemetry, repair actions, or configuration migration
are exposed.

Whisper.cpp diagnostics are deliberately component-level. The Rust health
command checks the configured executable, executable runnable probe, model
presence, model readability, FFmpeg probe, writable temporary directory,
language, thread count, and timeout. The frontend displays these checks without
showing executable paths, model paths, raw environment variables, audio, or
transcripts.

### Local Wake Word

`src/wakeword/` owns an independent `WakeWordProvider`, `WakeWordService`,
`WakeWordStateMachine`, factory, and React hook. The current provider uses a
narrow Tauri command boundary backed by Windows `System.Speech` with a
single-phrase grammar for `憐星`. The provider is replaceable and does not depend
on Chat, Whisper, Memory, workflows, or project automation.

The Rust boundary owns the recognizer process and terminates it on stop,
disable, replacement, and application exit. It emits only confidence and
detection time. The service owns deterministic transitions, cancellation
generations, cooldown, duplicate suppression, TTS pause/resume behavior, and
the `WakeActivated` application event. Ambient audio and surrounding speech do
not cross the command boundary.

### 45-Second Voice Conversation

`src/conversation/session/ConversationSessionManager.ts` is the authoritative
state machine for hands-free sessions. Its states are asleep, waking, listening,
recording, transcribing, thinking, speaking, waiting-for-follow-up, ending, and
error. UI reads the state machine snapshot and does not derive a parallel state.

WakeWordService explicitly yields microphone ownership before a session starts.
The conversation captures bounded utterance windows through the active
VoiceInputService, uses the selected STT and Chat providers without fallback,
and plays responses through the active TTS service. On every terminal path it
cancels current work, releases the recorder, and returns ownership to
WakeWordService.

ConversationTimeout owns one 45-second user-inactivity timer. It resets only
after accepted user speech, remains active while waiting or recording, and
pauses during transcription, Chat processing, and speech playback. Operation
generations prevent a cancelled session or stopped playback from continuing a
stale turn.

### Voice Activity and Interruption

`src/vad/` defines a replaceable VoiceActivityProvider and a local Web Audio
implementation. During recording it analyzes the same MediaStream already
owned by VoiceRecorder. During TTS, when normal recording is stopped, it owns
one temporary echo-constrained microphone stream for barge-in detection. It
never opens alongside another active capture stream.

The provider emits speech-started, speech-ended, activity, and normalized error
events with energy, confidence, and silence duration. Speech-ended closes
bounded utterances. Speech-started during TTS transitions the authoritative
conversation state through interrupted and recovering, stops TTS, cancels
provider work, invalidates the turn generation, applies a post-output guard,
and begins a fresh recording.

Echo controls are layered: an explicit output-speaking state, no normal STT
during TTS, adaptive VAD calibration, a post-TTS guard interval, transcript
similarity rejection, and WakeWordService microphone ownership. This is echo
risk reduction, not an acoustic echo cancellation implementation.

### Windows Mandarin Speech Playback

Desktop speech playback defaults to the native Windows Speech provider through
a narrow Tauri command boundary. It prefers an installed `zh-CN` voice, then
the local `zh-TW` Mandarin voice. Text is passed through process stdin rather
than interpolated into a command, and cancellation terminates the owned speech
process. Browser Speech remains a replaceable provider but is not the Windows
desktop default.

### Project Intelligence

Project intelligence is a local, read-only boundary for inspecting one project
directory explicitly approved by the user. The canonical root is stored only in
Tauri managed process state and is never persisted. React accesses the feature
through `ProjectIntelligenceService` and six narrow IPC commands; it cannot read
files or launch processes directly.

Rust owns bounded recursive metadata scanning, deterministic planning-document
parsing, and repository status. Scans ignore secrets, generated directories,
symbolic links, and junction escapes, and enforce limits for files,
directories, depth, and returned metadata. No project file contents are
returned by the scanner.

Repository status invokes the exact `git` executable without a shell, uses only
fixed read-only argument arrays, runs only inside the approved canonical root,
limits output, and applies a timeout. The frontend cannot supply Git commands
or arguments. Git writes, arbitrary file reads, project modification,
background monitoring, network access, and automatic discovery are not part of
this boundary. TASK-027 may depend on these read-only Project Scanner, Task
Summary, and Repository Status capabilities but must not bypass this service.

### Tool Calling

Tool calling is a provider-independent local framework owned by `src/tools/`.
It defines tool metadata, categories, parameters, permissions, routing,
execution, policy checks, result normalization, health checks, and a developer
panel for manual inspection. The framework is local-only and does not add
telemetry, cloud execution, background services, browser automation, shell
execution, or Git write capability.

`ToolRouter` is the application-facing entry point. It resolves a registered
tool, validates declared parameters, applies `ToolPolicy`, delegates execution
to `ToolExecutor`, and returns a normalized `ToolResult`. Read-only tools are
allowed by default. Write tools require explicit user confirmation. Dangerous
and process-execution tools are not implemented.

The initial built-in tools are read-only placeholders for Project Scanner,
Project Health, Task Summary, Repository Status, Memory Search, and Settings
Reader. Project and repository tools delegate to the existing approved-root
Project Intelligence service. Memory Search delegates to `MemoryService`.
Settings Reader reads only one explicit non-secret setting key and refuses
secret-like keys.

Conversation may request tool execution through `ConversationManager`, but
`ChatEngine` remains AI-only and does not directly route tools. LLM-requested
tool calls must remain validated by the router and controlled by the user.

### Workflow Engine

The local workflow foundation is owned by `src/workflow/`. `WorkflowEngine`
controls deterministic lifecycle transitions, sequential step execution,
conditional steps, bounded retry, timeout, cancellation, progress, and
in-memory checkpoints. `WorkflowRegistry` contains only statically registered
definitions; dynamic loading and scheduling are not supported.

Workflow steps invoke registered tools through `ToolRouter`. They do not call
AI providers, access project files, issue shell commands, write Git state, or
automate the operating system or browser. Built-in definitions cover Project
Scan, Project Health Review, Task Summary, Memory Lookup, and deterministic
Conversation Summary. Workflow context and checkpoints remain process-local;
there is no cloud execution, telemetry, or workflow persistence.

### Multi-Agent Orchestrator

The local agent coordination foundation is owned by `src/agents/`. LianXing is
the sole executive assistant and the only user-facing participant. The
`MultiAgentOrchestrator` deterministically maps declared task types to eligible
registered agents, delegates through `AgentCoordinator`, and returns normalized
single-agent, multi-agent, partial, timeout, cancellation, and failure results
to the executive boundary.

Project AI, Research AI, and Creative AI are fixed placeholder adapters over
approved Workflow Engine definitions. They do not reason autonomously or gain
direct access to providers, files, SQLite, Git, shells, browsers, or users.
Policy bounds concurrency, timeout, retry, and cancellation propagation. Agent
registration is static, coordination is local, and there is no telemetry,
dynamic agent creation, free-form agent messaging, or cloud orchestration.

### Codex Execution Boundary

The Projects workspace accesses locally installed Codex only through
`CodexExecutionService` and four narrow Tauri commands. Rust resolves and
verifies the native Codex executable, owns the process, constructs the fixed
non-interactive invocation, passes the approved task through stdin, and fixes
the working directory to the existing canonical project-intelligence root.
React cannot supply an executable, command array, environment, or working
directory and cannot spawn a process.

Execution requires a short-lived in-memory approval record bound to request ID,
canonical root, title, and SHA-256 prompt hash. Approvals are single-use. Only
one execution can be active, and Rust enforces timeout, cancellation, bounded
stdout/stderr, basic secret redaction, status reporting, registry cleanup, and
shutdown cancellation. The bridge exposes no generic shell and performs no
automatic Git add, commit, push, reset, clean, branch, tag, or pull-request
operation. Prompts and execution history are not persisted or sent to LianXing
telemetry; Codex network behavior remains governed by the installed product.

### Unified Approval Boundary

All sensitive-action approval state is process-local and backend-authoritative
in `src-tauri/src/approval/`. The React `src/approval/` modules provide policy
presentation, IPC adaptation, observable UI state, and the Approval Center; they
cannot issue or consume an execution authorization by setting a boolean.

The backend binds every record to its approval ID, category, canonical project
root, action type, and canonical action payload with SHA-256. Records have
explicit pending, approved, rejected, expired, consumed, cancelled, and
superseded transitions. Approvals are bounded to 500 records, expire after ten
minutes by default, remain single-use, and are never persisted or synchronized.
Critical policy types have a shorter expiry and a future explicit-phrase field,
but no critical execution path is enabled by this foundation.

Codex is the only fully integrated source module. Preparing a Codex task creates
a unified high-risk approval; Approval Center can approve, reject, cancel, or
supersede it; and Rust recomputes the exact prompt/root binding and consumes the
record immediately before process startup. Editing creates a new request and
invalidates the previous approval. Future file, Git, paid API, external-system,
project-state, and sensitive-settings actions must integrate with this boundary
before execution, but TASK-031 does not implement those actions.

### Project Command Center

Dashboard is the default Project Command Center and aggregates read-only status
through `src/command-center/CommandCenterService.ts`. It concurrently reads
existing Project, Conversation, Approval, Codex, Memory, Voice, provider-health,
SQLite, and Project Intelligence boundaries and normalizes unavailable sources
without blocking the complete dashboard.

The React hook owns one five-second polling interval while Dashboard is visible,
prevents overlapping refreshes, stops polling when another workspace is active,
and supports manual refresh. Dashboard state is process-local presentation state
and is not persisted. Build and test status remain unknown unless a future
approved read-only source provides them; Command Center never launches shell,
Git, Codex, workflows, voice recording, or approval actions.

`AttentionEngine` applies deterministic rules to missing project roots, pending
or expired approvals, active Codex tasks, offline health sources, unavailable
memory, and project warnings. It does not call AI or create notifications. The
Command Center displays compact summaries only and does not expose conversation
prompts, memory contents, credentials, or hidden environment configuration.

### Future Modules

Future chat, project, task, settings, and memory screens must use application
services and existing contracts. They must not import concrete database or AI
provider implementations directly from UI components.

## 3. Folder Structure

```text
LianXingAIOS/
├── docs/
│   └── Architecture.md
├── src/
│   ├── database/
│   │   └── repositories/
│   ├── memory/
│   ├── navigation/
│   ├── providers/
│   ├── state/
│   ├── voice/
│   ├── App.tsx
│   ├── App.css
│   └── main.tsx
└── src-tauri/
    ├── capabilities/
    ├── src/
    ├── Cargo.toml
    └── tauri.conf.json
```

- `src/` contains the React application and frontend architecture modules.
- `src/providers/` owns chat provider contracts, shared chat types, the provider
  factory, Mock provider, and DeepSeek provider.
- `src/memory/` owns memory contracts, memory types, factory, service facade,
  and Mock memory provider.
- `src/database/` owns the SQL wrapper, singleton connection provider,
  repository contract, repository factory, and database types.
- `src/database/repositories/` contains concrete repositories. Only
  `SettingsRepository` exists today.
- `src/navigation/` owns supported workspace metadata, navigation context,
  provider adapter, and menu UI.
- `src/state/` owns the global AppState contract, defaults, Context provider,
  and consumer hook.
- `src/voice/` owns microphone permission and device handling, recording,
  local voice state, the STT contract, Mock and optional local Whisper
  transcription providers, factory, and UI hook.
- `src/workflow/` owns deterministic workflow definitions, context, lifecycle,
  sequential execution, registry, factory, events, checkpoints, and UI hook.
- `src/agents/` owns agent contracts, static registration, deterministic
  capability routing, policy, coordination, normalized aggregation, and UI hook.
- `src/components/` is reserved for reusable presentation components. It is not
  present in the Sprint 1 implementation and must not contain business logic.
- `src/services/` is reserved for application-level orchestration services.
  Memory currently supplies its own domain service in `src/memory/`; no general
  services directory exists yet.
- `src-tauri/` owns native configuration, capabilities, Rust entry points, and
  generated Tauri schemas. Native business features are not implemented.
- `docs/` owns durable project documentation and architecture decisions.

## 4. Application Layers

The long-term dependency direction is downward. A lower layer must never import
or invoke a higher layer.

```mermaid
flowchart TB
    UI["UI"] --> AppState["Application State"]
    AppState --> Service["Service Layer"]
    Service --> Provider["Provider Contracts"]
    Service --> Repository["Repository Contracts"]
    Repository --> SQLite["SQLite"]
```

The diagram is the required direction for integrated features, not a claim that
all layers are connected today. Sprint 1 deliberately leaves chat, memory, and
database services disconnected from the UI.

### UI

Renders data and forwards user intent. It may use hooks and application-facing
services. It must not issue SQL, hold API credentials, select concrete provider
classes, or contain domain persistence logic.

### Application State

Holds process-local presentation and application selection state. It is not a
database and must not become a cache for persistent domain records.

### Service Layer

Coordinates a use case through interfaces. Services hide provider selection and
repository details from React. `MemoryService` is the current example. Future
chat and project services belong at this boundary.

### Provider

Adapts an external or local capability to an internal contract. Providers own
protocol translation, cancellation, health checks, and normalized errors. They
must not render UI or make persistence decisions.

### Repository

Expresses persistence operations in domain terms and owns SQL statements for a
single data concern. Repositories receive the shared database abstraction and
must not depend on React.

### SQLite

Stores local durable data in the Tauri application data area. SQLite is an
implementation detail behind `Database`, `DatabaseProvider`, and repositories.

## 5. Provider Architecture

```mermaid
classDiagram
    class Provider {
      +name()
      +health()
      +cancel()
    }
    class ChatProvider {
      +chat(messages)
      +stream(messages)
    }
    class MockProvider
    class DeepSeekProvider
    Provider <|-- ChatProvider
    ChatProvider <|.. MockProvider
    ChatProvider <|.. DeepSeekProvider
    ProviderFactory --> ChatProvider
```

- `Provider` defines stable provider identity, health, and cancellation.
- `ChatProvider` extends it with standard and streaming chat contracts.
- `MockProvider` returns deterministic local responses and remains the factory
  default. It performs no network access.
- `DeepSeekProvider` adapts the chat contract to the Tauri IPC boundary. The
  Rust proxy owns credentials, HTTP transport, SSE buffering, timeouts,
  cancellation, input limits, and safe backend errors. Stream events are
  isolated by request identifier.
- `ProviderFactory` maps explicit provider names to implementations. It supports
  only `mock` and `deepseek` in the current baseline.

OpenAI, Claude, Gemini, and Codex are future provider candidates. They must
implement `ChatProvider`, be added explicitly to shared provider identity types,
and be selected through the factory or a future service. Their names here do not
mean they are implemented.

## 6. Memory Architecture

```mermaid
flowchart LR
    Consumer["Future application service"] --> MemoryService
    MemoryService --> Memory["Memory interface"]
    MemoryFactory --> MockMemoryProvider
    MockMemoryProvider -. implements .-> MemoryProvider
    MemoryProvider -. extends .-> Memory
```

- `MemoryService` is the application-facing facade. It delegates all operations
  and never exposes its concrete provider.
- `Memory` defines save, load, search, delete, clear, and health operations.
- `MemoryProvider` extends that contract with provider identity.
- `MemoryFactory` currently creates only `MockMemoryProvider`.
- `MockMemoryProvider` is process-local, non-persistent, and performs basic text
  and category filtering only.

Vector memory and cloud memory are future architecture options. They must remain
behind `MemoryProvider`; embeddings, vector databases, semantic ranking, and
cloud synchronization are not implemented.

## 7. Database Architecture

```mermaid
flowchart LR
    FutureService["Future service"] --> RepositoryFactory
    RepositoryFactory --> SettingsRepository
    SettingsRepository --> Database
    DatabaseProvider --> Database
    Database --> SqlPlugin["Tauri SQL plugin"]
    SqlPlugin --> SQLite
```

- `Repository<T>` defines `get`, `set`, `remove`, and `exists` operations.
- `SettingsRepository` is the only concrete repository and owns all SQL for the
  `settings` table.
- `RepositoryFactory` constructs a settings repository using the database
  obtained from `DatabaseProvider`.
- `DatabaseProvider` is a singleton and caches one connection promise. Failed
  connection attempts clear the cache so a later call can retry.
- `Database` validates configuration, loads the Tauri SQL connection, and
  creates the settings table if it does not exist.

UI code never accesses SQLite directly because doing so would couple rendering
to storage technology, distribute SQL across components, bypass connection
ownership, and make schema changes unsafe. Future message, project, task, and
memory repositories must be added only when their own tasks define them.

## 8. Navigation Architecture

The application uses workspace navigation inside one Tauri window. Supported
workspace identifiers are `dashboard`, `chat`, `projects`, `tasks`, `memory`,
`settings`, and `about`.

`NavigationMenu` reads and writes navigation state through `useNavigation`.
`NavigationProvider` does not own a second workspace state; it adapts the
workspace and setter from AppState into the navigation-specific context.
Dashboard is the default and only implemented workspace.

React Router is intentionally absent because Sprint 1 has no URL-addressable
pages, browser history requirement, nested route data loading, or multi-window
routing. Introducing a routing library for simple in-window workspace selection
would add state duplication and unnecessary dependency weight. This decision
may be reviewed only if future requirements introduce genuine route semantics.

## 9. Dependency Rules

These rules are permanent unless an approved architecture change updates this
document:

1. UI never imports the SQL plugin, `Database`, `DatabaseProvider`, or concrete
   repositories.
2. UI never constructs concrete AI or memory providers.
3. Providers never import React, UI, navigation, application state, or database
   modules.
4. Memory providers remain independent of chat providers and persistence unless
   a future provider explicitly implements persistence behind the memory
   contract.
5. SQL exists only in database abstractions and concrete repositories.
6. All persistent data access uses repository interfaces or repository-backed
   services.
7. `DatabaseProvider` owns the single application database connection.
8. Application-wide transient state uses React Context; Redux, Zustand, MobX,
   XState, and equivalent libraries are not part of the current architecture.
9. Workspace navigation uses AppState as its single state owner and does not use
   URLs, browser history, or local storage.
10. Provider selection uses stable provider identifiers and abstractions. No
    silent fallback to a paid provider is permitted.
11. Secrets must not be logged, committed, or returned in errors.
12. Secret-bearing remote-provider requests cross a narrow Tauri Rust command
    boundary. Frontend code must never receive provider credentials or construct
    their authorization headers.
13. Memory, provider, database, and navigation modules must not depend on UI.
14. New dependencies require a task-specific need and architecture review.
15. Features must be added one task at a time without unrelated refactoring.
16. Microphone recording starts only from an explicit user action. Captured
    audio remains in memory and never crosses a network or persistence boundary
    unless a future approved task defines that behavior.
17. Voice state and speech-to-text providers remain independent from Chat,
    ChatProvider, Memory, repositories, and global AppState.
18. Project inspection requires explicit root approval and must remain inside
    the canonical root through the dedicated Rust project-intelligence module.
19. Frontend code must not access the filesystem, spawn processes, or construct
    Git commands. Repository inspection uses only the fixed read-only Rust Git
    operations documented above.
20. Tool calls must be registered, policy-checked, and routed through
    `ToolRouter`; UI, providers, and ChatEngine must not execute arbitrary local
    capabilities directly.
21. Tool implementations must not expose secrets, execute unrestricted commands,
    write files, automate browsers, perform Git writes, or bypass the
    approved-root project-intelligence boundary.
22. Workflow steps must execute deterministic registered capabilities through
    `ToolRouter`; workflows must not call AI providers or privileged platform
    capabilities directly.
23. Workflow execution remains sequential and local. Autonomous planning,
    multi-agent orchestration, scheduling, dynamic loading, and workflow cloud
    persistence require separately approved architecture changes.
24. LianXing remains the only user-facing assistant. Sub-agents return typed
    results to the orchestrator and must not communicate with users directly.
25. Agents may invoke only approved Workflow Engine capabilities. They must not
    bypass `ToolRouter` or access providers, persistence, files, processes, Git,
    browser automation, or operating-system automation directly.
26. Codex execution must use the existing approved-root state, an exact
    single-use approval, a verified native executable, fixed backend arguments,
    and direct Rust process ownership. Generic shell access and automatic Git
    writes are prohibited.
27. Sensitive or write-capable actions must use the unified backend approval
    registry. Frontend state is presentation only and cannot authorize action.
28. Approval records must be exact-action and exact-root bound, expiring,
    single-use, bounded, process-local, and free of secrets.
29. Command Center is read-only aggregation. It must not execute capabilities,
    mutate domain state, approve requests, or introduce overlapping polling.

## 10. Future Roadmap

The roadmap describes architecture direction only. It does not authorize or
claim implementation.

### Sprint 2 — Secure application services

- Integrate the secure provider boundary into the approved conversation
  workflow without exposing concrete providers to React.
- Introduce application-facing chat orchestration without coupling React to a
  concrete provider.
- Add focused behavioral testing around provider streaming, cancellation,
  repositories, memory, state, and navigation.
- Address AppState Context update granularity before consumer count grows.

### Sprint 3 — Domain modules and persistence

- Define project, task, and conversation domain services through explicit
  interfaces.
- Add repositories only for approved persistent domain models.
- Define a persistent memory provider behind the existing memory contract if
  product requirements require it.
- Preserve schema ownership and introduce a deliberate migration strategy.

### Sprint 4 — Provider and platform expansion

- Add approved AI providers through `ChatProvider` implementations.
- Evaluate local, vector, or cloud memory providers without changing UI-facing
  service contracts.
- Extend the voice foundation only behind its replaceable STT contract and with
  least-privilege platform permissions.
- Review whether navigation requirements justify a routing abstraction.

## 11. Known Technical Debt

Only debt confirmed by the Sprint 1 stabilization review is listed here.

### DeepSeek credential storage

**Description:** DeepSeek traffic now crosses the Rust proxy, but API keys are
provided through process environment configuration rather than an operating-
system credential store.  
**Impact:** Deployment must provision user-owned keys safely; compiling or
shipping a shared key remains prohibited.  
**Direction:** Add operating-system secure credential storage in a separately
approved task.

### Testing

**Description:** The project has no configured automated test runner or focused
behavioral tests.  
**Impact:** Builds verify types and compilation but not provider streaming,
cancellation, repository behavior, navigation, or memory semantics.  
**Direction:** Add focused tests at module boundaries without introducing a
large testing abstraction.

### AppState optimization

**Description:** AppState Context recreates its setter functions and context
value whenever state changes.  
**Impact:** As consumers grow, unrelated state changes may cause unnecessary
rerenders.  
**Direction:** Stabilize actions and split read contexts only when measurements
or consumer growth justify it.

### Git

**Description:** The Sprint 1 review found a `.git` directory that was not a
valid Git repository.  
**Impact:** Change history, secret review, and release readiness cannot be
verified reliably.  
**Direction:** Restore or initialize valid repository metadata before further
sprint work and verify ignore rules, including tracking `.env.example`.

### Documentation

**Description:** Architecture, PRD, and Roadmap documentation was absent at the
end of Sprint 1. This document resolves the architecture portion only.  
**Impact:** Product intent and milestone decisions remain distributed across
task files until the remaining documents exist.  
**Direction:** Establish dedicated product requirements and roadmap documents
and keep them aligned with this architecture baseline.

## 12. Appendix

### Glossary

- **AppState:** The single React Context state containing application-level
  selections and status.
- **Provider:** A replaceable adapter that implements an internal capability
  contract.
- **Repository:** A persistence abstraction that owns storage operations for one
  data concern.
- **Service:** An application-facing coordinator that delegates to providers or
  repositories without exposing their implementations.
- **Workspace:** A named in-window application area selected by navigation.
- **Mock:** A deterministic local implementation used without external systems.
- **Tauri command:** A typed frontend-to-Rust invocation that can form a trusted
  local boundary for privileged operations.

### Folder Naming

- Use lowercase plural folder names for capability collections, such as
  `providers`, `repositories`, and `services`.
- Use PascalCase filenames for exported classes, interfaces, providers,
  repositories, and React components.
- Use `types.ts` or a domain-specific `*Types.ts` file for shared types only when
  those types have more than one consumer.
- Keep concrete implementations next to their contract unless a dedicated
  implementation subfolder materially improves ownership.

### Coding Principles

- Prefer small functions with one responsibility.
- Use meaningful names and explicit TypeScript types at module boundaries.
- Avoid duplicated logic, magic values, dead code, and debug output.
- Normalize external errors without exposing credentials or sensitive content.
- Use parameter binding for SQL values.
- Keep changes isolated to the current task.

### Architecture Principles

- Depend on contracts, not concrete implementations.
- Preserve one-way dependency flow from UI toward infrastructure boundaries.
- Keep domain capabilities replaceable and independently testable.
- Apply least privilege to native capabilities and remote access.
- Do not add infrastructure before a concrete requirement exists.
- Treat this document and verified source code as the architecture baseline; if
  they diverge, the responsible task must update one or both explicitly.
