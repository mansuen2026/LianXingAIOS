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
are no shell or unrestricted filesystem capabilities.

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
timeout. Voice state stays local to the voice hook and service; it is not Chat
state, ChatProvider state, or global AppState. Wake word, continuous listening,
playback, and text-to-speech are future capabilities.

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
