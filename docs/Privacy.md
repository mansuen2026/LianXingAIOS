# Privacy

## Local wake word

Wake-word listening is optional and disabled by default. When enabled, the
application asks the Windows local speech subsystem to recognize only the fixed
phrase `憐星` from the system default microphone.

- Audio is processed locally and is not sent to DeepSeek or another network
  service.
- The application does not persist, upload, log, or expose ambient audio.
- The recognizer does not return surrounding speech or a transcript. It returns
  only a wake detection confidence value.
- Microphone capture stops when wake word is disabled, paused, replaced, or when
  the application exits.
- Listening pauses during text-to-speech playback unless a future setting
  explicitly enables barge-in.
- The settings and footer indicators show when local listening is active.

Windows may require a compatible local Chinese speech recognition component.
If that component or the default microphone is unavailable, health fails and
wake listening does not start.

## Voice conversation

Hands-free conversation transfers microphone ownership away from the wake-word
provider so two capture systems cannot run together. Recorded utterances remain
in memory until they cross the local Whisper command boundary. Whisper
temporary input, WAV, and transcript files are bounded to the application cache
and removed after each request, including cancellation and failure paths.

Production code does not log audio or transcripts. Ending a session, inactivity
timeout, application minimization, or an error cancels recording and returns the
microphone to local wake listening when enabled.

## Voice activity detection

Voice activity detection runs entirely in the application through Web Audio.
It calculates short-lived RMS energy, adaptive noise level, confidence, and
silence duration. It does not retain samples, create audio files, generate a
transcript, or make a network request.

During normal recording VAD shares the recorder's MediaStream. During assistant
playback it temporarily owns one microphone stream and releases it before a new
recording starts. Only activity measurements and state transitions reach the
conversation UI.
