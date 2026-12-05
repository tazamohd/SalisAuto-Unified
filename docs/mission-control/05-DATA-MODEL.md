# 05 - Data Model

Status: Phase 0 design. Target: PostgreSQL 16, database `mission_control`, migrations in `mission-control/server/drizzle/`. Drizzle schema mirrors this DDL; partition and trigger DDL stays raw SQL.

## 1. Entity hierarchy

```
project 1--* repo
project 1--* task 1--* run *--1 session *--1 agent *--1 adapter
                 task *--* task (task_dependencies)
session 1--* event          (append-only, partitioned)
session 1--* checkpoint 1--1 repo_snapshot
checkpoint *--* artifact    (artifact_refs)
lease: one active per (repo, branch) and per worktree
handover: from_session -> to_session, uses checkpoint + package artifact
approval: subject (run/diff/merge/deploy/recovery) + risk + decider
```

- **task**: a unit of work with acceptance criteria. Survives any number of sessions and providers.
- **session**: one provider conversation/process instance (one Claude Code `session_id`, one wrapped CLI process).
- **run**: one attempt by one session at one task. A handover ends run N and starts run N+1 (`continues_run_id`) in a new session.

## 2. DDL

```sql
-- ============ conventions ============
-- ids: ULID stored as text with CHECK; created by emitter, never reused.
-- every row has project_id for RLS (except global tables: collectors map to many projects).
CREATE DOMAIN ulid AS text CHECK (VALUE ~ '^[0-9A-HJKMNP-TV-Z]{26}$');
CREATE DOMAIN git_sha AS text CHECK (VALUE ~ '^[a-f0-9]{40}([a-f0-9]{24})?$');
CREATE DOMAIN sha256 AS text CHECK (VALUE ~ '^[a-f0-9]{64}$');
CREATE TYPE risk_level AS ENUM ('low','medium','high','critical');
CREATE TYPE principal_kind AS ENUM ('human','agent','system','collector');

-- ============ principals / RBAC ============
CREATE TABLE principals (
  id            ulid PRIMARY KEY,
  kind          principal_kind NOT NULL,
  display_name  text NOT NULL,
  role          text NOT NULL CHECK (role IN ('owner','operator','viewer','collector','agent','reviewer-agent','system')),
  disabled_at   timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, kind),                                   -- target of composite FKs (approvals)
  CHECK ((kind = 'human')     = (role IN ('owner','operator','viewer'))),
  CHECK ((kind = 'agent')     = (role IN ('agent','reviewer-agent'))),
  CHECK ((kind = 'collector') = (role = 'collector')),
  CHECK ((kind = 'system')    = (role = 'system'))
);
CREATE TABLE webauthn_credentials (
  id            text PRIMARY KEY,
  principal_id  ulid NOT NULL REFERENCES principals(id),
  public_key    bytea NOT NULL,
  counter       bigint NOT NULL DEFAULT 0,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- ============ registry ============
CREATE TABLE projects (
  id            ulid PRIMARY KEY,
  slug          text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  name          text NOT NULL,
  policy        jsonb NOT NULL DEFAULT '{}'::jsonb,   -- risk globs, store_content, retention overrides
  policy_version int NOT NULL DEFAULT 1,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE repos (
  id            ulid PRIMARY KEY,
  project_id    ulid NOT NULL REFERENCES projects(id),
  remote_url    text NOT NULL,                        -- no userinfo at all (CHECK below)
  default_branch text NOT NULL DEFAULT 'main',
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, remote_url),
  -- URL form: reject any user[:pass]@; scp form allowed only as git@host:path
  CHECK (remote_url !~ '^[a-z+]+://[^/]*@' AND (remote_url !~ '^[^/:]+@' OR remote_url ~ '^git@[^:/]+:'))
);

CREATE TABLE adapters (
  id            text PRIMARY KEY,                     -- 'claude-code', 'generic-cli', 'codex-cli', 'otlp', 'github', 'conductor'
  version       text NOT NULL,
  capabilities  jsonb NOT NULL,                       -- AdapterCapabilities (03 s5.4), as probed
  probed_at     timestamptz,
  probe_evidence_ref sha256
);

CREATE TABLE agents (
  id            ulid PRIMARY KEY,
  principal_id  ulid NOT NULL REFERENCES principals(id),
  adapter_id    text NOT NULL REFERENCES adapters(id),
  provider      text NOT NULL,                        -- anthropic | openai | zhipu | moonshot | ...
  model         text,
  model_backend text,                                 -- host only
  cli_version   text,
  native_ref    text,                                 -- e.g. OTLP gen_ai.agent.id
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE NULLS NOT DISTINCT (adapter_id, provider, model, model_backend, cli_version)
);

CREATE TABLE collectors (
  id            ulid PRIMARY KEY,
  principal_id  ulid NOT NULL REFERENCES principals(id),
  label         text NOT NULL,                        -- 'pc-a', 'cloud:github'
  kind          text NOT NULL CHECK (kind IN ('local','cloud')),
  token_prefix  text NOT NULL,                        -- first 8 chars, display only
  token_hash    sha256 NOT NULL UNIQUE,               -- SHA-256 of full token
  prev_token_hash sha256,                             -- valid until prev_token_expires_at (rotation overlap)
  prev_token_expires_at timestamptz,
  project_ids   ulid[] NOT NULL,
  last_seq      bigint NOT NULL DEFAULT -1,
  last_seen_at  timestamptz,
  health        jsonb NOT NULL DEFAULT '{}'::jsonb,   -- seq gaps, clock skew, redaction misses
  revoked_at    timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE tasks (
  id            ulid PRIMARY KEY,
  project_id    ulid NOT NULL REFERENCES projects(id),
  key           text NOT NULL,                        -- 'SALIS-T-0142'
  external_key  text,                                 -- conductor 'T26'
  title         text NOT NULL,
  goal          text,
  acceptance    text,                                 -- acceptance criteria, verbatim
  status        text NOT NULL DEFAULT 'todo'
                CHECK (status IN ('untriaged','todo','in_progress','blocked','in_review','done','dropped')),
  is_inbox      boolean NOT NULL DEFAULT false,         -- exactly one per project (index below)
  external_status text,
  repo_id       ulid REFERENCES repos(id),
  branch        text,
  writable_globs text[] NOT NULL DEFAULT '{}',
  forbidden_globs text[] NOT NULL DEFAULT '{}',
  preferred_provider text,
  plan          jsonb,                                -- latest todo list snapshot [{title,status}]
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, key),
  UNIQUE (project_id, external_key)
);

CREATE UNIQUE INDEX tasks_one_inbox ON tasks (project_id) WHERE is_inbox;

CREATE TABLE task_dependencies (
  task_id       ulid NOT NULL REFERENCES tasks(id),
  depends_on    ulid NOT NULL REFERENCES tasks(id),
  kind          text NOT NULL DEFAULT 'blocks' CHECK (kind IN ('blocks','relates')),
  PRIMARY KEY (task_id, depends_on),
  CHECK (task_id <> depends_on)
);

CREATE TABLE sessions (
  id            ulid PRIMARY KEY,
  project_id    ulid NOT NULL REFERENCES projects(id),
  agent_id      ulid NOT NULL REFERENCES agents(id),
  collector_id  ulid NOT NULL REFERENCES collectors(id),
  task_id       ulid REFERENCES tasks(id),
  parent_session_id ulid REFERENCES sessions(id),     -- subagent / fork
  native_session_id text,
  native_resume_handle text,                          -- what a native resume needs (no secrets)
  repo_id       ulid REFERENCES repos(id),
  branch        text,
  worktree_path text,
  state         text NOT NULL CHECK (state IN ('active','interrupted','ended','abandoned')),
  interrupt_reason text,
  started_at    timestamptz NOT NULL,
  ended_at      timestamptz,
  last_heartbeat_at timestamptz,
  last_event_seq bigint,
  latest_checkpoint_id ulid,                           -- FK added after checkpoints
  event_count   bigint NOT NULL DEFAULT 0,
  error_count   int NOT NULL DEFAULT 0,
  UNIQUE (agent_id, native_session_id)
);
CREATE INDEX sessions_live ON sessions (project_id, state) WHERE state IN ('active','interrupted');
CREATE INDEX sessions_task ON sessions (task_id, started_at DESC);

CREATE TABLE runs (
  id            ulid PRIMARY KEY,
  project_id    ulid NOT NULL REFERENCES projects(id),
  task_id       ulid NOT NULL REFERENCES tasks(id),     -- unbound hook sessions use the project's INBOX task (below)
  session_id    ulid NOT NULL REFERENCES sessions(id),
  attempt       int NOT NULL,                           -- server-assigned: max+1 under SELECT ... FOR UPDATE on the task row
  continues_run_id ulid REFERENCES runs(id),          -- handover/resume chain
  retry_of_run_id  ulid REFERENCES runs(id),
  forked_from_checkpoint_id ulid,
  state         text NOT NULL CHECK (state IN ('running','completed','failed','cancelled','handed_over')),
  outcome_summary text,
  started_at    timestamptz NOT NULL,
  ended_at      timestamptz,
  UNIQUE (task_id, attempt)
);
-- Run creation rule: every session.started opens one run. Task = `.mc/task.json` binding if present,
-- else the project's system task key '<PROJECT>-INBOX' (status 'untriaged', created with the project).
-- Re-filing a run to a real task is an audited UPDATE of runs.task_id (attempt re-assigned on the new task).
-- The collector mints run_id offline; the server assigns attempt on projection.

-- ============ events (append-only, partitioned by received_at month) ============
CREATE TABLE events (
  id            ulid NOT NULL,
  received_at   timestamptz NOT NULL DEFAULT now(),
  occurred_at   timestamptz NOT NULL,
  project_id    ulid NOT NULL,
  type          text NOT NULL,
  schema_version text NOT NULL DEFAULT 'mc.event/1',
  collector_id  ulid NOT NULL,
  adapter       text NOT NULL,
  source_seq    bigint NOT NULL,
  task_id       ulid,
  session_id    ulid,
  run_id        ulid,
  step_id       ulid,
  causation_id  ulid,
  actor_kind    text NOT NULL,
  actor_id      text NOT NULL,
  redaction_state text NOT NULL CHECK (redaction_state IN ('clean','redacted','quarantined')),
  envelope      jsonb NOT NULL,                       -- full validated envelope incl. payload (<= 64 KB)
  PRIMARY KEY (id, received_at)
) PARTITION BY RANGE (received_at);
-- partitions: events_2026_12 ... created 3 months ahead by worker job 'partitions.ensure'
CREATE INDEX events_session_seq ON events (session_id, source_seq);
CREATE INDEX events_project_time ON events (project_id, received_at DESC);
CREATE INDEX events_task_time ON events (task_id, received_at DESC) WHERE task_id IS NOT NULL;
CREATE INDEX events_type_time ON events (type, received_at DESC);

-- global idempotency (partitioned tables cannot carry a unique key without the partition column)
CREATE TABLE event_dedup (
  collector_id    ulid NOT NULL,
  idempotency_key text NOT NULL,
  event_id        ulid NOT NULL,
  received_at     timestamptz NOT NULL,
  PRIMARY KEY (collector_id, idempotency_key)
);
-- ingest: INSERT INTO event_dedup ... ON CONFLICT DO NOTHING RETURNING; only on success insert into events.
-- pruned after 90 days (collectors never resend older than their spool retention of 30 days).

-- projection status lives outside the append-only table; rows exist only for events whose projection
-- did not complete in the ingest transaction (savepoint rolled back). The event itself is always stored.
CREATE TABLE event_projections (
  event_id      ulid NOT NULL,
  received_at   timestamptz NOT NULL,
  project_id    ulid NOT NULL REFERENCES projects(id),
  state         text NOT NULL CHECK (state IN ('pending','done','dead')),
  attempts      int NOT NULL DEFAULT 0,
  last_error    text,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id, received_at)
);
CREATE INDEX event_projections_due ON event_projections (next_attempt_at) WHERE state = 'pending';

CREATE TABLE event_redactions (                       -- tombstones for post-hoc purges
  event_id      ulid NOT NULL,
  received_at   timestamptz NOT NULL,
  purged_by     ulid NOT NULL REFERENCES principals(id),
  reason        text NOT NULL,
  original_digest sha256 NOT NULL,
  purged_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id, received_at)
);

CREATE FUNCTION forbid_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- only the purge function (SECURITY DEFINER, owned by NOLOGIN role mc_purger) may rewrite a payload;
  -- gated by role identity, not by a session setting any caller could SET.
  IF TG_OP = 'UPDATE' AND TG_TABLE_NAME = 'events' AND current_user = 'mc_purger' THEN RETURN NEW; END IF;
  RAISE EXCEPTION '% on % is not allowed (append-only)', TG_OP, TG_TABLE_NAME;
END $$;
CREATE TRIGGER events_append_only BEFORE UPDATE OR DELETE ON events
  FOR EACH ROW EXECUTE FUNCTION forbid_mutation();
-- retention drops whole partitions (DETACH + DROP) as mc_worker, which a row trigger does not block.
-- Note: row triggers and RLS on the parent do NOT apply when a partition is queried directly by name.
-- partitions.ensure therefore creates each partition with: REVOKE ALL ... FROM mc_app, mc_readonly;
-- ENABLE ROW LEVEL SECURITY + the same policy; and the append-only trigger (cloned automatically for
-- row triggers on PG 13+, verified by a migration test).

-- ============ artifacts ============
-- project-scoped: dedup only within a project, so one project cannot probe another's blobs (03 s5.7)
CREATE TABLE artifacts (
  project_id    ulid NOT NULL REFERENCES projects(id),
  sha256        sha256 NOT NULL,
  kind          text NOT NULL,   -- git_bundle | patch | transcript | stdout | stderr | test_report | recovery_manifest | recovery_package | export_bundle | diff | conductor_evidence
  media_type    text NOT NULL,
  bytes         bigint NOT NULL CHECK (bytes >= 0),
  storage       text NOT NULL DEFAULT 'fs' CHECK (storage IN ('fs','s3')),
  redaction_state text NOT NULL CHECK (redaction_state IN ('clean','redacted','quarantined','binary_unscanned')),
  uploaded_by   ulid NOT NULL REFERENCES collectors(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  retain_until  timestamptz,                           -- null = follow kind default
  PRIMARY KEY (project_id, sha256)
);
CREATE TABLE artifact_refs (
  project_id    ulid NOT NULL,
  sha256        sha256 NOT NULL,
  owner_kind    text NOT NULL CHECK (owner_kind IN ('event','checkpoint','repo_snapshot','handover','approval','export','recovery_action')),
  owner_id      ulid NOT NULL,
  PRIMARY KEY (project_id, sha256, owner_kind, owner_id),
  FOREIGN KEY (project_id, sha256) REFERENCES artifacts (project_id, sha256)
);
-- Elsewhere in this DDL, "xxx_sha256 sha256 REFERENCES artifacts(sha256)" is shorthand for
-- FOREIGN KEY (project_id, xxx_sha256) REFERENCES artifacts (project_id, sha256).
CREATE INDEX artifact_refs_owner ON artifact_refs (owner_kind, owner_id);

-- ============ repo state and checkpoints ============
CREATE TABLE repo_snapshots (
  id            ulid PRIMARY KEY,
  project_id    ulid NOT NULL REFERENCES projects(id),
  repo_id       ulid NOT NULL REFERENCES repos(id),
  session_id    ulid REFERENCES sessions(id),
  branch        text,
  base_sha      git_sha,          -- merge-base with upstream / task start commit
  head_sha      git_sha NOT NULL,
  tree_sha      git_sha,          -- tree of working copy incl. uncommitted + untracked (temp index)
  snapshot_commit_sha git_sha,    -- dangling commit wrapping tree_sha (parent = head_sha)
  dirty         boolean,
  ahead         int, behind int,
  untracked_count int,
  bundle_sha256 sha256 REFERENCES artifacts(sha256),  -- git bundle base_sha..snapshot_commit
  patch_sha256  sha256 REFERENCES artifacts(sha256),  -- human-readable diff head..tree
  source        text NOT NULL CHECK (source IN ('collector','github','conductor')),
  quarantined   boolean NOT NULL DEFAULT false,        -- content scan hit: metadata only, no bundle/patch (03 s5.10)
  withheld_paths jsonb NOT NULL DEFAULT '[]'::jsonb,   -- [{path, sha256}] denylisted files excluded from the tree
  taken_at      timestamptz NOT NULL
);
-- repo_id resolution: collectors map cwd -> repo via projects.json; GitHub by remote URL;
-- the conductor importer is configured with one (project, repo) binding (04 s8).
CREATE INDEX repo_snapshots_repo_time ON repo_snapshots (repo_id, taken_at DESC);

CREATE TABLE checkpoints (
  id            ulid PRIMARY KEY,
  project_id    ulid NOT NULL REFERENCES projects(id),
  task_id       ulid REFERENCES tasks(id),
  session_id    ulid NOT NULL REFERENCES sessions(id),
  run_id        ulid REFERENCES runs(id),
  reason        text NOT NULL CHECK (reason IN ('periodic','pre_compact','stop','manual','pre_handover','pre_rollback','interrupted')),
  repo_snapshot_id ulid NOT NULL REFERENCES repo_snapshots(id),
  last_event_seq bigint NOT NULL,                      -- events up to here are covered
  manifest_sha256 sha256 NOT NULL REFERENCES artifacts(sha256),
  package_schema text NOT NULL DEFAULT 'mc.recovery/1',
  verified_at   timestamptz,                           -- all referenced artifacts present + hashes ok
  verification_errors jsonb,
  created_at    timestamptz NOT NULL
);
CREATE INDEX checkpoints_session ON checkpoints (session_id, created_at DESC);
CREATE INDEX checkpoints_task_verified ON checkpoints (task_id, created_at DESC) WHERE verified_at IS NOT NULL;
ALTER TABLE sessions ADD CONSTRAINT sessions_latest_ckpt FOREIGN KEY (latest_checkpoint_id) REFERENCES checkpoints(id);

-- ============ leases ============
CREATE TABLE leases (
  id            ulid PRIMARY KEY,
  project_id    ulid NOT NULL REFERENCES projects(id),
  repo_id       ulid NOT NULL REFERENCES repos(id),
  branch        text NOT NULL,
  collector_id  ulid NOT NULL REFERENCES collectors(id), -- stable identity of the machine holding the worktree
  worktree_path text NOT NULL,                         -- normalized (lower-cased drive, forward slashes)
  holder_session_id ulid NOT NULL REFERENCES sessions(id),
  fence         bigint NOT NULL,                       -- strictly increasing per (repo_id, branch)
  state         text NOT NULL CHECK (state IN ('active','suspended','released','expired','transferred')),
  acquired_at   timestamptz NOT NULL DEFAULT now(),
  renewed_at    timestamptz NOT NULL DEFAULT now(),
  expires_at    timestamptz NOT NULL,
  ended_at      timestamptz,
  transferred_to ulid REFERENCES leases(id),
  end_reason    text
);
-- one writer per branch and per worktree: holds while active OR suspended
CREATE UNIQUE INDEX leases_one_per_branch ON leases (repo_id, branch) WHERE state IN ('active','suspended');
CREATE UNIQUE INDEX leases_one_per_worktree ON leases (collector_id, worktree_path) WHERE state IN ('active','suspended');
CREATE TABLE lease_fences (                            -- fence counter survives lease rows
  project_id ulid NOT NULL REFERENCES projects(id),
  repo_id ulid NOT NULL REFERENCES repos(id), branch text NOT NULL, last_fence bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (repo_id, branch)
);
-- acquire/transfer, one transaction:
--   INSERT INTO lease_fences ... ON CONFLICT DO NOTHING;
--   UPDATE lease_fences SET last_fence = last_fence + 1 WHERE repo_id=$1 AND branch=$2 RETURNING last_fence;  -- row lock serializes
--   (transfer) UPDATE leases SET state='transferred', transferred_to=$new WHERE id=$old AND state IN ('active','suspended');
--   INSERT INTO leases (..., fence = returned last_fence, state='active');

-- ============ handovers ============
CREATE TABLE handovers (
  id            ulid PRIMARY KEY,
  project_id    ulid NOT NULL REFERENCES projects(id),
  task_id       ulid NOT NULL REFERENCES tasks(id),
  from_session_id ulid NOT NULL REFERENCES sessions(id),
  to_session_id ulid REFERENCES sessions(id),
  checkpoint_id ulid NOT NULL REFERENCES checkpoints(id),
  package_sha256 sha256 NOT NULL REFERENCES artifacts(sha256),
  target_adapter text NOT NULL REFERENCES adapters(id),
  target_backend text,
  mode          text NOT NULL CHECK (mode IN ('native','reconstructed')),
  state         text NOT NULL CHECK (state IN ('offered','accepted','rejected','completed','cancelled')),
  verified_tree_sha git_sha,
  baseline_report_sha256 sha256 REFERENCES artifacts(sha256),
  reject_reason text,
  requested_by  ulid NOT NULL REFERENCES principals(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  accepted_at   timestamptz,
  completed_at  timestamptz
);
CREATE UNIQUE INDEX handovers_one_open_per_task ON handovers (task_id) WHERE state IN ('offered','accepted');

-- ============ approvals ============
CREATE TABLE approvals (
  id            ulid PRIMARY KEY,
  project_id    ulid NOT NULL REFERENCES projects(id),
  task_id       ulid REFERENCES tasks(id),
  run_id        ulid REFERENCES runs(id),
  subject       text NOT NULL CHECK (subject IN ('diff','merge','deploy','recovery','lease_release','purge','risk_override')),
  action        text NOT NULL,                         -- e.g. 'deploy.production', 'merge.main'
  risk          risk_level NOT NULL,
  classifier_version text NOT NULL,
  classifier_reasons jsonb NOT NULL,
  author_principal_id ulid NOT NULL REFERENCES principals(id),
  author_provider text,
  diff_sha256   sha256 REFERENCES artifacts(sha256),
  evidence      jsonb NOT NULL DEFAULT '[]'::jsonb,    -- [{sha256, kind}] test reports, CI links
  state         text NOT NULL CHECK (state IN ('pending','recommended','granted','confirmed','denied','expired')),
  author_kind   principal_kind NOT NULL,
  decider_principal_id ulid,
  decider_kind  principal_kind,                        -- pinned to principals.kind by composite FK, not caller-asserted
  decider_provider text,
  rationale     text,
  confirmer_principal_id ulid,                         -- critical: second human step
  confirmer_kind principal_kind,
  requested_at  timestamptz NOT NULL DEFAULT now(),
  decided_at    timestamptz,
  confirmed_at  timestamptz,
  expires_at    timestamptz NOT NULL,
  FOREIGN KEY (author_principal_id, author_kind)       REFERENCES principals (id, kind),
  FOREIGN KEY (decider_principal_id, decider_kind)     REFERENCES principals (id, kind),
  FOREIGN KEY (confirmer_principal_id, confirmer_kind) REFERENCES principals (id, kind),
  CHECK (author_kind <> 'agent' OR author_provider IS NOT NULL),
  -- every decided state names its decider, so NULLs cannot pass the rules below
  CHECK (state IN ('pending','expired')
         OR (decider_principal_id IS NOT NULL AND decider_kind IS NOT NULL AND decided_at IS NOT NULL)),
  CHECK (decider_kind IS NULL OR decider_kind IN ('human','agent')),
  CHECK (decider_principal_id IS NULL OR decider_principal_id <> author_principal_id),
  -- agents: may 'recommend' at any risk; may grant/deny only 'low'. medium+ grants are human-only
  -- until reviewer-agent credentials are isolated from the author's OS user (03 s9.3)
  CHECK (state NOT IN ('granted','confirmed','denied') OR risk = 'low' OR decider_kind = 'human'),
  CHECK (decider_kind IS DISTINCT FROM 'agent' OR (decider_provider IS NOT NULL
         AND (author_kind <> 'agent' OR decider_provider <> author_provider))),
  -- critical: separate human confirmation within 15 minutes of the grant
  CHECK (risk <> 'critical' OR state NOT IN ('confirmed')
         OR (confirmer_kind = 'human' AND confirmed_at IS NOT NULL
             AND confirmed_at <= decided_at + interval '15 minutes')),
  CHECK (state <> 'confirmed' OR risk = 'critical')
);
CREATE INDEX approvals_inbox ON approvals (project_id, state, requested_at) WHERE state IN ('pending','recommended');
-- the merge/deploy gate checks: risk critical requires state='confirmed'; others 'granted'.
-- 'recommended' (agent reviewer verdict) never unblocks a gate on its own.

-- ============ cost ============
CREATE TABLE cost_records (
  id            ulid PRIMARY KEY,
  project_id    ulid NOT NULL REFERENCES projects(id),
  event_id      ulid,                                  -- source event (no FK: partitioned)
  task_id       ulid, session_id ulid, run_id ulid,
  kind          text NOT NULL CHECK (kind IN ('usage','quota')),
  provider      text NOT NULL,
  model         text,
  unit          text NOT NULL CHECK (unit IN ('tokens','credits','usd','requests','percent')),
  input_tokens  bigint, output_tokens bigint, cache_read_tokens bigint, cache_write_tokens bigint,
  amount        numeric(18,6),                         -- NULL = unknown, never coerced to 0
  currency      char(3),
  quota_window  text,                                  -- weekly | monthly | 5h ...
  estimated     boolean NOT NULL,
  evidence_sha256 sha256 REFERENCES artifacts(sha256),
  observed_at   timestamptz NOT NULL,
  expires_at    timestamptz                            -- quota observations go stale (6 h)
);
CREATE INDEX cost_by_task ON cost_records (task_id, observed_at);
CREATE INDEX cost_by_provider ON cost_records (project_id, provider, unit, observed_at);

-- ============ recovery actions (06) ============
CREATE TABLE recovery_actions (
  id            ulid PRIMARY KEY,
  project_id    ulid NOT NULL REFERENCES projects(id),
  action        text NOT NULL CHECK (action IN ('retrieve','reconnect','resume','retry','replay','transfer','fork','rollback','compare','export')),
  mode          text CHECK (mode IN ('native','reconstructed','reconnect','n/a')),
  session_id    ulid REFERENCES sessions(id),
  checkpoint_id ulid REFERENCES checkpoints(id),
  target_checkpoint_id ulid REFERENCES checkpoints(id),     -- compare/rollback
  handover_id   ulid REFERENCES handovers(id),
  approval_id   ulid REFERENCES approvals(id),
  requested_by  ulid NOT NULL REFERENCES principals(id),
  state         text NOT NULL CHECK (state IN ('requested','preflight_failed','running','completed','failed','cancelled')),
  preflight     jsonb,                                  -- each check: {name, ok, detail}
  evidence      jsonb,                                  -- closing evidence (06)
  created_at    timestamptz NOT NULL DEFAULT now(),
  ended_at      timestamptz
);

-- ============ audit ============
CREATE TABLE audit_log (
  id            ulid PRIMARY KEY,
  at            timestamptz NOT NULL DEFAULT now(),
  project_id    ulid,
  principal_id  ulid NOT NULL REFERENCES principals(id),
  action        text NOT NULL,         -- approval.grant, lease.transfer, token.rotate, event.purge, export.create, policy.update ...
  target_kind   text NOT NULL,
  target_id     text NOT NULL,
  before        jsonb, after jsonb,
  request_ip    inet,
  prev_hash     sha256,
  row_hash      sha256 NOT NULL        -- sha256(prev_hash || canonical(row without row_hash))
);
CREATE TRIGGER audit_append_only BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION forbid_mutation();
CREATE INDEX audit_target ON audit_log (target_kind, target_id, at);

-- ============ secrets (references + sealed values only) ============
CREATE TABLE secrets (
  id            ulid PRIMARY KEY,
  project_id    ulid REFERENCES projects(id),           -- null = global
  name          text NOT NULL,                          -- 'github.webhook_secret'
  sealed_value  text NOT NULL CHECK (sealed_value ~ '^v[0-9]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$'),
  key_version   int NOT NULL,
  created_by    ulid NOT NULL REFERENCES principals(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  rotated_at    timestamptz,
  UNIQUE (project_id, name)
);
-- mc_app may SELECT sealed_value only through function mc_secret(name) (SECURITY DEFINER), which audits each read.

-- ============ privileges and RLS ============
-- roles: mc_owner (migrations only), mc_app (API), mc_worker (worker), mc_purger (NOLOGIN, owns purge fn),
--        mc_readonly (exports/ad-hoc). None of mc_app/mc_worker/mc_readonly owns tables, so RLS applies to them.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
GRANT SELECT, INSERT ON events, event_dedup, audit_log TO mc_app, mc_worker;   -- no UPDATE/DELETE
GRANT SELECT, INSERT, UPDATE ON sessions, runs, tasks, task_dependencies, leases, lease_fences,
  handovers, approvals, checkpoints, repo_snapshots, artifacts, artifact_refs, cost_records,
  recovery_actions, event_projections, collectors, agents, adapters, repos, projects TO mc_app, mc_worker;
GRANT SELECT ON principals, webauthn_credentials TO mc_app;                    -- auth lookups
GRANT INSERT, UPDATE (counter) ON webauthn_credentials TO mc_app;              -- passkey registration / sign counter
GRANT INSERT, UPDATE (display_name, disabled_at) ON principals TO mc_app;      -- owner-only routes; role/kind immutable
GRANT DELETE ON event_dedup, artifacts, artifact_refs TO mc_worker;            -- prune + GC only
GRANT SELECT, UPDATE (envelope, redaction_state) ON events TO mc_purger;       -- used only inside mc_purge_event()
GRANT INSERT ON event_redactions, audit_log TO mc_purger;
GRANT EXECUTE ON FUNCTION mc_purge_event(ulid, timestamptz, text) TO mc_app;   -- route itself is owner-only
-- partition DDL: mc_worker owns the partitions it creates (CREATE on schema), never the parent table.
GRANT SELECT ON ALL TABLES IN SCHEMA public TO mc_readonly;
-- secrets: no direct grant to anyone but mc_owner; reads via mc_secret(name) (SECURITY DEFINER, audited).

-- RLS on every project-scoped table (USING and WITH CHECK):
--   events, event_projections, event_redactions, tasks, task_dependencies (via task), sessions, runs,
--   checkpoints, repo_snapshots, artifacts, artifact_refs, leases, lease_fences, handovers, approvals,
--   cost_records, recovery_actions, repos, audit_log (project_id NULL rows: owner only), secrets (same).
-- Generated by migration for each table T:
--   ALTER TABLE T ENABLE ROW LEVEL SECURITY; ALTER TABLE T FORCE ROW LEVEL SECURITY;
--   CREATE POLICY T_project ON T USING (project_id = ANY (mc_project_ids()))
--                                WITH CHECK (project_id = ANY (mc_project_ids()));
-- mc_project_ids() parses current_setting('mc.project_ids', true); unset => empty array => no rows.
-- The request hook does SET LOCAL mc.project_ids = '<ids allowed for this token/principal>'
-- (house pattern, server/src/db/tenant.ts). Worker jobs set it per project they process.
-- Global tables without project_id (principals, webauthn_credentials, collectors, adapters, agents)
-- are protected by grants and route-level role checks; collectors are filtered by project_ids && mc_project_ids().
-- Partitions of events are covered as described under the events table (RLS + REVOKE per partition).
```

