export type ContinuousSessionState =
  | "asleep"
  | "waking"
  | "listening"
  | "recording"
  | "transcribing"
  | "thinking"
  | "speaking"
  | "interrupted"
  | "recovering"
  | "waiting-for-follow-up"
  | "ending"
  | "error";

export interface ContinuousSessionSnapshot {
  sessionId: string | null;
  state: ContinuousSessionState;
  startedAt: string | null;
  lastUserActivityAt: string | null;
  endedAt: string | null;
  turnCount: number;
  transcript: string | null;
  microphoneMuted: boolean;
  automaticListening: boolean;
  error: string | null;
  outputSpeaking: boolean;
  vadEnergy: number;
  vadConfidence: number;
  silenceDurationMs: number;
  interruptionCount: number;
  vadHealth: "unknown" | "healthy" | "error";
}

type SessionAction =
  | "wake" | "listen" | "record" | "transcribe" | "think" | "speak"
  | "followUp" | "interrupt" | "recover" | "end" | "sleep" | "fail";

const transitions: Record<ContinuousSessionState, Partial<Record<SessionAction, ContinuousSessionState>>> = {
  asleep: { wake: "waking" },
  waking: { listen: "listening", end: "ending", fail: "error" },
  listening: { record: "recording", followUp: "waiting-for-follow-up", end: "ending", fail: "error" },
  recording: { transcribe: "transcribing", followUp: "waiting-for-follow-up", end: "ending", fail: "error" },
  transcribing: { think: "thinking", followUp: "waiting-for-follow-up", end: "ending", fail: "error" },
  thinking: { speak: "speaking", end: "ending", fail: "error" },
  speaking: { followUp: "waiting-for-follow-up", interrupt: "interrupted", end: "ending", fail: "error" },
  interrupted: { recover: "recovering", end: "ending", fail: "error" },
  recovering: { listen: "listening", end: "ending", fail: "error" },
  "waiting-for-follow-up": { listen: "listening", end: "ending", fail: "error" },
  ending: { sleep: "asleep", fail: "error" },
  error: { end: "ending", sleep: "asleep", wake: "waking" },
};

export class ConversationSessionManager {
  private value: ContinuousSessionSnapshot = emptySnapshot();

  transition(action: SessionAction): void {
    const state = transitions[this.value.state][action];
    if (!state) throw new Error(`Invalid voice conversation transition: ${this.value.state} -> ${action}`);
    this.value = { ...this.value, state };
  }

  start(): void {
    const now = new Date().toISOString();
    this.value = { ...emptySnapshot(), sessionId: crypto.randomUUID(), state: "waking", startedAt: now, lastUserActivityAt: now };
  }

  setTranscript(transcript: string): void {
    this.value = { ...this.value, transcript, lastUserActivityAt: new Date().toISOString() };
  }

  completeTurn(): void {
    this.value = { ...this.value, turnCount: this.value.turnCount + 1 };
  }

  setMuted(value: boolean): void { this.value = { ...this.value, microphoneMuted: value }; }
  setAutomaticListening(value: boolean): void { this.value = { ...this.value, automaticListening: value }; }
  setError(error: string): void { this.value = { ...this.value, error }; }
  setOutputSpeaking(value: boolean): void { this.value = { ...this.value, outputSpeaking: value }; }
  setVad(energy: number, confidence: number, silenceDurationMs: number): void {
    this.value = { ...this.value, vadEnergy: energy, vadConfidence: confidence, silenceDurationMs };
  }
  markInterrupted(): void {
    this.value = { ...this.value, interruptionCount: this.value.interruptionCount + 1, outputSpeaking: false };
  }
  setVadHealth(value: "healthy" | "error"): void { this.value = { ...this.value, vadHealth: value }; }
  extend(): void { this.value = { ...this.value, lastUserActivityAt: new Date().toISOString() }; }

  end(): void {
    this.value = { ...this.value, state: "asleep", endedAt: new Date().toISOString() };
  }

  snapshot(): ContinuousSessionSnapshot { return { ...this.value }; }
}

function emptySnapshot(): ContinuousSessionSnapshot {
  return {
    sessionId: null, state: "asleep", startedAt: null, lastUserActivityAt: null,
    endedAt: null, turnCount: 0, transcript: null, microphoneMuted: false,
    automaticListening: true, error: null, outputSpeaking: false, vadEnergy: 0,
    vadConfidence: 0, silenceDurationMs: 0, interruptionCount: 0, vadHealth: "unknown",
  };
}
