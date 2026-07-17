import type { SettingsSnapshot } from "./SettingsTypes";

export function VoiceSettings({
  value,
  onChange,
}: {
  value: SettingsSnapshot["voice"];
  onChange(value: "mock-stt" | "whisper-cpp"): void;
}) {
  const health = value.whisperHealth;
  return (
    <article className="settings-card">
      <h3>Speech Recognition</h3>
      <label>
        Active provider
        <select
          value={value.active}
          onChange={(event) => onChange(event.target.value === "whisper-cpp" ? "whisper-cpp" : "mock-stt")}
        >
          <option value="mock-stt">Mock STT</option>
          <option value="whisper-cpp">Whisper.cpp</option>
        </select>
      </label>
      <span>Active provider health: {value.health?.healthy ? "PASS" : value.health ? "ERROR" : "UNKNOWN"}</span>
      <span>Whisper health: {health?.healthy ? "PASS" : "ERROR"}</span>
      <span>Configuration: {health?.code ?? "Ready"}</span>
      <span>Language: {health?.language ?? "Unavailable"}</span>
      <span>Threads: {health?.threads ?? "Unavailable"}</span>
      <span>Timeout: {health?.timeoutMs ? `${health.timeoutMs} ms` : "Unavailable"}</span>
      <div className="diagnostic-list">
        {(health?.checks ?? []).map((check) => (
          <span key={check.id}>
            <strong>{check.label}: {check.status}</strong>
            {check.message}
          </span>
        ))}
      </div>
    </article>
  );
}
