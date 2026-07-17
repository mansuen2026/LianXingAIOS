import { useEffect, useState } from "react";
import type { SettingsSnapshot } from "./SettingsTypes";

export function ProjectSettings({
  value,
  onApprove,
  onClear,
}: {
  value: SettingsSnapshot["project"];
  onApprove(path: string): void;
  onClear(): void;
}) {
  const [path, setPath] = useState(value.root ?? "");
  useEffect(() => setPath(value.root ?? ""), [value.root]);
  return (
    <article className="settings-card">
      <h3>Project Settings</h3>
      <label>
        Approved project root
        <input value={path} onChange={(event) => setPath(event.target.value)} placeholder="C:\Project" />
      </label>
      <span>Current root: {value.rootDisplay ?? "Not approved"}</span>
      <span>Repository: {value.repository}</span>
      <span>Branch: {value.branch ?? "Unavailable"}</span>
      <span>Last scan: {value.lastScan ?? "Never"}</span>
      <span>Scan status: {value.scanStatus}</span>
      <div>
        <button type="button" onClick={() => onApprove(path)} disabled={!path.trim()}>Approve Root</button>
        <button type="button" onClick={onClear}>Clear Root</button>
      </div>
    </article>
  );
}
