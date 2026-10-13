-- SALIS Fleet — Supabase schema (store.active = "supabase").
--
-- The whole ledger lives in one row with an integer version column used for
-- optimistic locking: a write only succeeds when its version matches, so two
-- devices committing at once can never silently overwrite each other. The
-- orchestrator retries on a version mismatch.
--
-- Run this once in the Supabase SQL editor for your project. Then set, on each
-- device, SUPABASE_URL and SUPABASE_SERVICE_KEY (service_role key, kept secret,
-- never committed), and flip orchestrator.config.json store.active to "supabase".

create table if not exists public.fleet_state (
  id          integer primary key default 1,
  version     integer not null default 0,
  ledger      jsonb   not null default '{"tasks":[],"usage":{},"humanQueue":[],"events":[]}'::jsonb,
  updated_at  timestamptz not null default now(),
  constraint fleet_state_singleton check (id = 1)
);

-- Keep updated_at fresh on every write (handy for a live dashboard subscription).
create or replace function public.fleet_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists fleet_state_touch on public.fleet_state;
create trigger fleet_state_touch
  before update on public.fleet_state
  for each row execute function public.fleet_touch_updated_at();

-- Row-level security: the service_role key (used only by the orchestrator on
-- your own laptops) bypasses RLS, so enabling RLS with no public policy means
-- the anon key cannot read or write the ledger. That is what you want: only your
-- machines, holding the service key, touch the fleet state.
alter table public.fleet_state enable row level security;

-- Optional: a read-only dashboard that uses the anon key can be allowed to SELECT
-- (never write). Uncomment to enable a public read-only live dashboard.
-- create policy fleet_state_read_anon on public.fleet_state
--   for select to anon using (true);

-- Seed the singleton row (no-op if it already exists).
insert into public.fleet_state (id, version)
values (1, 0)
on conflict (id) do nothing;
