-- ============================================================================
-- Closing the Supabase data-API hole.
--
-- Prisma creates its tables with row-level security OFF. That is harmless while
-- the only thing connecting is this application, which authenticates as the
-- table owner. It stops being harmless the moment Supabase's data API is
-- enabled, because PostgREST then serves every one of these tables to anyone
-- holding the public anon key — which is, by design, shipped to browsers.
--
-- These tables hold customer names, email addresses, phone numbers, order
-- totals and hashed session tokens. A sibling project on this account leaked
-- password hashes and live session tokens exactly this way.
--
-- So: RLS on, with no policies at all. "No policies" means "deny everything"
-- for ordinary roles. The application is unaffected because the owner bypasses
-- RLS — note this is ENABLE, not FORCE, which is the distinction that keeps the
-- app working.
--
-- Belt and braces, the anon and authenticated roles also lose their grants, so
-- even a future policy added by mistake has nothing to act on.
--
-- Idempotent. Re-run it after any migration that adds a table.
-- ============================================================================

DO $$
DECLARE
  target record;
BEGIN
  FOR target IN
    SELECT tablename
      FROM pg_tables
     WHERE schemaname = 'public'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', target.tablename);
  END LOOP;
END
$$;

-- The anon and authenticated roles exist only in Supabase. Elsewhere this is a
-- no-op rather than an error.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
    REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated;
    REVOKE USAGE ON SCHEMA public FROM anon, authenticated;

    -- And for tables a later migration creates.
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
  END IF;
END
$$;
