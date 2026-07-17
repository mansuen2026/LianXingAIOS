# TASK-038.md

## Project
LianXing AI OS

**Title:** Voice Interruption, Echo Control, and Conversation Reliability  
**Priority:** High  
**Prerequisite:** TASK-037 PASS

## Goal
Make voice conversation feel natural by allowing the user to interrupt speech, preventing the assistant from transcribing its own TTS, and stabilizing audio state transitions.

## Barge-in behavior
While the assistant is speaking:

- Detect user speech activity locally
- Stop or duck TTS
- Cancel pending playback
- Switch to recording
- Transcribe the user's new utterance
- Cancel stale assistant generation when appropriate

## Echo prevention
Implement layered protection:

- Pause normal STT capture during TTS unless barge-in detector is active
- Use an output-speaking flag
- Add a short post-TTS guard interval
- Reject transcripts that strongly match the assistant's just-spoken text
- Prevent wake-word reactivation from assistant audio

Do not claim full acoustic echo cancellation unless an actual AEC implementation exists.

## Voice activity detection
Add a local VAD abstraction:

- speech started
- speech ended
- silence duration
- energy/confidence
- health

Use it for barge-in and utterance boundaries. Keep provider replaceable.

## Cancellation
One user interruption must cancel all stale work tied to the previous turn:

- TTS playback
- pending chat stream when policy permits
- transcript auto-submit timer
- stale UI state updates

Use turn IDs or session generation IDs to reject late results.

## Reliability rules
- One microphone owner
- One active recording
- One active TTS playback
- One active conversation turn
- Late async responses cannot overwrite newer state
- Every cancellation is idempotent

## UX
Show states such as Listening, Thinking, Speaking, Interrupted, and Recovering. Provide an explicit Stop button at all times during an active session.

## Validation
Test:

- Interrupt within first second of TTS
- Interrupt after long response
- Rapid repeated interruptions
- Assistant voice does not become user transcript
- Wake word does not loop from “我在”
- Late DeepSeek response is ignored after cancellation
- Session remains usable after errors

## Privacy
VAD remains local. Do not persist raw audio.

## Forbidden
No persistent memory, multi-project manager, avatar, or desktop companion.

## Required output
Return Summary, Architecture Changes, Files Changed, Interruption Tests, Echo-Control Tests, Privacy Review, Review Result.

Stop. Do not begin TASK-039.
