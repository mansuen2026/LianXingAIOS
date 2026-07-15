import type { CSSProperties } from "react";
import type { AvatarAssets } from "./AvatarAssets";
import type { AvatarEmotion } from "./AvatarEmotion";
import type { AvatarState } from "./AvatarState";
import "./avatar.css";

interface AvatarRendererProps {
  assets: AvatarAssets;
  state: AvatarState;
  emotion: AvatarEmotion;
  isBlinking: boolean;
  animationEnabled: boolean;
  label?: string;
}

export function AvatarRenderer({
  assets,
  state,
  emotion,
  isBlinking,
  animationEnabled,
  label = "LianXing digital human",
}: AvatarRendererProps) {
  const style = { "--avatar-animation-state": animationEnabled ? "running" : "paused" } as CSSProperties;
  const eyes = isBlinking ? assets.eyesClosed : assets.eyesOpen;
  const mouth = state === "speaking" ? assets.mouthOpen : assets.mouthClosed;

  return (
    <figure
      className={`avatar avatar-${state} emotion-${emotion}`}
      data-state={state}
      style={style}
      aria-label={`${label}: ${state}`}
    >
      <div className="avatar-stage" aria-hidden="true">
        <img className="avatar-layer avatar-body" src={assets.body} alt="" />
        {assets.face && <img className="avatar-layer avatar-face" src={assets.face} alt="" />}
        {assets.hair && <img className="avatar-layer avatar-hair" src={assets.hair} alt="" />}
        {eyes
          ? <img className="avatar-layer avatar-eyes" src={eyes} alt="" />
          : <span className={`avatar-eyes-placeholder${isBlinking ? " blinking" : ""}`} />}
        {mouth
          ? <img className="avatar-layer avatar-mouth" src={mouth} alt="" />
          : <span className="avatar-mouth-placeholder" />}
        <span className="avatar-listening-indicator" />
        <span className="avatar-thinking-indicator" />
      </div>
      <figcaption>{state}</figcaption>
    </figure>
  );
}
