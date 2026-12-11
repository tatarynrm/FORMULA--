-- Durable outbox for Bunny Stream videos. Keep this separate from 0029 so databases
-- that already applied the file-storage queue receive this table as a new migration.
CREATE TABLE bunny_video_deletion_queue (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bunny_video_id text NOT NULL UNIQUE,
  attempts       integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  available_at   timestamptz NOT NULL DEFAULT now(),
  locked_until   timestamptz,
  last_error     text,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX bunny_video_deletion_queue_due_idx
  ON bunny_video_deletion_queue (available_at, created_at)
  WHERE locked_until IS NULL;

CREATE INDEX bunny_video_deletion_queue_lease_idx
  ON bunny_video_deletion_queue (locked_until)
  WHERE locked_until IS NOT NULL;
