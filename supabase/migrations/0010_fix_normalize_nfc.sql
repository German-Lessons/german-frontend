-- DeutschHub Phase 3 — Migration 0010: Fix Unicode NFC normalize() grammar call
-- Caught by real pgTAP execution on PostgreSQL 17: `pg_catalog.normalize(text, NFC)`
-- parses `NFC` as a column identifier; the SQL-standard keyword form must be unqualified.

CREATE OR REPLACE FUNCTION app_private.normalize_german_answer(
  p_text text,
  p_case_sensitive boolean DEFAULT true,
  p_accept_ascii_umlauts boolean DEFAULT true
)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_out text;
BEGIN
  IF p_text IS NULL THEN
    RETURN '';
  END IF;

  v_out := normalize(p_text, NFC);
  v_out := pg_catalog.regexp_replace(pg_catalog.btrim(v_out), '\s+', ' ', 'g');

  IF NOT p_case_sensitive THEN
    v_out := pg_catalog.lower(v_out);
  END IF;

  IF p_accept_ascii_umlauts THEN
    v_out := pg_catalog.replace(v_out, 'ä', 'ae');
    v_out := pg_catalog.replace(v_out, 'ö', 'oe');
    v_out := pg_catalog.replace(v_out, 'ü', 'ue');
    v_out := pg_catalog.replace(v_out, 'ß', 'ss');
    IF p_case_sensitive THEN
      v_out := pg_catalog.replace(v_out, 'Ä', 'Ae');
      v_out := pg_catalog.replace(v_out, 'Ö', 'Oe');
      v_out := pg_catalog.replace(v_out, 'Ü', 'Ue');
      v_out := pg_catalog.replace(v_out, 'ẞ', 'SS');
    END IF;
  END IF;

  RETURN v_out;
END;
$$;

REVOKE EXECUTE ON FUNCTION app_private.normalize_german_answer(text, boolean, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION app_private.normalize_german_answer(text, boolean, boolean) TO service_role;
