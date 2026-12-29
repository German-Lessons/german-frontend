-- DeutschHub — FAKE LOCAL / DEV SEED DATA (`supabase/seed.sql`)
-- WARNING: Every record in this file is FAKE sample curriculum metadata for development only.
-- Contains NO real student emails, NO teacher emails, NO passwords, and NO secrets.
-- Approved VIT timetable slot labels: Slot A1 / Slot B2 / Slot C1.

-- Active fake term
INSERT INTO public.terms (id, name, starts_on, ends_on, is_active)
VALUES (
  '00000000-0000-4000-8000-000000000001',
  'Winter 2026-27 (FAKE DEV)',
  '2026-12-01',
  '2027-04-30',
  true
)
ON CONFLICT (name) DO NOTHING;

-- Fake dev classes using approved slot labels (no plaintext join codes stored)
INSERT INTO public.classes (id, term_id, class_number, slot, title, join_code_enabled)
VALUES
  (
    '00000000-0000-4000-8000-000000000101',
    '00000000-0000-4000-8000-000000000001',
    'VL202601001',
    'A1',
    'German A1 — Sample Morning Batch A1 (Mon 08:00, Wed 08:55) (FAKE DEV)',
    false
  ),
  (
    '00000000-0000-4000-8000-000000000102',
    '00000000-0000-4000-8000-000000000001',
    'VL202601002',
    'B2',
    'German A1 — Sample Afternoon Batch B2 (Tue 14:00, Thu 14:55) (FAKE DEV)',
    false
  ),
  (
    '00000000-0000-4000-8000-000000000103',
    '00000000-0000-4000-8000-000000000001',
    'VL202601003',
    'C1',
    'German A1 — Sample Morning Batch C1 (Wed 08:00, Fri 08:55) (FAKE DEV)',
    false
  ),
  (
    '00000000-0000-4000-8000-000000000104',
    '00000000-0000-4000-8000-000000000001',
    'VL202601004',
    'D1',
    'German A1 — Sample Morning Batch D1 (Mon 09:50, Thu 08:00) (FAKE DEV)',
    false
  )
ON CONFLICT (term_id, class_number) DO NOTHING;

-- Fake German A1 topics (CEFR A1 only)
INSERT INTO public.topics (id, slug, title, level, position)
VALUES
  ('00000000-0000-4000-8000-000000000201', 'begruessungen', 'Begrüßungen & Vorstellen', 'A1', 1),
  ('00000000-0000-4000-8000-000000000202', 'zahlen-und-zeit', 'Zahlen, Uhrzeit & Datum', 'A1', 2),
  ('00000000-0000-4000-8000-000000000203', 'artikel-und-nomen', 'Artikel (der/die/das) & Nomen', 'A1', 3),
  ('00000000-0000-4000-8000-000000000204', 'familie-und-alltag', 'Familie & Alltag', 'A1', 4),
  ('00000000-0000-4000-8000-000000000205', 'verben-im-praesens', 'Verben im Präsens', 'A1', 5),
  ('00000000-0000-4000-8000-000000000206', 'essen-und-trinken', 'Essen & Trinken', 'A1', 6)
ON CONFLICT (slug) DO NOTHING;
