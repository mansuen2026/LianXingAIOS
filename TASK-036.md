# TASK-036.md

## Project
LianXing AI OS

**Title:** Local Wake Word — “憐星”  
**Priority:** High  
**Prerequisite:** TASK-035 PASS

## Goal
Allow the user to wake the assistant locally by saying “憐星”, without sending ambient audio to a cloud service.

## Target behavior

```text
Idle
→ user says “憐星”
→ local wake-word engine detects it
→ assistant enters Awake state
→ TTS replies “我在”
→ emits WakeActivated event
```

## Architecture
Create an independent wake-word subsystem:

- `WakeWordProvider`
- `WakeWordService`
- `WakeWordStateMachine`
- `WakeWordFactory`
- `useWakeWord`
- Rust command boundary if native process access is required

Do not reuse full Whisper transcription continuously. Wake-word detection must be lightweight and local.

## Provider strategy
Implement one local provider using the lowest-cost viable method supported on Windows. Keep the provider replaceable.

Required provider contract:

- `initialize()`
- `start()`
- `stop()`
- `pause()`
- `resume()`
- `health()`
- event: detected
- event: error

## States

- disabled
- initializing
- idle-listening
- detected
- paused
- error

Transitions must be deterministic and cancellable.

## Privacy
- No cloud wake-word service
- Do not persist ambient audio
- Keep only the shortest required in-memory audio window
- Do not log audio
- Do not log surrounding speech
- Show a visible indicator while wake listening is active

## False activation controls
- Configurable sensitivity
- Cooldown after activation
- Ignore activation while TTS is speaking unless barge-in mode permits it
- Prevent duplicate activation events

## Settings integration
Add:

- Enable wake word
- Wake phrase display: 憐星
- Sensitivity
- Microphone device
- Health
- Test wake word

Default must be disabled until microphone permission and local engine health pass.

## Startup behavior
The app may start minimized or in tray mode only if already supported safely. Do not implement desktop avatar here.

## Validation
- Detect “憐星” spoken naturally in Mandarin/Cantonese-accented Mandarin where feasible
- Do not trigger repeatedly from one utterance
- Disable stops microphone capture
- Sleep/resume recovers
- Device changes recover
- TTS playback does not cause repeated wake loops
- No network request during detection

## Documentation
Update README, Architecture, and Privacy documentation.

## Forbidden
No 45-second conversation session, no persistent memory, no project automation, no avatar, no desktop movement.

## Required output
Return Summary, Files Changed, Dependencies Added, Health Results, False-Positive Test, Privacy Review, Validation, Review Result, Remaining Work.

Stop. Do not begin TASK-037.
