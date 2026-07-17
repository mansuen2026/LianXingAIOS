# Knowledge Engine

TASK-039 provides a local-first SQLite knowledge layer. It has no React, DOM or
renderer dependency; callers use `KnowledgeEngine` and repository interfaces.

## Stored records

- Conversations and immutable ordered messages.
- Session summaries stored beside, never instead of, full transcripts.
- Documents and immutable document versions.
- Memories, tasks, decisions and risks as separate record classes.
- Attachment metadata containing a local URI. The engine never removes the file.
- Search chunks and source links.

Raw audio is not represented in the schema and is therefore off by default.

## Durability and recovery

`Database` runs numbered migrations when the shared SQLite connection opens.
Migration statements and their version marker are committed together. A user
message is written before the chat provider or later extraction runs, so a
provider or post-processing failure cannot erase the input. Loading a
conversation returns its complete message transcript and its summaries.

Private conversations remain in process memory. Calling `savePrivateSession`
explicitly changes the session to durable storage. Private sessions are excluded
from lexical search.

## Search and provenance

`KnowledgeEngine.search` performs bounded local lexical search over messages,
summaries, document versions, memories, tasks, decisions, risks and index chunks.
Results include project linkage and source links. `EmbeddingProvider` is a
provider-neutral interface for a future local or remote vector implementation;
no embedding service is required for lexical search.

Derived records must be saved through `saveDerivedRecord`, which rejects records
without a source link. Provenance includes source type/id/location, extraction
time, confidence, provider and approval state.

`deleteIndex` only deletes chunk rows. It never deletes documents or attachment
files.

## Retention and archive

Conversations and memories may have an explicit `retentionUntil`. Applying
retention deletes only expired durable records. Conversations can also be
archived without losing their transcript.

## Verification

Run:

```text
npm run test:knowledge
npm run build
```

The migration test checks schema version ordering, successful application,
idempotent restart and rollback when a statement fails.