## 3. Indexing notes

- Timeline reads are `WHERE session_id = $1 ORDER BY source_seq` (index `events_session_seq`); with partitions, add `received_at >= session.started_at - interval '1 day'` so the planner prunes partitions.
- Dashboard live view reads `sessions_live` (partial, tiny).
- `events.envelope` is not GIN-indexed in P0. If payload search is needed, add a GIN on `envelope jsonb_path_ops` per partition for recent months only.
- `files_touched` lookups (which session touched `server/src/auth/*`) go through a P1 side table `event_files(event_id, received_at, path)` populated at ingest, btree on `(path text_pattern_ops)`.

## 4. Retention

| Data | Hot | Then | Rationale |
|---|---|---|---|
| `session.heartbeat` | not stored in `events` | Ingest updates `sessions.last_heartbeat_at` only and acknowledges the heartbeat as `accepted`; no row, so no purge is needed on an append-only table | Volume (2,880 rows per session-day otherwise) |
| `events` all other types | 13 monthly partitions | Partition exported to `events-YYYY-MM.jsonl.zst` artifact, then dropped | Keeps DB small; still retrievable |
| `checkpoints`, `repo_snapshots`, `handovers`, `approvals`, `leases`, `recovery_actions`, `audit_log` | forever | - | Small and the evidence trail |
| Artifacts: `git_bundle`, `patch`, `recovery_manifest`, `recovery_package` | while referenced by a checkpoint of a task that is not `done`/`dropped`, plus 180 days | GC | Recovery needs them |
| Artifacts: `transcript`, `stdout`, `stderr` | 90 days | GC unless pinned by an approval/export | Privacy and size |
| Artifacts: `test_report`, `diff`, `export_bundle` referenced by approvals | forever | - | Approval evidence |
| `event_dedup` | 90 days | delete | Collectors' spool keeps 30 days |
| `cost_records` | forever | - | Small |

