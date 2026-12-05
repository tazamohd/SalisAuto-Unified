# 04 - Universal Execution Event Contract (`mc.event/1`)

Status: Phase 0 design. The zod source of truth will live in `packages/mc-contract/src/event.ts`; this document is its specification.

## 1. Principles

1. One envelope for every source (hooks, wrappers, OTLP, webhooks, conductor import). Source-specific detail goes in `payload` and `native`, never in new top-level fields.
2. IDs are ULIDs minted at the point of observation (usually the collector, offline-capable). They are permanent and never reused. Provider-native IDs are carried, never used as keys.
3. Ingest is idempotent: `(source.collector_id, idempotency_key)` is unique. Resending a batch is always safe.
4. Ordering within a session is by `source.seq` (per-collector monotonic counter), not by wall clock.
5. Unknown = `null`, never `0` or `""` (carried over from the conductor's usage-receipt rule).
6. No credentials in any field. `redaction` states what was done; the server re-checks.
7. Versioning: `schema: "mc.event/1"`. Additive changes (new optional fields, new event types, new payload fields) keep `/1`. Removing/renaming a field or changing a meaning requires `/2`; the server accepts both for at least 6 months and upgrades `/1` on read.

## 2. Envelope fields

| Field | Type | Req | Notes |
|---|---|---|---|
| `schema` | `"mc.event/1"` | yes | |
| `id` | ULID | yes | Event id. Minted by the emitter |
| `type` | enum (section 3) | yes | Unknown types from a newer collector are stored with `type_unknown=true` rather than rejected |
| `occurred_at` | RFC 3339 with offset | yes | Source clock |
| `observed_at` | RFC 3339 | yes | When the collector captured it |
| `received_at` | RFC 3339 | server-set | Ignored if sent |
| `source.collector_id` | ULID | yes | Bound to the token; server rejects a mismatch |
| `source.adapter` | string | yes | `claude-code`, `generic-cli`, `codex-cli`, `github`, `otlp`, `conductor`, ... |
| `source.adapter_version` | semver | yes | |
| `source.host` | string | no | Machine label, not a hostname that leaks network info if the operator prefers |
| `source.seq` | int >= 0 | yes | Monotonic per `(collector_id, session_id)` stream (session-less events: per collector stream `session_id = null`); allocated under the per-session lock (03 s5.2); gaps are detected per stream |
| `project` | slug | yes | e.g. `salisauto` |
| `correlation.task_id` | ULID | no | Required for `run.*`, `handover.*` |
| `correlation.session_id` | ULID | no | Required for all session-scoped types |
| `correlation.run_id` | ULID | no | |
| `correlation.step_id` | ULID | no | Groups `step.*`, `tool.*`, `message` within one turn |
| `correlation.parent_session_id` | ULID | no | For subagents and forks |
| `correlation.causation_id` | ULID | no | Event that caused this one (e.g. `tool.result` -> its `tool.called`) |
| `correlation.handover_id` | ULID | no | |
| `correlation.trace_id`, `span_id` | hex | no | OTLP linkage |
| `native.provider` | string | no | `anthropic`, `openai`, `zhipu`, `moonshot`, `github`, ... |
| `native.model_backend` | string | no | Endpoint host or model family, never a URL with credentials |
| `native.session_id` | string | no | e.g. Claude Code `session_id` |
| `native.message_id`, `request_id`, `tool_use_id` | string | no | |
| `native.transcript_path` | string | spool only | Local path used by the collector to copy the transcript. Stripped by the daemon before upload; the server rejects envelopes that still carry it |
| `actor.kind` | `agent` \| `human` \| `system` | yes | |
| `actor.id` | ULID or string | yes | agent id, human principal id, or `system:<component>` |
| `actor.model` | string | no | |
| `idempotency_key` | string <= 200 | yes | Default: `id`. Importers use a deterministic hash (section 8) |
| `redaction.state` | `clean` \| `redacted` \| `quarantined` | yes | |
| `redaction.rules` | string[] | yes | Rule ids applied, e.g. `jwt`, `entropy`, `field:env` |
| `redaction.ruleset_version` | string | yes | |
| `payload` | object | yes | Per type, section 4. The **whole serialized envelope** is capped at 64 KB (the only size limit; spool lines use the same cap). Individual text fields have smaller caps (excerpts 4 KB); anything larger goes to artifacts by `*_ref` |
| `attributes` | `Record<string, string\|number\|boolean>` | no | Pass-through (e.g. OTLP `gen_ai.*`), not queried by schema columns |

## 3. Type taxonomy

| Type | Emitted by | Projection effect |
|---|---|---|
| `agent.registered` | collector on first sight of agent+adapter+model | upsert `agents` |
| `session.started` | SessionStart hook, wrapper start | insert `sessions` (state `active`) |
| `session.heartbeat` | daemon every 30 s | `sessions.last_heartbeat_at` only; never written to `events` (05 s4) |
| `session.interrupted` | interrupt detector, Stop with error, wrapper non-zero exit | `sessions.state = interrupted` |
| `session.resumed` | resume/transfer/reconnect | `sessions.state = active`, records `mode` |
| `session.ended` | SessionEnd hook, wrapper exit 0 | `sessions.state = ended` |
| `run.started` / `run.completed` / `run.failed` / `run.cancelled` | collector, operator | `runs` |
| `step.started` / `step.completed` / `step.failed` | prompt submit / Stop / OTLP `invoke_agent`/`chat` spans | counters |
| `tool.called` | PreToolUse, OTLP `execute_tool` start | none |
| `tool.result` | PostToolUse, OTLP span end | file-touch index |
| `message` | UserPromptSubmit, transcript import, OTLP content events | none (content may be artifact-only) |
| `checkpoint.created` | collector, worker | insert `checkpoints` |
| `checkpoint.verified` | server after artifact hash check | `checkpoints.verified_at` |
| `artifact.created` | collector, worker | insert `artifacts` / `artifact_refs` |
| `repo.state` | collector snapshot, GitHub webhook, conductor import | insert `repo_snapshots` |
| `cost.recorded` | adapter, usage receipt import | insert `cost_records` |
| `quota.observed` | operator, conductor import | insert `cost_records` with kind `quota` |
| `error` | anyone | `sessions.error_count`, health |
| `handover.offered` / `.accepted` / `.rejected` / `.completed` | worker, collector | `handovers` |
| `approval.requested` / `.recommended` / `.granted` / `.denied` / `.expired` | agent, reviewer, human | `approvals` (with authority checks) |
| `lease.acquired` / `.renewed` / `.denied` / `.suspended` / `.transferred` / `.released` / `.expired` | lease manager (server-authored only) | `leases` |
| `recovery.requested` / `.completed` / `.failed` | operator, worker | `recovery_actions` (06) |

`lease.*` and `approval.granted`/`.denied` are only accepted when authored by the server itself in response to an API call; a collector cannot inject them via `/v1/events` (prevents an agent forging its own approval).

## 4. Payload per type (summary)

| Type | Payload fields |
|---|---|
| `agent.registered` | `adapter`, `provider`, `model`, `model_backend`, `capabilities` (03 5.4), `cli_version` |
| `session.started` | `cwd` (relative to repo root + repo id), `repo_id`, `branch`, `head_sha`, `start_source` (`startup`\|`resume`\|`clear`\|`compact`\|`wrapper`), `native_resume_handle` |
| `session.interrupted` | `reason` (`rate_limit`\|`quota`\|`context_overflow`\|`provider_error`\|`network`\|`crash`\|`heartbeat_timeout`\|`user_abort`\|`unknown`), `detail` (redacted), `last_seq`, `last_checkpoint_id`, `retry_after` |
| `session.resumed` | `mode` (`native`\|`reconstructed`\|`reconnect`), `from_checkpoint_id`, `recovery_action_id`, `verified_tree_sha` |
| `session.ended` | `end_reason`, `exit_code` |
| `run.*` | `attempt`, `continues_run_id`, `retry_of_run_id`, `outcome`, `summary` |
| `step.*` | `index`, `kind` (`turn`\|`subagent`\|`plan`), `duration_ms` |
| `tool.called` | `tool`, `input` (redacted; if it would push the envelope over 64 KB -> `input_ref`), `input_digest`, `side_effect` (`read`\|`write`\|`exec`\|`network`\|`unknown`) |
| `tool.result` | `tool`, `ok`, `duration_ms`, `output_excerpt` (<= 4 KB), `output_ref`, `files_touched[]` |
| `message` | `role`, `content_excerpt` (<= 4 KB, optional by policy), `content_ref`, `tokens` |
| `checkpoint.created` | `checkpoint_id`, `reason` (`periodic`\|`pre_compact`\|`stop`\|`manual`\|`pre_handover`\|`pre_rollback`\|`interrupted`), `repo_snapshot_id`, `last_event_seq`, `manifest_ref`, `tree_sha` |
| `artifact.created` | `sha256`, `kind`, `bytes`, `media_type`, `redaction_state` |
| `repo.state` | `repo_snapshot_id` (ULID, becomes `repo_snapshots.id`), `repo_id`, `remote`, `branch`, `head_sha`, `base_sha`, `tree_sha`, `snapshot_commit_sha`, `dirty`, `ahead`, `behind`, `bundle_ref`, `patch_ref`, `untracked_count`, `quarantined`, `withheld_paths` |
| `cost.recorded` | `provider`, `model`, `unit` (`tokens`\|`credits`\|`usd`\|`requests`), `input_tokens`, `output_tokens`, `cache_read_tokens`, `cache_write_tokens`, `amount`, `currency`, `estimated` (bool), `evidence_ref` |
| `error` | `code`, `message` (redacted), `retryable`, `component` |
| `handover.*` | `handover_id`, `from_session_id`, `to_session_id`, `target_adapter`, `target_backend`, `package_ref`, `reason`, `verified_tree_sha` |
| `approval.*` | `approval_id`, `subject` (`diff`\|`merge`\|`deploy`\|`recovery`\|...), `risk`, `diff_ref`, `evidence_refs`, `verdict`, `rationale` |
| `lease.*` | `lease_id`, `repo_id`, `branch`, `worktree_path`, `fence`, `holder_session_id`, `expires_at` |

## 5. Zod sketch

```ts
// packages/mc-contract/src/event.ts
import { z } from 'zod'

export const ulid = z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}$/, 'ULID')
const ts = z.string().datetime({ offset: true })
const sha256 = z.string().regex(/^[a-f0-9]{64}$/)
const gitSha = z.string().regex(/^[a-f0-9]{40}([a-f0-9]{24})?$/)
const artifactRef = z.object({ sha256, kind: z.string(), bytes: z.number().int().nonnegative() })

export const riskLevel = z.enum(['low', 'medium', 'high', 'critical'])

const base = z.object({
  schema: z.literal('mc.event/1'),
  id: ulid,
  occurred_at: ts,
  observed_at: ts,
  source: z.object({
    collector_id: ulid,
    adapter: z.string().min(1).max(64),
    adapter_version: z.string().max(32),
    host: z.string().max(64).optional(),
    seq: z.number().int().nonnegative(),
  }),
  project: z.string().regex(/^[a-z0-9][a-z0-9-]{1,62}$/),
  correlation: z.object({
    task_id: ulid, session_id: ulid, run_id: ulid, step_id: ulid,
    parent_session_id: ulid, causation_id: ulid, handover_id: ulid,
    trace_id: z.string().regex(/^[a-f0-9]{32}$/), span_id: z.string().regex(/^[a-f0-9]{16}$/),
  }).partial(),
  native: z.object({
    provider: z.string(), model_backend: z.string(), session_id: z.string(),
    message_id: z.string(), request_id: z.string(), tool_use_id: z.string(),
    transcript_path: z.string(),
  }).partial().default({}),
  actor: z.object({
    kind: z.enum(['agent', 'human', 'system']),
    id: z.string().min(1),
    model: z.string().optional(),
  }),
  idempotency_key: z.string().min(1).max(200),
  redaction: z.object({
    state: z.enum(['clean', 'redacted', 'quarantined']),
    rules: z.array(z.string()),
    ruleset_version: z.string(),
  }),
  attributes: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
})

const ev = <T extends string, P extends z.ZodTypeAny>(type: T, payload: P) =>
  base.extend({ type: z.literal(type), payload })

export const sessionInterrupted = ev('session.interrupted', z.object({
  reason: z.enum(['rate_limit', 'quota', 'context_overflow', 'provider_error', 'network',
                  'crash', 'heartbeat_timeout', 'user_abort', 'unknown']),
  detail: z.string().max(2000).nullable(),
  last_seq: z.number().int().nullable(),
  last_checkpoint_id: ulid.nullable(),
  retry_after: ts.nullable(),
}))

export const sessionResumed = ev('session.resumed', z.object({
  mode: z.enum(['native', 'reconstructed', 'reconnect']),
  from_checkpoint_id: ulid.nullable(),
  recovery_action_id: ulid.nullable(),
  verified_tree_sha: gitSha.nullable(),
}))

export const toolCalled = ev('tool.called', z.object({
  tool: z.string().max(128),
  input: z.unknown().nullable(),            // redacted; null + input_ref when the envelope would exceed 64 KB
  input_ref: artifactRef.nullable(),
  input_digest: sha256,
  side_effect: z.enum(['read', 'write', 'exec', 'network', 'unknown']),
}))

export const toolResult = ev('tool.result', z.object({
  tool: z.string().max(128),
  ok: z.boolean(),
  duration_ms: z.number().int().nonnegative().nullable(),
  output_excerpt: z.string().max(4096).nullable(),
  output_ref: artifactRef.nullable(),
  files_touched: z.array(z.string().max(512)).max(500),
}))

export const checkpointCreated = ev('checkpoint.created', z.object({
  checkpoint_id: ulid,
  reason: z.enum(['periodic', 'pre_compact', 'stop', 'manual', 'pre_handover', 'pre_rollback', 'interrupted']),
  repo_snapshot_id: ulid,
  last_event_seq: z.number().int().nonnegative(),
  tree_sha: gitSha,
  manifest_ref: artifactRef,
}))

export const repoState = ev('repo.state', z.object({
  repo_snapshot_id: ulid,
  repo_id: ulid, remote: z.string().nullable(), branch: z.string().nullable(),
  head_sha: gitSha, base_sha: gitSha.nullable(), tree_sha: gitSha.nullable(),
  snapshot_commit_sha: gitSha.nullable(),
  quarantined: z.boolean().default(false),
  withheld_paths: z.array(z.object({ path: z.string().max(512), sha256 })).max(200).default([]),
  dirty: z.boolean().nullable(), ahead: z.number().int().nullable(), behind: z.number().int().nullable(),
  bundle_ref: artifactRef.nullable(), patch_ref: artifactRef.nullable(),
  untracked_count: z.number().int().nullable(),
}))

export const costRecorded = ev('cost.recorded', z.object({
  provider: z.string(), model: z.string().nullable(),
  unit: z.enum(['tokens', 'credits', 'usd', 'requests']),
  input_tokens: z.number().int().nullable(), output_tokens: z.number().int().nullable(),
  cache_read_tokens: z.number().int().nullable(), cache_write_tokens: z.number().int().nullable(),
  amount: z.number().nullable(), currency: z.string().length(3).nullable(),
  estimated: z.boolean(), evidence_ref: artifactRef.nullable(),
}))

export const approvalEvent = ev('approval.requested', z.object({
  approval_id: ulid, subject: z.enum(['diff', 'merge', 'deploy', 'recovery', 'lease_release', 'purge', 'risk_override']),
  risk: riskLevel, diff_ref: artifactRef.nullable(), evidence_refs: z.array(artifactRef),
  rationale: z.string().max(4000).nullable(),
}))

// ...remaining types follow the same pattern (section 4 table)

export const mcEvent = z.discriminatedUnion('type', [
  sessionInterrupted, sessionResumed, toolCalled, toolResult, checkpointCreated,
  repoState, costRecorded, approvalEvent, /* ... */
])
export type McEvent = z.infer<typeof mcEvent>

export const ingestBatch = z.object({ events: z.array(z.unknown()).min(1).max(500) })
export const ingestResult = z.object({
  results: z.array(z.object({
    id: z.string(),
    status: z.enum(['accepted', 'duplicate', 'rejected', 'quarantined']),
    error: z.string().optional(),
  })),
})
```

Validation order at ingest: parse envelope (`base`) -> check `collector_id` matches token -> server redaction -> parse per-type payload -> authority checks (section 3 note) -> insert raw event -> projection in a savepoint. A batch is never all-or-nothing; each event gets its own status. A projection failure never turns into `rejected`: the event is `accepted` with `projection: "pending"` and is retried from `event_projections` (05).

## 6. Example events

### 6.1 `tool.called` from a Claude Code PreToolUse hook

```json
{
  "schema": "mc.event/1",
  "id": "01JEZ8K3R7Q4V2M9T6X1B5N0CD",
  "type": "tool.called",
  "occurred_at": "2026-12-05T09:14:22.418+03:00",
  "observed_at": "2026-12-05T09:14:22.431+03:00",
  "source": { "collector_id": "01JEZ7ZA0W9F3H6P2K8Q4R1T5V", "adapter": "claude-code", "adapter_version": "0.1.0", "host": "pc-a", "seq": 18422 },
  "project": "salisauto",
  "correlation": {
    "task_id": "01JEZ7ZC5D1K9M3N7P2Q6R0S4T",
    "session_id": "01JEZ80B2C6D0F4G8H2J6K0M4N",
    "run_id": "01JEZ80B3E7F1G5H9J3K7M1N5P",
    "step_id": "01JEZ8K3P1Q5R9S3T7V1W5X9Y3"
  },
  "native": { "provider": "anthropic", "model_backend": "api.anthropic.com", "session_id": "3f2b9c1e-7a44-4b8e-9d0a-5c6e1f2a3b4c", "tool_use_id": "toolu_01AbCdEf" },
  "actor": { "kind": "agent", "id": "01JEZ7ZB8X2Y6Z0A4B8C2D6E0F", "model": "claude-opus-5-5" },
  "idempotency_key": "01JEZ8K3R7Q4V2M9T6X1B5N0CD",
  "redaction": { "state": "redacted", "rules": ["kv:API_KEY"], "ruleset_version": "2026.12.1" },
  "payload": {
    "tool": "Bash",
    "input": { "command": "SALIS_API_KEY=[REDACTED:kv:API_KEY:hmac=9a1c44e0] npm --prefix server test -- tests/auth", "description": "Run auth tests" },
    "input_ref": null,
    "input_digest": "5b9e0c7f2d1a4e8b6c3f9a0d7e2b5c8f1a4d7e0b3c6f9a2d5e8b1c4f7a0d3e6b",
    "side_effect": "exec"
  }
}
```

### 6.2 `session.interrupted` (limit hit)

```json
{
  "schema": "mc.event/1",
  "id": "01JEZ9A0B1C2D3E4F5G6H7J8K9",
  "type": "session.interrupted",
  "occurred_at": "2026-12-05T10:02:41.000+03:00",
  "observed_at": "2026-12-05T10:02:41.120+03:00",
  "source": { "collector_id": "01JEZ7ZA0W9F3H6P2K8Q4R1T5V", "adapter": "claude-code", "adapter_version": "0.1.0", "host": "pc-a", "seq": 19007 },
  "project": "salisauto",
  "correlation": { "task_id": "01JEZ7ZC5D1K9M3N7P2Q6R0S4T", "session_id": "01JEZ80B2C6D0F4G8H2J6K0M4N", "run_id": "01JEZ80B3E7F1G5H9J3K7M1N5P" },
  "native": { "provider": "anthropic", "session_id": "3f2b9c1e-7a44-4b8e-9d0a-5c6e1f2a3b4c" },
  "actor": { "kind": "system", "id": "system:collector" },
  "idempotency_key": "01JEZ9A0B1C2D3E4F5G6H7J8K9",
  "redaction": { "state": "clean", "rules": [], "ruleset_version": "2026.12.1" },
  "payload": {
    "reason": "rate_limit",
    "detail": "Stop hook reported usage limit; provider message excerpt stored in artifact",
    "last_seq": 19006,
    "last_checkpoint_id": "01JEZ99Z1A2B3C4D5E6F7G8H9J",
    "retry_after": "2026-12-05T15:00:00.000+03:00"
  }
}
```

### 6.3 `checkpoint.created` before handover

```json
{
  "schema": "mc.event/1",
  "id": "01JEZ9B4C5D6E7F8G9H0J1K2M3",
  "type": "checkpoint.created",
  "occurred_at": "2026-12-05T10:03:10.552+03:00",
  "observed_at": "2026-12-05T10:03:10.552+03:00",
  "source": { "collector_id": "01JEZ7ZA0W9F3H6P2K8Q4R1T5V", "adapter": "claude-code", "adapter_version": "0.1.0", "host": "pc-a", "seq": 19011 },
  "project": "salisauto",
  "correlation": { "task_id": "01JEZ7ZC5D1K9M3N7P2Q6R0S4T", "session_id": "01JEZ80B2C6D0F4G8H2J6K0M4N", "run_id": "01JEZ80B3E7F1G5H9J3K7M1N5P" },
  "native": {},
  "actor": { "kind": "system", "id": "system:collector" },
  "idempotency_key": "01JEZ9B4C5D6E7F8G9H0J1K2M3",
  "redaction": { "state": "clean", "rules": [], "ruleset_version": "2026.12.1" },
  "payload": {
    "checkpoint_id": "01JEZ9B4C0X1Y2Z3A4B5C6D7E8",
    "reason": "pre_handover",
    "repo_snapshot_id": "01JEZ9B4BZ0A1B2C3D4E5F6G7H",
    "last_event_seq": 19010,
    "tree_sha": "8d3f1a7c2e9b4d6f0a1c3e5b7d9f2a4c6e8b0d1f",
    "manifest_ref": { "sha256": "c0ffee11aa22bb33cc44dd55ee66ff7700112233445566778899aabbccddeeff", "kind": "recovery_manifest", "bytes": 18234 }
  }
}
```

## 7. OTLP GenAI spans -> `mc.event/1`

The GenAI semantic conventions are not confirmed stable (02b). The `otlp` adapter therefore pins a semconv version in config, maps only the attributes below into typed fields, and copies every `gen_ai.*` attribute verbatim into `attributes` so nothing is lost when names change.

| OTLP | MC |
|---|---|
| Span with `gen_ai.operation.name = invoke_agent` start / end | `step.started` / `step.completed` (or `step.failed` if span status ERROR) |
| `gen_ai.operation.name = chat` / `text_completion` / `generate_content` | `step.started` / `step.completed` + `cost.recorded` if usage attributes present |
| `gen_ai.operation.name = execute_tool` start / end | `tool.called` / `tool.result` |
| `create_agent` | `agent.registered` |
| `trace_id`, `span_id`, `parent_span_id` | `correlation.trace_id`, `span_id`; parent span -> `causation_id` via a span->event id map kept 24 h |
| `gen_ai.conversation.id` | `native.session_id`; MC `session_id` resolved by lookup on `(adapter, native.session_id)`, minted if new |
| `gen_ai.agent.id` / `gen_ai.agent.name` | `actor.id` via `agents.native_ref` lookup |
| `gen_ai.provider.name` (older: `gen_ai.system`) | `native.provider` |
| `gen_ai.request.model` / `gen_ai.response.model` | `actor.model` (response wins) |
| `gen_ai.response.id` | `native.request_id` |
| `gen_ai.usage.input_tokens` / `output_tokens` | `cost.recorded.input_tokens` / `output_tokens`, `unit=tokens`, `estimated=false` |
| `gen_ai.tool.name`, `gen_ai.tool.call.id` | `payload.tool`, `native.tool_use_id` |
| `gen_ai.response.finish_reasons` containing length/limit | additionally `error{code: finish_reason}`; with a quota/rate-limit status -> `session.interrupted` candidate (detector decides) |
| Span events / log records carrying prompt or completion content | `message` with `content_excerpt` only if project policy `store_content=true`; else `content_ref` = null and digest only |
| Resource `service.name`, `host.name` | `source.adapter` (`otlp:<service.name>`), `source.host` |
| OTLP has no `seq` | server assigns `source.seq` from a per-collector sequence on receipt; `idempotency_key = sha256(trace_id + span_id + phase)` |

Metrics (e.g. token usage histograms) are not ingested as events; P1 may read them for the cost view.

## 8. Conductor `events.jsonl` and state -> `mc.event/1`

Observed format today (19 lines, all one kind): `{"kind":"snapshot-changed","at":"<ISO>","head":"<40-hex sha>"}` with varying key order.

| Conductor source | MC event | Mapping |
|---|---|---|
| `events.jsonl` `kind=snapshot-changed` | `repo.state` | `repo_id` from the importer's configured binding (collector config `{project: salisauto, repo: <remote of the SalisAuto repo>}`; the conductor only ever observes that one baseline repo, and the importer refuses to start without the binding); `repo_snapshot_id` = ULID derived deterministically from the idempotency key (first 26 Crockford chars of its hash, time part from `at`); `occurred_at = at`; `payload.head_sha = head`; `branch, tree_sha, dirty` = null (unknown, not false); `actor = system:conductor`; `source.adapter = conductor`; `idempotency_key = sha256(canonical-json(line))` so key order does not matter and re-import is a no-op |
| `events.jsonl` unknown `kind` | `error{code: conductor_unknown_kind}` + raw line as artifact | Never silently dropped |
| `state.json` `tasks[]` (`id, title, module, owner, preferredProvider, dependencies, acceptance, status, worktree, baseSha, writableFiles, receipt`) | Not events: upsert into `tasks` (`external_key = id`), `task_dependencies` from `dependencies`, `tasks.writable_globs = writableFiles`, `tasks.acceptance = acceptance`. Each import also emits one `run.*`-free audit row | Status mapped: `pending -> todo`, others 1:1 where names match, else kept in `external_status` |
| Usage receipt (`provider, module, task, runId, totalTokens, aiCredits, costUsd, evidence`) | One `cost.recorded` per non-null unit: tokens -> `unit=tokens`, `aiCredits -> unit=credits`, `costUsd -> unit=usd, currency=USD` | Null stays null; a receipt with all three null still produces one `cost.recorded` with `amount=null` so the attempt is visible. Different units are never summed (conductor rule) |
| `RecordQuota` observations (`state.json.quotas`) | `quota.observed` | Carries `percent`, `window`, `evidence_ref`, `expires_at = observed + 6h` |
| `snapshot.json` evidence hashes | `artifact.created` (kind `conductor_evidence`) with label `checked-in claim, not executed certification` | Preserves the conductor's distinction |

The importer runs as cloud collector `conductor` (incremental: remembers byte offset of `events.jsonl` and the `sha256` of `state.json`).
