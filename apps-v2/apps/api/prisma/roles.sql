-- Runtime database role.
--
-- WHY THIS EXISTS: PostgreSQL lets superusers, and roles with BYPASSRLS,
-- ignore row-level security entirely. Connecting the API as `postgres` makes
-- every policy in rls.sql silently inert — the queries succeed, return other
-- tenants' rows, and nothing errors. Tenant isolation therefore depends on the
-- application connecting as an unprivileged role.
--
-- Split of duties:
--   migrations + DDL  -> the owner role (DIRECT_URL, e.g. postgres)
--   application       -> salis_app (DATABASE_URL), RLS enforced
--   system paths      -> salis_system (SYSTEM_DATABASE_URL), RLS bypassed
--
-- `salis_system` exists because a few operations legitimately have no tenant
-- yet and must cross tenants to work at all:
--   * login / refresh — finding a user by email before their org is known
--   * public signup   — garage and supplier applications, customer OTP signup
--   * platform console — the superadmin control plane in README §6a
--   * seeding
-- Every other query goes through salis_app. Keeping the bypass in a named,
-- DML-only role (rather than reusing a superuser) means the privileged surface
-- is small, greppable, and cannot also run DDL.
--
-- Run once per database, before the API starts:
--   psql -d salis -f prisma/roles.sql

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'salis_app') THEN
    CREATE ROLE salis_app LOGIN PASSWORD 'salis_app_dev' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  ELSE
    -- Make the guarantees explicit even if the role predates this script.
    ALTER ROLE salis_app NOSUPERUSER NOBYPASSRLS;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'salis_system') THEN
    CREATE ROLE salis_system LOGIN PASSWORD 'salis_system_dev' NOSUPERUSER NOCREATEDB NOCREATEROLE BYPASSRLS;
  ELSE
    ALTER ROLE salis_system NOSUPERUSER BYPASSRLS;
  END IF;
END $$;

GRANT USAGE ON SCHEMA public TO salis_app, salis_system;

-- DML only: the application never creates or drops objects.
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO salis_app, salis_system;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO salis_app, salis_system;

-- Tables added by future migrations inherit the same grants.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO salis_app, salis_system;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO salis_app, salis_system;
