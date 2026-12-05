# 02b - Platform Integration Feasibility

Status: research, 2026-12-05. Rule applied: nothing is marked functional unless a primary source says so. Items marked **unverified** could not be confirmed from a primary source in this pass (some fetches failed or returned truncated pages). Re-verify before building.

Tiers: **A** full (read + live events + trigger/retry) / **B** read + trigger / **C** passive import / **D** manual or infeasible.

## Summary

- Strong first-class targets: GitHub Actions/repos (A), Docker Engine API (A, local), n8n (A/B), Vercel (A/B, webhooks plan-gated).
- Hostinger VPS: API exists (beta); metrics, action history, snapshots confirmed only via third-party mirrors of the tool list, official OpenAPI not retrievable here. Tier B, unverified in detail.
- ChatGPT consumer app: no API to read conversations. Data export only (ZIP, JSON). Tier C/D. Codex cloud: no documented task API on the page checked. Tier D until proven otherwise.
- Local collectors (PowerShell/shell/process list): feasible, but only opt-in, best-effort. Tier C.
- OTLP is the right ingestion standard for anything you control; GenAI semantic conventions status could not be confirmed (treat as unstable).
- Orchestration: Postgres-backed queue, not Temporal.

## Matrix

| Platform | Access path | Read history | Live events | Trigger / retry | Auth | Notable limits | Tier |
|---|---|---|---|---|---|---|---|
| ChatGPT consumer app | Settings > Data controls > Export, or Privacy Portal | Only via ZIP export | None | None | Account login (manual) | Export up to 7 days to arrive; settings link expires after 24h; not for Business/Enterprise/Healthcare workspaces | D (C for manual import) |
| ChatGPT agent mode / Tasks / Automations | No API found | Not verified | Not verified | Not verified | n/a | unverified | D (unverified) |
| OpenAI Codex cloud | CLI can start tasks and list recent cloud chats; no task REST API documented on page checked | CLI list only (detail unverified) | None documented | Start via CLI (detail unverified) | ChatGPT login | SDK / GitHub Action / non-interactive pages not read | D/C (unverified) |
| GitHub Actions | REST `/actions/runs`, logs, rerun, cancel; webhooks `workflow_run`, `workflow_job` | Yes | Yes (webhooks) | Yes (rerun, rerun-failed-jobs, job rerun, cancel, force-cancel) | PAT / GitHub App | Log redirect link expires in 1 minute; primary rate-limit numbers not re-verified | A |
| GitHub repos | REST + webhooks (push, pull_request, check_run) | Yes | Yes | Yes (limited to API-supported ops) | PAT / GitHub App | Not re-verified in this pass | A (unverified detail) |
| Vercel | REST deployments, runtime logs, drains; webhooks | Yes | Webhooks (Pro/Enterprise), drains | Redeploy, cancel, rollback, promote (MCP/API surface) | Token; webhook HMAC via `x-vercel-signature` | Up to 20 custom webhooks per team | A/B |
| Hostinger VPS | Public API (beta), token from account settings | Metrics history, action history | None found (poll) | Start/stop/restart-class actions, snapshots (single snapshot, overwritten) | API token | Beta, subject to change; rate limits unverified | B (unverified detail) |
| n8n | Public REST API, `X-N8N-API-KEY` | Yes (executions) | Webhooks nodes; error-workflow trigger (unverified here) | Retry endpoint unverified from page read | API key (also bearer / cookie) | Cloud: not on free trial; self-hosted all editions | A/B |
| Docker Engine | Engine API over unix socket / TCP | Logs and events (since/until) | Yes (`/events` stream) | Restart, start, stop | Socket permission; TLS if remote | Mounting the socket is root-equivalent | A (local) |
| Local terminal / processes | PowerShell transcription, shell hooks, process list | Only from install time | Possible (hooks) | None | OS user | Invasiveness / privacy; secrets in commands | C |
| OpenTelemetry (OTLP) | OTLP/HTTP and gRPC receiver | n/a (push) | Yes | n/a | Bearer / mTLS (own design) | GenAI conventions stability unverified | A (ingest standard) |
| Temporal | Self-hosted server or Cloud | n/a | n/a | n/a | n/a | Heavy ops footprint | n/a (see recommendation) |

