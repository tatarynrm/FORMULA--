-- Allow multiple named assessments per learning topic and access control per content item.
DROP INDEX IF EXISTS tests_subtopic_key;

ALTER TABLE subtopics
  ADD COLUMN description_is_free boolean NOT NULL DEFAULT false;

ALTER TABLE materials
  ADD COLUMN is_free boolean NOT NULL DEFAULT false;

ALTER TABLE tests
  ADD COLUMN is_free boolean NOT NULL DEFAULT false;

-- Preserve existing behavior for topics that were already fully free.
UPDATE subtopics SET description_is_free = is_free;
UPDATE materials m SET is_free = s.is_free
FROM subtopics s WHERE s.id = m.subtopic_id;
UPDATE tests t SET is_free = s.is_free
FROM subtopics s WHERE s.id = t.subtopic_id;
