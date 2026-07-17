# File Access Manager

Modes: Workspace only, Authorized folders, Advanced broad search with exclusions.

Permissions: Denied, Filename only, Read, Create, Modify, Delete. Canonical path, deny-first evaluation.

Default exclusions include system folders, credentials, browser cookies, `.env`, API/SSH keys, wallets, temp/recycle, `.git`, `node_modules`, `target`, `dist` and caches.

Watcher normalizes create/modify/rename/delete events and performs debounced incremental indexing.

Writes require target, operation, reason, preview/diff, side effects and rollback information. Delete requires confirmation by default.