## Platform sections

### ChatGPT consumer app
- Access: OpenAI help article states export is via Settings > Data controls > Export data (web, iOS, Android) or the Privacy Portal. Output is a ZIP with conversations in JSON, an `index.html` viewer, other data possibly CSV. Not available for Business, Enterprise or Healthcare workspaces; Edu depends on role.
- Delivery by email/SMS, "up to 7 days"; settings-export link expires 24h after notification.
- The article mentions no API. No conversation-read API for the consumer app was found. Treat any scraping or unofficial endpoint as unsupported and out of scope.
- Verdict: D for live; C if the operator manually uploads the ZIP (parser for `conversations.json` must be built against an undocumented-schema file, so mark the schema **unverified/may change**).
- Source: https://help.openai.com/en/articles/7260999-how-do-i-export-my-chatgpt-history-and-data

### ChatGPT agent mode, Tasks, Automations
- No API or export specific to these features was found. Their runs would at best appear inside the general data export. Everything else **unverified**. Verdict D (unverified).

### OpenAI Codex cloud tasks
- The docs page (redirected from developers.openai.com/codex/cloud to learn.chatgpt.com/docs/cloud) says tasks can be started from the CLI and recent cloud chats listed with status. It does not document a REST task API. Sidebar mentions SDK, App Server, GitHub Action and non-interactive mode; those pages were not read, so programmatic triggering is **unverified**.
- Practical path: Codex output that lands as GitHub PRs/commits is observable through GitHub webhooks (that is observation of effects, not of the task).
- Verdict D/C (unverified). Source: https://learn.chatgpt.com/docs/cloud

### GitHub Actions
- Confirmed endpoints: list runs, get run/attempt, download run and attempt logs (302 redirect, link expires after 1 minute, so fetch immediately and store), re-run workflow, re-run failed jobs, re-run single job (optional `enable_debug_logging`), cancel and force-cancel (force-cancel skips `always()` conditions).
- Permissions: read access to repo for reading; classic PAT/OAuth need `repo` scope for private repos. Fine-grained token permissions are not described on that page: **unverified** (use a GitHub App with Actions read/write).
- Webhooks `workflow_run` and `workflow_job`: standard GitHub events, not re-read in this pass; **unverified** from a primary page here. Polling fallback exists.
- Verdict A. Source: https://docs.github.com/en/rest/actions/workflow-runs

### GitHub repos
- Commits, PRs, branch protection, check runs and webhooks are standard REST/webhook features. Not fetched in this pass (docs.github.com intermittently blocked); **unverified here**, but low risk. Verify rate limits (primary limit per token/App installation, secondary limits) before sizing polling.
- Verdict A.

### Vercel
- Webhooks (confirmed, docs updated 2026-09-16): account webhooks require Pro or Enterprise; events include deployment created, succeeded, promoted, rollback, error, cancelled; project, flag, firewall and sandbox events also exist. Payload `{id,type,createdAt,payload,region}`; verify HMAC via `x-vercel-signature`; max 20 custom webhooks per team.
- Deployments API, runtime logs, drains: confirmed to exist via the Vercel MCP tool surface (list_deployments, get_runtime_logs, create_drain, cancel_deployment, request_rollback, promote) but REST doc pages were not read. Drain plan availability **unverified**.
- Verdict A/B (A if Pro). Source: https://vercel.com/docs/webhooks

### Hostinger VPS
- Hostinger describes the API as beta; token generated in account settings. Repo https://github.com/hostinger/api points to developers.hostinger.com and an `openapi.json` (not retrievable in this pass: connection reset).
- Via mirrors of the official MCP tool list (third party: Docker Hub MCP listing, Glama): VPS metrics history (`getMetricsV1`), action list and action details (start/stop/modify history with status), snapshot create/get/delete/restore (create overwrites the existing single snapshot). Start/stop/restart and firewall tools likely exist; **unverified**.
- No push/webhook found: poll. Rate limits **unverified**.
- Note: the staging API also reports its own health; use Hostinger metrics only as supplementary.
- Verdict B (detail unverified). Sources: https://github.com/hostinger/api, https://github.com/hostinger/api-mcp-server, https://www.hostinger.com/support/10840865-what-is-hostinger-api/

