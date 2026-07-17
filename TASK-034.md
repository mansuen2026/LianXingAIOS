# TASK-034.md

## Project
LianXing AI OS

**Title:** System Control Center  
**Priority:** Critical  
**Prerequisite:** TASK-033.1 completed  
**Target:** v1.0 foundation

## Goal
Replace the placeholder Settings workspace with a production-ready System Control Center that centralizes configuration, provider selection, diagnostics, health checks, and system information.

## Scope
Implement a configuration layer for existing subsystems only. Reuse Chat, Voice, TTS, Memory, Codex, Approval, Project Intelligence, Conversation, and Command Center modules.

## Required modules
Create or complete:

- `src/settings/SettingsTypes.ts`
- `src/settings/SettingsService.ts`
- `src/settings/SettingsFactory.ts`
- `src/settings/SettingsViewModel.ts`
- `src/settings/useSettings.ts`
- `src/settings/DiagnosticsService.ts`
- `src/settings/HealthCheckService.ts`
- `src/settings/ProviderSettings.tsx`
- `src/settings/VoiceSettings.tsx`
- `src/settings/TtsSettings.tsx`
- `src/settings/CodexSettings.tsx`
- `src/settings/ProjectSettings.tsx`
- `src/settings/MemorySettings.tsx`
- `src/settings/SystemInformation.tsx`

## Provider settings
Display independently:

- Chat Provider: Mock / DeepSeek
- STT Provider: Mock STT / Whisper.cpp
- TTS Provider: Browser Speech
- Active provider
- Model or voice
- Health
- Last checked time

Provider changes must update the active runtime service immediately. No stale provider instance and no silent fallback.

## Whisper diagnostics
Verify and display separate results for:

- Whisper executable exists
- Whisper executable is runnable
- Model exists
- Model is readable
- FFmpeg exists
- Temporary directory is writable
- Language
- Threads
- Timeout

Never reduce all failures to `Whisper.cpp not configured`.

## TTS settings
Allow:

- Voice selection
- Rate
- Pitch
- Volume
- Test playback

No cloud TTS.

## Codex settings
Display:

- CLI availability
- CLI version
- Current model
- Health
- Approved project root
- Last execution result

Only health check is available in Settings. Execution remains in Project workflows.

## Project settings
Display and manage:

- Approved project root
- Repository status
- Branch
- Last scan
- Approve root
- Clear root

Reuse existing safe project APIs.

## Memory settings
Display:

- Current memory provider
- Health
- Entry count
- Last update

Allow clearing Mock Memory only. Persistent memory work belongs to TASK-039.

## Diagnostics
Add one-click diagnostics for:

- DeepSeek
- Whisper
- Browser Speech
- Codex
- SQLite
- Memory
- Voice
- Approval
- Project Intelligence

Statuses:

- PASS
- WARNING
- ERROR
- UNKNOWN

## Refresh behavior
- Manual refresh
- Automatic refresh every 10 seconds
- Pause when page is hidden
- Prevent duplicate polling
- Cancel previous unfinished refresh before starting another

## UI
- Professional two-column layout
- Compact cards
- Search/filter box
- Clear active-provider labels
- No charts
- No decorative animation

## Security and privacy
Never display or log:

- API keys
- Tokens
- Authorization headers
- Raw environment values
- Audio recordings
- Full private filesystem paths unless necessary for user-selected configuration

No telemetry and no analytics.

## Error model
Normalize:

- `SETTINGS_ERROR`
- `HEALTH_CHECK_FAILED`
- `PROVIDER_UNAVAILABLE`
- `INVALID_CONFIGURATION`
- `PROJECT_NOT_APPROVED`
- `WHISPER_EXECUTABLE_NOT_FOUND`
- `WHISPER_MODEL_NOT_FOUND`
- `FFMPEG_NOT_FOUND`
- `UNKNOWN_SETTINGS_ERROR`

## Documentation
Update:

- `README.md`
- `docs/Architecture.md`

Document configuration ownership, provider ownership, diagnostics, health model, and privacy boundaries.

## Validation
Run:

```powershell
npm.cmd run build
Push-Location src-tauri
cargo fmt --check
cargo test
cargo check
Pop-Location
npm.cmd run tauri dev
```

Manual acceptance:

- Settings workspace loads
- Every provider is displayed independently
- Provider switching works without restart
- Whisper diagnostics identify exact missing component
- DeepSeek, Codex, SQLite, Memory, Project, Voice, and Approval health checks work
- No duplicate polling
- Existing workspaces remain functional

## Forbidden
Do not implement wake word, continuous listening, persistent memory, multi-project registry, avatar, desktop companion, browser automation, Git write, cloud sync, automatic repair, or autonomous configuration.

## Required output
Return:

1. Summary
2. Files Changed
3. Dependencies Added
4. Validation
5. Security Review
6. Review Result: PASS / REQUIRES CHANGES / BLOCKED
7. Remaining Work

Stop. Do not begin TASK-035.
