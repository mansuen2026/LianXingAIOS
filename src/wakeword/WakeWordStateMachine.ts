import type { WakeWordState } from "./WakeWordTypes";

type WakeWordAction =
  | "initialize"
  | "listen"
  | "detect"
  | "pause"
  | "resume"
  | "disable"
  | "fail";

const transitions: Record<WakeWordState, Partial<Record<WakeWordAction, WakeWordState>>> = {
  disabled: { initialize: "initializing", disable: "disabled" },
  initializing: { listen: "idle-listening", disable: "disabled", fail: "error" },
  "idle-listening": { detect: "detected", pause: "paused", disable: "disabled", fail: "error" },
  detected: { listen: "idle-listening", pause: "paused", disable: "disabled", fail: "error" },
  paused: { resume: "idle-listening", disable: "disabled", fail: "error" },
  error: { initialize: "initializing", disable: "disabled" },
};

export class WakeWordStateMachine {
  constructor(private state: WakeWordState = "disabled") {}

  transition(action: WakeWordAction): WakeWordState {
    const next = transitions[this.state][action];
    if (!next) throw new Error(`Invalid wake-word transition: ${this.state} -> ${action}`);
    this.state = next;
    return this.state;
  }

  getState(): WakeWordState {
    return this.state;
  }
}