### n8n
- Public REST API available on Cloud (Starter, Pro, Enterprise; not free trial) and all self-hosted editions. Auth header `X-N8N-API-KEY` (Bearer and cookie alternatives listed).
- Executions endpoints (list/get/delete/retry) are documented in the generated API reference, which the page fetched did not show: exact paths and retry support **unverified**.
- Live events: workflow-level webhooks and error-trigger workflows are standard n8n features; not verified here.
- Verdict A/B. Sources: https://docs.n8n.io/api/ , https://docs.n8n.io/api/api-reference/

### Docker
- Engine API OpenAPI (v1.47) contains `/events`, `/containers/{id}/logs`, `/containers/{id}/stats`, `/containers/{id}/restart` (verified by path search of the spec). `/events` streams; logs support follow; stats stream.
- Auth: local unix socket / named pipe by filesystem permission; remote needs TLS. Socket access is effectively root: run the collector least-privilege, read-only where possible (a docker-socket-proxy is a common pattern; not verified here).
- Verdict A (on the VPS host). Source: https://docs.docker.com/reference/api/engine/version/v1.47.yaml

### Local terminal / process collection (Windows 11, Linux)
- Not verified against primary docs in this pass; based on well-known mechanisms: PowerShell transcription and script block logging (policy-controlled), PSReadLine history file, shell `PROMPT_COMMAND`/`preexec` hooks, `ps`/`Get-Process` polling, Linux auditd/eBPF (invasive).
- Realistic non-invasive scope: opt-in wrapper that runs an agent command and records command line, exit code, duration, stdout/stderr tails; process-list sampling for named processes only. Redact secrets before storage; never capture keystrokes.
- Verdict C. All of the above **unverified** from primary sources here.

### OpenTelemetry
- OTLP over HTTP/gRPC is the vendor-neutral standard (general knowledge; not re-fetched).
- GenAI semantic conventions: the pages in the main semantic-conventions repo now only say they "have moved" to a dedicated OpenTelemetry GenAI repository. No stability level could be read. **Unverified: assume experimental and attribute names may change.** Agent spans, events, metrics, provider-specific (OpenAI, Anthropic, Bedrock, Azure) and MCP sections appear to exist per the moved-page index.
- Sources: https://opentelemetry.io/docs/specs/semconv/gen-ai/ , https://github.com/open-telemetry/semantic-conventions-genai

### Temporal
- Not fetched (blog URL 404). Trade-off below is from architecture reasoning, not a primary-source quote.

## Ingestion standard recommendation

**Both, with a thin custom envelope.**
1. Canonical internal event: a small custom, versioned event (run_id, source, kind, status, timestamps, idempotency key, redacted payload). This is what the DB stores; it absorbs sources that have no OTLP (GitHub, Vercel, Hostinger, n8n, ChatGPT export).
2. OTLP/HTTP receiver as an additional front door for anything you control (your own agents, wrappers, scripts). Map spans to the internal event; keep GenAI attributes as pass-through attributes, not schema columns, because their stability is unverified.
3. Webhooks (GitHub, Vercel) land via signature-verified endpoints into the same envelope; pollers backfill gaps. Never rely on webhooks alone (delivery is not guaranteed).

## Orchestration engine recommendation

**Postgres-backed queue (pg-boss or graphile-worker), not Temporal**, for a single operator on one VPS.
- Temporal gives durable execution, long-running timers, versioned workflows and rich visibility, but needs a server cluster plus its own persistence and operational upkeep, and imposes deterministic-workflow coding constraints. That is overhead you alone must carry on a single VPS.
- The needed behaviors (retry with backoff, scheduling, dedupe, concurrency limits, dead-letter, recovery after restart) are covered by a Postgres queue that reuses the DB you already run, with transactional enqueue alongside state writes.
- Revisit Temporal only if you get multi-day human-in-the-loop sagas with many compensating steps, or multiple operators/workers across hosts. Keep job handlers idempotent so migration stays possible.
