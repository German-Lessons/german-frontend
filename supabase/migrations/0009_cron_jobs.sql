-- DeutschHub Phase 3 — Migration 0009: Scheduled Jobs (pg_cron)
-- Schedules:
--   1. Auto-submit expired graded/practice attempts every 1 minute.
--   2. Queue 24h / 1h assignment and exam deadline reminders every 15 minutes (dedup_key idempotent).

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule(jobid)
    FROM cron.job
    WHERE jobname IN ('deutschhub_auto_submit_expired_attempts', 'deutschhub_deadline_reminders');

    PERFORM cron.schedule(
      'deutschhub_auto_submit_expired_attempts',
      '* * * * *',
      $job$SELECT app_private.auto_submit_expired_attempts();$job$
    );

    PERFORM cron.schedule(
      'deutschhub_deadline_reminders',
      '*/15 * * * *',
      $job$SELECT app_private.send_deadline_reminders();$job$
    );
  END IF;
END;
$$;
