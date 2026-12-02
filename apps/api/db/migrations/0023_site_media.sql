-- Files managed by the public-site CMS live in the server's uploads directory.
ALTER TABLE files DROP CONSTRAINT files_purpose_check;
ALTER TABLE files ADD CONSTRAINT files_purpose_check
  CHECK (purpose IN ('avatar', 'image', 'video', 'document', 'chat', 'site-image', 'site-video'));