All defaults are overridable per project in `projects.policy.retention`.

## 5. Recovery package (`mc.recovery/1`)

A checkpoint's manifest is the recovery package. Its test of sufficiency: an agent from a different provider, with no access to the original provider or transcript, on a fresh machine, can verify the repo state and continue the task. Everything is either inline (small, redacted text) or an artifact referenced by `sha256`.

```jsonc
{
  "schema": "mc.recovery/1",
  "checkpoint_id": "01JEZ9B4C0X1Y2Z3A4B5C6D7E8",
  "created_at": "2026-12-05T10:03:10.552+03:00",
  "project": { "slug": "salisauto", "policy_version": 7 },
  "task": {
    "id": "01JEZ7ZC5D1K9M3N7P2Q6R0S4T", "key": "SALIS-T-0142",
    "title": "...", "goal": "...", "acceptance": "...verbatim criteria...",
    "writable_globs": ["server/src/auth/**", "server/tests/auth/**"],
    "forbidden_globs": ["server/drizzle/**", ".env*"],
    "dependencies": [{ "key": "SALIS-T-0139", "status": "done" }]
  },
  "origin": {
    "session_id": "01JEZ80B2C6D0F4G8H2J6K0M4N", "run_id": "01JEZ80B3E7F1G5H9J3K7M1N5P",
    "adapter": "claude-code", "provider": "anthropic", "model": "claude-opus-5-5",
    "native_resume": { "supported": true, "handle": "3f2b9c1e-...", "command": "claude --resume {handle}", "same_host_only": true },
    "interrupt": { "reason": "rate_limit", "at": "2026-12-05T10:02:41+03:00" }
  },
  "instructions": {
    "original_prompts": [{ "sha256": "...", "kind": "transcript_excerpt" }],   // first user prompt(s), redacted
    "standing_rules_refs": ["AGENTS.md@<head_sha>", "CLAUDE.md@<head_sha>"]    // repo files, read from the snapshot
  },
  "progress": {
    "plan": [{ "title": "Add rate limit to /auth/otp", "status": "done" },
             { "title": "Write tests for lockout", "status": "in_progress" },
             { "title": "Update SECURITY_ARCHITECTURE.md", "status": "todo" }],
    "remaining": ["Write tests for lockout", "Update SECURITY_ARCHITECTURE.md"],
    "decisions": ["Lockout after 5 attempts per 15 min, chosen over 3 (see message 01JEZ8...)"],
    "open_questions": ["Should lockout apply per phone or per IP? Not answered by user"],
    "files_touched": [{ "path": "server/src/auth/otp.ts", "last_event_id": "01JEZ8..." }],
    "last_commands": [{ "cmd": "npm --prefix server test -- tests/auth", "exit": 1, "output_ref": "sha256..." }],
    "summary_deterministic": "Generated from events: 41 tool calls, 3 files edited, last test run failed 2/14",
    "summary_llm": { "present": false }       // optional enrichment, labelled with provider if present
  },
  "repo": {
    "repo_id": "...", "remote": "git@github.com:<owner>/<repo>.git", "branch": "feat/otp-lockout",
    "base_sha": "...", "head_sha": "...", "tree_sha": "8d3f1a7c...", "snapshot_commit_sha": "...",
    "dirty": true, "untracked_count": 1,
    "bundle": { "sha256": "...", "range": "base_sha..snapshot_commit_sha" },
    "patch": { "sha256": "..." }
  },
  "verification": {
    "commands": ["npm --prefix server run typecheck", "npm --prefix server test -- tests/auth"],
    "last_results": [{ "cmd": "...", "exit": 1, "report_ref": "sha256..." }],
    "expected_after_restore": { "tree_sha": "8d3f1a7c..." }
  },
  "lease": { "lease_id": "...", "state": "suspended", "fence": 12 },
  "cost_so_far": [{ "provider": "anthropic", "unit": "tokens", "input_tokens": 1830221, "output_tokens": 90412, "amount": null }],
  "transcript": { "copy_ref": "sha256...", "redaction_state": "redacted", "store_content": true },
  "seed_prompt_template": "mc.seed/1",
  "integrity": { "artifacts": [{ "sha256": "...", "bytes": 0 }], "manifest_sha256_excludes_self": true }
}
```

