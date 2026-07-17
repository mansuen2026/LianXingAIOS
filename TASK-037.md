# TASK-037.md

## Project
LianXing AI OS

**Title:** 45-Second Voice Conversation Mode  
**Priority:** High  
**Prerequisite:** TASK-036 PASS

## Goal
After wake-word activation, provide a natural hands-free conversation session. The assistant remains ready for follow-up speech and returns to wake-word idle after 45 seconds of user inactivity.

## Target behavior

```text
User: “憐星”
Assistant: “我在”
→ listening
→ transcribe with Whisper.cpp
→ send to Chat provider
→ speak answer
→ listen again
→ after 45 seconds without user speech, end session
→ return to wake-word idle
```

## Conversation states

- asleep
- waking
- listening
- recording
- transcribing
- thinking
- speaking
- waiting-for-follow-up
- ending
- error

Create one authoritative state machine. UI must not infer state independently.

## Session timer
- 45 seconds of user inactivity
- Reset when valid user speech is detected
- Do not reset from TTS audio
- Pause timer while processing a captured utterance
- End cleanly and return microphone ownership to WakeWordService

## Audio ownership
Only one subsystem may own the microphone at a time.

Required arbitration:

```text
WakeWordService owns mic while asleep
ConversationMode owns mic while awake
Ownership returns to WakeWordService when session ends
```

Prevent duplicate MediaRecorder or native capture instances.

## Speech flow
- Use active STT provider
- No Mock fallback when Whisper is selected
- Automatically submit non-empty transcript
- Ignore empty or low-confidence noise
- Display transcript and current state
- Use active Chat provider
- Speak assistant response with active TTS provider

## User controls
- Start conversation manually
- End conversation
- Mute microphone
- Stop speech playback
- Extend session
- Disable automatic listening

## Error recovery
Normalize microphone, STT, chat, TTS, timeout, and cancellation errors. A recoverable failure must return to listening or end safely; it must not leave the mic locked.

## Validation
Test at least five consecutive turns, silence timeout, manual end, provider error, microphone permission denial, TTS cancellation, and app minimize/restore.

## Privacy
No audio persistence. Temporary files removed after transcription. No transcript logging in production.

## Forbidden
No barge-in interruption logic beyond explicit Stop button; that belongs to TASK-038. No persistent memory or avatar.

## Required output
Return Summary, State Machine, Files Changed, Validation Matrix, Privacy Review, Review Result, Remaining Work.

Stop. Do not begin TASK-038.
