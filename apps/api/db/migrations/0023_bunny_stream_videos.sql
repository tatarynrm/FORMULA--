-- 0023_bunny_stream_videos.sql
-- Відеолекції переходять у Bunny Stream: саме відео лежить там (кілька якостей, показ за
-- підписаним посиланням), а ця таблиця тільки пам'ятає, яке відео Bunny до якого матеріалу
-- належить і в якому воно стані. Відео, завантажені раніше файлами, працюють як і працювали:
-- у матеріалу або file_id (документи й старі відео), або video_id (Bunny Stream).

CREATE TABLE videos (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- id (guid) відео в нашій бібліотеці Bunny.
  bunny_video_id   text NOT NULL UNIQUE,
  -- uploading -> processing -> ready, або failed. Читаємо з Bunny, див. modules/videos.
  status           text NOT NULL DEFAULT 'uploading',
  -- Прогрес обробки в Bunny, 0-100.
  progress         integer,
  duration_seconds integer,
  size_bytes       bigint,
  -- Коли востаннє читали стан з Bunny (щоб зайнята сторінка не питала його щосекунди).
  synced_at        timestamptz,
  created_by       uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT videos_status_check CHECK (status IN ('uploading', 'processing', 'ready', 'failed')),
  CONSTRAINT videos_progress_check CHECK (progress IS NULL OR progress BETWEEN 0 AND 100)
);

CREATE TRIGGER videos_set_updated_at
  BEFORE UPDATE ON videos
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE materials
  ALTER COLUMN file_id DROP NOT NULL,
  ADD COLUMN video_id uuid UNIQUE REFERENCES videos (id);

-- Матеріал це або збережений файл, або відео Bunny (і лише відео-матеріал), але не обидва разом.
ALTER TABLE materials
  ADD CONSTRAINT materials_source_check CHECK (
    (file_id IS NOT NULL AND video_id IS NULL)
    OR (kind = 'video' AND file_id IS NULL AND video_id IS NOT NULL)
  );
