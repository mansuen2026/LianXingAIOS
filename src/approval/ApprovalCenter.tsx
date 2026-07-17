import { ApprovalCard } from "./ApprovalCard";
import type { ApprovalRecord, ApprovalStatus } from "./ApprovalTypes";
import { useApprovals } from "./useApprovals";

const RECENT_GROUPS: readonly { label: string; statuses: readonly ApprovalStatus[] }[] = [
  { label: "Recently approved", statuses: ["approved"] },
  { label: "Rejected", statuses: ["rejected", "cancelled", "superseded"] },
  { label: "Consumed", statuses: ["consumed"] },
  { label: "Expired", statuses: ["expired"] },
];

export function ApprovalCenter() {
  const approvals = useApprovals();
  const card = (record: ApprovalRecord) => (
    <ApprovalCard
      key={record.id}
      approval={record}
      payload={approvals.getPayload(record.id)}
      disabled={approvals.loading}
      onApprove={(id) => void approvals.approve(id)}
      onReject={(id) => void approvals.reject(id)}
      onCancel={(id) => void approvals.cancel(id)}
      onEdit={(id) => void approvals.edit(id)}
    />
  );

  return (
    <section className="approval-center" aria-label="Approvals">
      <div className="approval-center-heading">
        <div><span className="eyebrow">Sensitive actions</span><h3>Approvals</h3></div>
        <button type="button" onClick={() => void approvals.clearCompleted()} disabled={approvals.loading || approvals.recent.length === 0}>Clear</button>
      </div>
      {approvals.error && <p className="chat-error" role="alert">{approvals.error.safeMessage}</p>}
      <div className="approval-group">
        <strong>Pending</strong>
        {approvals.pending.length === 0 && <span>No pending approvals.</span>}
        {approvals.pending.map(card)}
      </div>
      {RECENT_GROUPS.map(({ label, statuses }) => {
        const records = approvals.records.filter(({ status }) => statuses.includes(status)).slice(0, 8);
        return (
          <div className="approval-group" key={label}>
            <strong>{label}</strong>
            {records.length === 0 && <span>None.</span>}
            {records.map(card)}
          </div>
        );
      })}
    </section>
  );
}
