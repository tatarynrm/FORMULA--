-- Durable outbox for deleting stored objects after their file rows are removed.
-- The file-row deletion and queue insert happen in one database transaction.
CREATE TABLE file_storage_deletion_queue (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_key   text NOT NULL UNIQUE,
  attempts      integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  available_at  timestamptz NOT NULL DEFAULT now(),
  locked_until  timestamptz,
  last_error    text,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX file_storage_deletion_queue_due_idx
  ON file_storage_deletion_queue (available_at, created_at)
  WHERE locked_until IS NULL;

CREATE INDEX file_storage_deletion_queue_lease_idx
  ON file_storage_deletion_queue (locked_until)
  WHERE locked_until IS NOT NULL;
