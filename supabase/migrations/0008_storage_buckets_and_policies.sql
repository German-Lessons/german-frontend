-- DeutschHub Phase 3 — Migration 0008: Private Storage Buckets & Policies
-- All buckets are private (public = false). Signed URLs only.
-- Videos are NEVER uploaded to Storage (unlisted YouTube links only).
-- Per-type limits (5 MB images, 10 MB PDF/DOCX, 20 MB audio) and magic-byte verification
-- are enforced by create_submission + finalize_upload Edge Function (Phase 7).

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'lesson-materials',
    'lesson-materials',
    false,
    20971520,
    ARRAY[
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'audio/mpeg',
      'audio/mp4',
      'audio/x-m4a'
    ]
  ),
  (
    'assignment-attachments',
    'assignment-attachments',
    false,
    20971520,
    ARRAY[
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'audio/mpeg',
      'audio/mp4',
      'audio/x-m4a'
    ]
  ),
  (
    'submissions',
    'submissions',
    false,
    20971520,
    ARRAY[
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'audio/mpeg',
      'audio/mp4',
      'audio/x-m4a'
    ]
  )
ON CONFLICT (id) DO UPDATE
SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Consolidated policies on storage.objects (one per command TO authenticated).
-- anon has zero access.
DROP POLICY IF EXISTS dh_storage_select ON storage.objects;
DROP POLICY IF EXISTS dh_storage_insert ON storage.objects;
DROP POLICY IF EXISTS dh_storage_update ON storage.objects;
DROP POLICY IF EXISTS dh_storage_delete ON storage.objects;

CREATE POLICY dh_storage_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id IN ('lesson-materials', 'assignment-attachments', 'submissions')
    AND (SELECT app_private.can_access_storage_object(bucket_id, name, 'select'))
  );

CREATE POLICY dh_storage_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id IN ('lesson-materials', 'assignment-attachments', 'submissions')
    AND (SELECT app_private.can_access_storage_object(bucket_id, name, 'insert'))
  );

CREATE POLICY dh_storage_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id IN ('lesson-materials', 'assignment-attachments', 'submissions')
    AND (SELECT app_private.can_access_storage_object(bucket_id, name, 'update'))
  )
  WITH CHECK (
    bucket_id IN ('lesson-materials', 'assignment-attachments', 'submissions')
    AND (SELECT app_private.can_access_storage_object(bucket_id, name, 'update'))
  );

CREATE POLICY dh_storage_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id IN ('lesson-materials', 'assignment-attachments', 'submissions')
    AND (SELECT app_private.can_access_storage_object(bucket_id, name, 'delete'))
  );