How it is built (deterministic, no provider needed):
1. **Repo**: collector computes the working tree without touching the user's index: `GIT_INDEX_FILE=<tmp> git add -A` then `git write-tree` -> `tree_sha`; `git commit-tree tree_sha -p HEAD` -> `snapshot_commit_sha` (dangling, no branch moved); `git bundle create - base_sha..snapshot_commit_sha` -> bundle artifact. `.gitignore` is not relied on for secrets: before `git add -A` into the temp index, denylisted paths (03 s5.10, e.g. `env.fleet`, `.env*`, `*.pem`) are excluded and recorded in `withheld_paths`, and every remaining changed/untracked file plus the resulting patch is run through the secret detectors. Any hit blocks the bundle/patch upload and the snapshot is stored `quarantined` (metadata only). The receiver must supply withheld files itself (e.g. from its own secret store); the seed prompt lists them by path.
2. **Plan/remaining**: from the latest `TodoWrite`-style tool input or work-state event, else from `tasks.plan`; `remaining` = items not `done`.
3. **Decisions/open questions**: P0 = explicit only (agent writes them via `mc note decision|question`, or operator in dashboard). Not inferred.
4. **Last commands**: last 20 `exec` tool calls with exit codes and output refs.
5. **Deterministic summary**: counts and last failing check rendered from events.
6. **Seed prompt** (`mc.seed/1`): rendered locally by `mc resume` from the package: task + acceptance, rules files to read, verified repo state, plan with remaining items, decisions, open questions, last failing check, constraints (writable/forbidden globs, lease, approval rules), and the instruction to start by running the verification commands. Seed text is stored as an artifact on the new session for audit.

Restore check performed by the receiving collector (handover precondition): fetch `base_sha` from remote (or from the bundle if remote unreachable), `git bundle verify`, fetch `snapshot_commit_sha` from the bundle, check out a new worktree at `head_sha`, apply the snapshot tree as working changes (`git read-tree` + `checkout-index` or `git restore --source=<snapshot> --worktree -- .`), recompute tree sha with a temp index, require equality with `tree_sha`.
