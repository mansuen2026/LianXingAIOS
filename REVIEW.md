# Review Framework — LianXing AI OS v2

Every TASK review must cover scope, implemented/deferred work, build/tests, manual desktop validation, migrations, permissions, cancellation, security, data recovery, UX and release decision.

Required checks include `npm run build`, `cargo check`, unit/integration tests, path traversal, unauthorized access, secret exposure, destructive operations, document prompt injection, package safety, audit completeness, backup/restore, index rebuild and transcript recovery.

Release result: PASS, PASS WITH FOLLOW-UPS, BLOCKED or FAIL. Compilation alone never completes a TASK.
