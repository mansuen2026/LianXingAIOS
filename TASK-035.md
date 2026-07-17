# TASK-035.md

## Project
LianXing AI OS

**Title:** v1.0 Stabilization, Windows Packaging, and Release Baseline  
**Priority:** Critical  
**Prerequisite:** TASK-034 PASS

## Goal
Turn the current development build into a stable, installable Windows desktop release without adding major features.

## Scope
Stabilize all existing modules:

- Desktop shell
- Chat and DeepSeek
- Voice recording
- Whisper.cpp STT
- Browser TTS
- Conversation manager
- Memory foundation
- Project Intelligence
- Approval Center
- Codex Execution Bridge
- Command Center
- System Control Center

## Required work

### Regression audit
Test every workspace and major state transition. Fix only release-blocking defects, data-loss risks, crashes, deadlocks, and broken UX paths.

### Startup
- Reliable application startup
- Friendly error when port or local resource is unavailable
- No blank screen
- No startup loop
- No unhandled Promise rejection
- Rust panic must not terminate without a normalized error

### Configuration
- `.env.example` complete
- Missing optional providers do not crash the app
- Missing Whisper configuration displays actionable diagnostics
- Secrets remain in Rust or secure environment ownership

### Windows packaging
Configure Tauri bundle for:

- Windows installer
- Application icon
- Product name: `LianXing AI OS`
- Version metadata
- Desktop shortcut
- Start menu entry
- Uninstaller

### Release artifacts
Produce:

- Installer
- Portable executable if supported by current Tauri configuration
- Checksums
- Release notes
- Known limitations

### Logging
- Development logs available
- Production logging bounded
- No credentials, transcripts, audio, or authorization headers
- Include crash context without private content

### Performance
- No duplicate health polling
- No duplicate microphone instances
- No duplicate Codex process
- Cancel stale async work
- Release temporary audio files
- Bound execution output and memory growth

### Accessibility
- Keyboard navigation for core controls
- Visible focus
- Buttons have accessible labels
- Provider health is not communicated by color only

## Release acceptance
The following real path must pass:

```text
Launch app
→ open Settings
→ select Whisper.cpp
→ record Chinese speech
→ receive Chinese transcript
→ send to DeepSeek
→ receive answer
→ play Browser TTS
→ approve a project root
→ scan project
→ submit approved Codex task
→ view result
→ close application
→ reopen application without crash
```

Persistent user memory is not required yet.

## Validation

```powershell
npm.cmd run build
Push-Location src-tauri
cargo fmt --check
cargo test
cargo check
Pop-Location
npm.cmd run tauri build
```

Manual tests on a clean Windows user profile where practical.

## Documentation
Update:

- `README.md`
- `CHANGELOG.md`
- `RELEASE_NOTES-v1.0.md`
- `docs/Installation-Windows.md`
- `docs/Known-Limitations.md`

## Forbidden
No wake word, background always-listening, persistent memory, multi-project registry, avatar, desktop companion, cloud sync, browser automation, or autonomous project write access.

## Required output
Return:

1. Summary
2. Release Artifacts
3. Files Changed
4. Validation
5. Manual Test Matrix
6. Security and Privacy Review
7. Review Result
8. Known Limitations

Stop. Do not begin TASK-036.
