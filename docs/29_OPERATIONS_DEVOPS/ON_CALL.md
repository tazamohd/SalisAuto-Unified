**Status:** NORMATIVE — response targets and alert thresholds are [D] proposed, not ratified · **Owner:** Operations architect · **Decision owner:** tazamohd (repository owner) · **Pack:** Batch 12 RC3 (S14-T4)

# On-call

This document covers how an incident in production SALIS AUTO is graded, who answers it and how fast, what wakes them, and what they do in the first 15 minutes and after that. It is written for the hyper-care week in [`GO_LIVE_RUNBOOK.md`](GO_LIVE_RUNBOOK.md) §11 and for steady state afterwards.

Read this first. It describes what the repository provides today:

- **The alert routes are loadable.** MVP-26 (2026-10-27) turned §5 from a table
  into a deployment: the rules are `deploy/monitoring/rules/alerts.yml`, the
  catalogue behind them is code (`server/src/ops/monitoring/catalogue.ts`, which
  a test keeps in step with the file), the routing is
  `deploy/monitoring/alertmanager/alertmanager.yml` and the minimum dashboard
  is `deploy/monitoring/grafana/`. **The sink and the named roster are still
  the operator's** — `deploy/monitoring/oncall-roster.json`, a file on the
  monitoring host, and a receiver pointed at a real address. Until those are
  filled, the drill (`npm run ops:alert-drill`) reports `refused` with the keys
  that would turn paging on, and that is a configuration gap, not a missing
  feature. `deploy/monitoring/README.md` §3 is the checklist.
- **The ratified defect policy grades severity but sets no response times.** `project-control/DEFECTS.json` → `policy.scale` defines P0–P3, ratified 2026-09-25. It says nothing about how fast anyone responds. The targets in §3 are therefore **[D] proposed — owner to ratify**. They are derived from the older SLA and incident-response documents, whose scale is shifted by one (§3.2).
- **No rotation exists, and none is named here.** Roles only. The repository owner is named only where the repository already names him (`tazamohd`, in `SEVERITY_MAPPING.json`, `DEFECTS.json` and the certification report).

Markers: **[H]** is a human action, **[D]** an owner decision, **[D] proposed** a value not yet ratified.

---

## 1. When this applies

From the first production boot (GO_LIVE §6, step 11) onward. Before that there is nothing to be on call for. CI failures, red gates and defects found in development go through `DEFECTS.json` and the release gates, not through this document.

## 2. Severity

### 2.1 The policy — copied from `project-control/DEFECTS.json` (`policy.scale`, ratified 2026-09-25)

| Severity | Definition (verbatim) |
| --- | --- |
| **P0** | Critical. Personal-data exposure or breach, cross-tenant access, authentication bypass, financial or inventory corruption, data loss, or production down. Stop-ship; fix or contain immediately. |
| **P1** | High. A core workflow broken with no workaround, a security weakness that is exploitable but not yet exploited, or a wrong financial or tax figure. Blocks release. |
| **P2** | Medium. Degraded behaviour with a workaround, or a non-core feature broken. Does not block release; scheduled. |
| **P3** | Low. Cosmetic, copy, or minor UX. Backlog. |

The same ledger records every incident's defect as `DEF-NNN`, with `severity`, `status`, `opened`, `title`, `evidence` and `closeWhen`. `project-control/SEVERITY_MAPPING.json` grades the *registers* (BLOCKER→P0, CRITICAL→P1). It does not grade incidents.

### 2.2 Grading production signals — [D] proposed

The policy grades *what is wrong*. The table below applies it to the situations this system can actually produce, so the first responder does not have to interpret the policy at 03:00. Where a row is ambiguous, grade up.

| Situation | Grade | Why (policy clause) |
| --- | --- | --- |
| Any tenant can see another tenant's record. A 200 or a 403 where a 404 is required | P0 | Cross-tenant access |
| `/ready` failing on every instance, or the app unable to sign anyone in | P0 | Production down |
| Restore or migration left `FORCE ROW LEVEL SECURITY` off a tenant table, or the application role able to bypass RLS | P0 | Cross-tenant access, latent |
| Invoice totals, payments or stock movements recorded wrongly | P0 if corrupted at rest, P1 if a wrong figure is displayed but not stored | Financial corruption / wrong financial figure |
| Secret (`JWT_SECRET`, `METRICS_TOKEN`, `ZATCA_KEY_ENCRYPTION_KEY`, provider keys) exposed | P0 | Breach or authentication bypass |
| Invoices cannot be issued, or a payment cannot be recorded at the counter | P1 | Core workflow broken, no workaround |
| ZATCA submission at risk of passing its 24-hour `deadline_at` | P1 | Wrong tax position |
| ZATCA queue retrying with time to spare; Fatoora unreachable | P2 | Degraded with workaround (the queue retries) |
| Card payments (Moyasar) down; counter payments work | P2 | Degraded with workaround |
| SMS, OTP or email provider down; password sign-in works | P2. **P1** if OTP is the only sign-in path for affected users | Degraded / core workflow |
| A single non-core screen broken | P2 | Non-core feature |
| Scheduled backup or off-host copy failed | P1 | Data-loss exposure. The RPO is no longer met |
| Restore drill older than 25 days (RB-12 fails at 30) | P2 | Scheduled |
| Copy, layout or translation issue | P3 | Cosmetic |

---

## 3. Response and resolution targets

### 3.1 Targets — [D] proposed, owner to ratify

| Severity | Acknowledge | First status update | Contain or mitigate | Resolve | Escalate to the next rung if | Post-incident review |
| --- | --- | --- | --- | --- | --- | --- |
| **P0** | 15 min, 24×7 | 30 min, then every 30 min | 1 h | 4 h | Not contained in 1 h, or *any* suspected personal-data exposure (immediately) | Within 48 h, mandatory |
| **P1** | 1 h, 24×7 during hyper-care; business hours after it **[D]** | 1 h, then hourly | 4 h | 8 h | Unresolved after 4 h | Within 5 working days, mandatory |
| **P2** | 4 business hours | Next business day | — | 5 business days | Unresolved after 3 days | Optional, the incident commander decides |
| **P3** | Next business day | — | — | Backlog | — | — |

Business hours: Sunday to Thursday, 09:00–17:00 AST **[D] proposed**.

### 3.1a Service objectives — [D] proposed, owner to ratify

The response times above say how fast a person acts. The **service objectives**
say what the service owes the workshop, and they are proposed separately in
[`docs/30_RELEASE_CERTIFICATION/PILOT_SLO_PROPOSAL.md`](../30_RELEASE_CERTIFICATION/PILOT_SLO_PROPOSAL.md):
an interactive read at p95 ≤ 300 ms, a sign-in at p95 ≤ 800 ms, an aggregate
read at p95 ≤ 500 ms, an error rate ≤ 1 % and an availability of ≥ 99.5 %,
measured per class from the `http_request_duration_seconds` histogram. The
proposal's ratification block is **unsigned**, so until the owner completes
it these numbers are a proposal like the response times above, and the alert
definitions in §5 stay as they are. The latest release-SHA measurement is
`project-control/LOAD_TEST.json`, with the measurement method, the pilot
profile and the gaps that remain in §6 of the proposal.

### 3.2 Where these numbers come from

- **Severity names** come from the ratified DEFECTS policy (§2.1), not from the older documents.
- **Times** come from `docs/system/sla-document.md` §5 (response by tier, resolution and escalation triggers) and `docs/system/incident-response.md` §3 (P1 playbook: 15-minute response, 30-minute updates, post-mortem within 48 h). **Those documents use P1–P4 with P1 = Critical**, one step off the ratified P0–P3. This table maps their P1→P0, P2→P1, P3→P2 and P4→P3. For response, it takes their strictest (Enterprise) column at P0, and their Pro or Basic column below that.
- They are proposed, not adopted, because the SLA document's times are a commercial commitment per tier, and no commercial tier or support contract has been decided. The owner should ratify this table, or replace it, at the go/no-go meeting (GO_LIVE §4.1 G-9) **[D]**.

---

## 4. Escalation ladder

| Rung | Role | Reached by | Owns | Must be pulled in when |
| --- | --- | --- | --- | --- |
| L1 | **On-call engineer** (first responder) | The alert route (§5) | Acknowledge, triage, grade, run the playbook, mitigate within the playbook's authority | Every alert |
| L2 | **Incident commander** (a senior engineer, rotating) | The on-call engineer's page or phone call | Declares P0 and P1, owns the timeline and status updates, calls rollback (GO_LIVE §9), pulls in specialists | Any P0; P1 not mitigated in 1 h; anything L1 is unsure how to grade |
| L3 | **Repository owner — tazamohd** (executive and data controller's representative) | The incident commander, by phone | Decisions only the owner can take **[H]**: a database restore that loses writes, customer-facing statements, the PDPL notification decision (SDAIA, 72-hour clock), the tax adviser's involvement, accepting residual risk, spend | Any P0; any suspected personal-data exposure; any rollback losing accepted writes; any ZATCA rejection or deadline miss |
| L4 | **External parties** | L2 or L3 | The provider's side of the incident | Their component is the cause |

L4 contacts. Each is **[H]** to record in the operating organization's runbook, never in this repository:

| Party | When |
| --- | --- |
| Vercel support | App hosting or DNS on the Vercel side |
| Database and API host (OA-14, **[D]**) | Host, network or managed-database failure |
| Moyasar | Card payments, webhooks |
| Unifonic | SMS and WhatsApp delivery, OTP |
| SMTP relay | Email delivery |
| Object-storage provider | S3 uploads and downloads |
| ZATCA (Fatoora) | Clearance or reporting outages, rejections; via the taxpayer's channel |
| Tax adviser | Any decision about the ICV/PIH chain, rejected documents, or restoring past a cleared invoice |
| Saudi counsel / DPO (OA-20) | Any personal-data incident |

The rota (who holds L1 and L2 each week) and the phone numbers are **[H]** for the operating organization. `RUNBOOK_INDEX.md` §4 records why they do not belong in the repository.

---

## 5. Alert routes

Every condition below uses a metric the API actually emits (`server/src/observability/metrics.ts`) or a check the repository makes possible. **Every threshold is [D] proposed.** Retune them against the latency baseline in the latest `project-control/LOAD_TEST.json` and the first week of real traffic. `up` is the series Prometheus itself writes for each scrape target. The job name `salis-api` follows the scrape config in `BACKUP_RESTORE_DRILL.md` §9.

Facts about the metrics that shape these rules:

- `http_requests_total` and `http_request_duration_seconds` carry labels `method`, `route` (the route **template**, for example `/api/v1/customers/:id`, or `unmatched`) and `status_class` (`2xx` … `5xx`). They carry **no tenant label**, by design.
- Counters are per process and reset on restart, so always use `rate()`. Scrape each instance directly, not through the load balancer.
- `nodejs_eventloop_lag_seconds{quantile="0.5"|"0.99"}` is a percentile **since process start**. It reacts slowly to a fresh spike.
- The histogram buckets are 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5 and 10 s. Thresholds that are not bucket edges are interpolated.
- 401 and 429 are both `4xx`. The metrics cannot tell a wrong password from a lockout. The logs can.

| # | Alert | Condition | Sev | First responder | Runbook |
| --- | --- | --- | --- | --- | --- |
| A-01 | `SalisApiAllDown` | `sum(up{job="salis-api"}) == 0` for 2m | P0 | On-call, then IC | §7.1 |
| A-02 | `SalisApiInstanceDown` | `up{job="salis-api"} == 0` for 5m (others up) | P1 | On-call | §7.1. If `/health` answers 200 but `up` is 0, the scrape token is wrong: `/metrics` answers 404 to a bad token. Downgrade to P3 |
| A-03 | `SalisNotReady` | External uptime check: `GET https://api.salisauto.app/ready` non-200 on 2 consecutive 1-minute checks. Not a metric; GO_LIVE P-23 | P0 | On-call, then IC | §7.1; [database-failover.md](../system/runbooks/database-failover.md) |
| A-04 | `Salis5xxRatioHigh` | `sum(rate(http_requests_total{job="salis-api",status_class="5xx"}[5m])) / sum(rate(http_requests_total{job="salis-api"}[5m])) > 0.05` for 5m | P1 | On-call | §7.1, §7.4; [deployment-rollback.md](../system/runbooks/deployment-rollback.md) if it started with a deploy |
| A-05 | `Salis5xxRatioCritical` | Same expression `> 0.20` for 5m | P0 | On-call, then IC | As A-04 |
| A-06 | `SalisProviderRoute5xx` | `sum by (route) (rate(http_requests_total{status_class="5xx",route=~"/api/v1/(invoices/:id/checkout\|webhooks/payments/moyasar/:workshop/:account\|webhooks/messaging/unifonic\|auth/request-otp)"}[10m])) > 0` for 10m | P2. P1 if it is the Moyasar webhook | On-call | §7.4 |
| A-07 | `SalisLatencyP95High` | `histogram_quantile(0.95, sum by (le) (rate(http_request_duration_seconds_bucket{job="salis-api",route!="unmatched"}[5m]))) > 1` for 10m | P2 | On-call | §7.1; [performance-degradation.md](../system/runbooks/performance-degradation.md) |
| A-08 | `SalisLatencyP95Critical` | Same expression `> 2.5` for 10m | P1 | On-call | As A-07. Check database connections (§7.1) first |
| A-09 | `SalisRestartLoop` | `changes(process_start_time_seconds{job="salis-api"}[15m]) > 2` | P1 | On-call | §7.2 if it follows a deploy, otherwise §7.1. Read the boot error. A refusal names its variable |
| A-10 | `SalisEventLoopLag` | `nodejs_eventloop_lag_seconds{job="salis-api",quantile="0.99"} > 0.5` for 15m | P2 | On-call | [performance-degradation.md](../system/runbooks/performance-degradation.md) |
| A-11 | `SalisMemoryHigh` | `process_resident_memory_bytes{job="salis-api"} > 0.85 * <instance memory limit>` for 15m | P2 | On-call | Look for a steady climb in `nodejs_heap_size_used_bytes`, which suggests a leak. Restart one instance at a time |
| A-12 | `SalisLoginFailureStorm` | `sum(rate(http_requests_total{route="/api/v1/auth/login",status_class="4xx"}[5m])) * 60 > 30` for 10m | P2. P1 if customers report they cannot sign in | On-call | §7.5 |
| A-13 | `SalisZatcaDrainFailed` | The API logs `zatca drain failed for a tenant`, `zatca drain pass crashed` or `zatca drain not started: ZATCA is not configured`. The API drains the queue itself shortly after start and every five minutes (`server/src/jobs/zatca-drain.ts`). Watched by a log alert, not a metric | P1 | On-call | §7.3 |
| A-14 | `SalisZatcaDeadlineRisk` | A 15-minute SQL check on the admin connection (§7.3) finds any `pending` submission with `deadline_at < now() + interval '6 hours'`. The workshop is told by the app itself, once at that point and once past the limit (`server/src/jobs/zatca-warnings.ts`); that inbox message does not reach on-call | P1. **P0 escalation to L3** once any row is past `deadline_at` | On-call, then IC | §7.3 |
| A-15 | `SalisZatcaCsidExpiring` | A daily SQL check finds `zatca_egs_units.certificate_expires_at < now() + interval '30 days'` for a live unit. The workshop gets one inbox warning from the app (`server/src/jobs/zatca-warnings.ts`); it does not reach on-call | P2 | On-call | [certificate-renewal.md](../system/runbooks/certificate-renewal.md). The renewal flow is not built: escalate to L3 |
| A-16 | `SalisDbConnectionsHigh` | The database's active connections for the application role ≥ 90% of (instances × `DATABASE_POOL_MAX`), or the server ≥ 90% of `max_connections`. Needs a database exporter or a SQL check, **[D] tooling**. The API exports no pool gauge | P1 | On-call | §7.1 |
| A-17 | `SalisBackupFailed` | The scheduled backup or off-host copy (GO_LIVE E-05) did not complete in its window, or the newest off-host dump is older than its interval plus 1 h | P1 | On-call | §7.6 |
| A-18 | `SalisDrillStale` | `ranAt` in `project-control/BACKUP_RESTORE_DRILL.json` older than 25 days. RB-12 fails at 30 | P2 | On-call, then whoever owns the drill | §9 |
| A-19 | `SalisDiskLow` | Free space on the volumes holding `DEPLOY_BACKUP_DIR`, `MEDIA_STORAGE_DIR`/`DOCUMENT_STORAGE_DIR` and the database < 15%. Needs a host exporter, **[D] tooling**; not emitted by the API | P1 | On-call | §7.6 |

**Routing.** P0 and P1 page the on-call phone and post to the incident channel. P2 posts to the incident channel and opens a ticket for the next business hours. P3 opens a ticket only. The notification target is **[H]** (GO_LIVE P-23). During hyper-care, also send P2 to the phone **[D] proposed**.

**How the routes reach a person (MVP-26).** The rules above are deployed by
`deploy/monitoring/`. Each carries a `class` label and a `responder` **rung**;
the rung becomes a *name* through the operator's roster
(`deploy/monitoring/oncall-roster.json`), and the Alertmanager receiver
delivers it. Two rules watch the alerting path itself, so a failure to reach
anyone is never mistaken for a failure to detect: `SalisMetricsScrapeAbsent`
(the scrape target is gone - set `METRICS_TOKEN`) and
`SalisPagingDeliveryFailing` (the notification was refused). The drill
(`npm run ops:alert-drill -- --class <class> --roster <file>`) proves the
whole path end to end and records the responder it reached.

---

## 6. First 15 minutes

1. **Acknowledge** the alert, so the route stops escalating. Note the time: the response clock starts at the alert, not at the acknowledgement (`sla-document.md` §5.3).
2. **Look before acting.** Probe it yourself:
   ```bash
   curl -sS https://api.salisauto.app/health
   curl -sS https://api.salisauto.app/ready
   ```
   `/health` OK with `/ready` at 503 means the process is up and the database is not (§7.1). Neither answering means the process, host or DNS is the problem.
3. **Was there a change?** Check the last deploy in the cutover or deploy log, the last Vercel deployment, the last `db:migrate:deploy` output, and any provider configuration change. No probe reports which build is running (`OBSERVABILITY.md` §1), so the deploy log is the answer.
4. **Grade it** with §2.2, and post in the incident channel: `SEV Pn — <one-line symptom> — <your name/role> investigating`. If in doubt, grade up.
5. **Is personal data or another tenant involved?** If at all possible, it is P0. Page L2 and L3 now. Preserve the logs and the audit rows, change nothing you do not have to, and follow [security-breach-response.md](../system/runbooks/security-breach-response.md).
6. **Find the request.** Customer reports carry a request id: every error envelope has `requestId`, and the 500 message asks the user to quote it. Search the logs for it, then `audit_log.request_id` for the mutation it caused. Query strings are stripped from logs by design.
7. **Mitigate within the playbook** (§7). If the problem started with a deploy and the cause is not obvious, roll back (GO_LIVE §9) rather than debugging live.
8. **P0 and P1:** page the incident commander if the alert route has not already done so. The IC posts the first customer-facing status at 30 minutes (P0) or 60 minutes (P1), using the GO_LIVE §10.2 notice 5 template in Arabic and English.
9. **Open the DEF entry** in `project-control/DEFECTS.json` as soon as the cause is not trivially external. The incident's write-up hangs off it.

---

## 7. Playbooks

### 7.1 Database connection exhaustion, or a database that will not answer

**Signals:** A-03 or A-16. A-07 and A-08 latency rising on *all* routes at once. 5xx with database errors in the logs. `/ready` may **still pass**, because it runs one `select 1` and tests connectivity, not capacity (`OBSERVABILITY.md` §1).

1. Count connections by role and state (admin connection):
   ```sql
   select usename, state, count(*) from pg_stat_activity group by 1, 2 order by 3 desc;
   select pid, usename, state, now() - xact_start as xact_age, left(query, 80)
     from pg_stat_activity where state like 'idle in transaction%' order by xact_age desc limit 20;
   ```
2. Check the budget. Each API process opens up to `DATABASE_POOL_MAX` connections (default 10). Add one admin connection and two application connections while `zatca:drain` is being run by hand, the backup role's `pg_dump`, and any `psql` session. The total must stay below `max_connections` with a reserve.
3. Mitigate in this order:
   - (a) terminate long `idle in transaction` sessions with `select pg_terminate_backend(<pid>)`, recording each pid;
   - (b) if a deploy added instances, scale back;
   - (c) lower `DATABASE_POOL_MAX` per instance and restart one instance at a time;
   - (d) raise `max_connections` on the database host, which is host-specific and usually needs a database restart (**[H]** approval during business hours).
4. Never point a backup or the drill through a transaction-pooling PgBouncer. The snapshot export breaks (`BACKUP_RESTORE_DRILL.md` §3).
5. If the database itself is down, go to [database-failover.md](../system/runbooks/database-failover.md). If data may be lost, stop writes before repairing (`DISASTER_RECOVERY.md` §3, step 3).

### 7.2 Migration failure on deploy

**Signals:** `npm run db:migrate:deploy` exits non-zero, or A-09 fires right after a deploy.

1. **Read which step failed.** The script stops at the first failure, in this order:

   | Message | Meaning | Action |
   | --- | --- | --- |
   | `refuses to run without DATABASE_ADMIN_URL` / `are the same role` / `never resets` / `unknown argument` | Refused before connecting. Nothing changed | Fix the environment or the command, then re-run |
   | `Invalid environment: …`, `JWT_SECRET …`, `PUBLIC_LEAD_ORG_ID …` | Environment validation. Nothing changed | Fix the value |
   | `another deploy-migrate is running (advisory lock held)` | A concurrent run | Find it. Never run two at once |
   | `… neither superuser nor BYPASSRLS` | The backup role cannot read every row under FORCE RLS. Nothing changed | Use the backup role from `BACKUP_RESTORE_DRILL.md` §2. **Never** add `--enable-row-security`: it produces a silently partial dump |
   | `PG_BIN=… has no executable` / `pg_dump N is older than …` / `newer than …` | Client version skew. Nothing changed | Point `PG_BIN` at the server's major version |
   | `migration FAILED. The pre-migration backup is <file>` | `runMigrations()` threw | Step 2 below |
   | `post-migration verification failed: …` | The schema migrated, but the journal, FORCE RLS or the isolation probe failed | **P0** if FORCE RLS or the isolation probe failed. Step 3 below |

2. **Migration threw.** The API is still stopped (GO_LIVE §6, step 7). Decide with the IC:
   - (a) the failure is environmental, such as a lock timeout: fix it and re-run, which takes a fresh backup first;
   - (b) otherwise, restore the printed backup with the printed `pg_restore` command (GO_LIVE §9.3), redeploy the previous commit and reopen.
   **Do not assume a failed run rolled itself back.** Compare `drizzle.__drizzle_migrations` with `server/drizzle/meta/_journal.json` to see exactly what was applied.
3. **Verification failed.** Keep the API stopped. If `tenant tables without FORCE ROW LEVEL SECURITY` or `isolation probe` appears, treat it as P0 cross-tenant exposure. Do not start the API on that schema. Restore (GO_LIVE §9.3), or fix forward with a migration that restores `FORCE`, reviewed by the database guard.
4. Copy the backup off-host before doing anything destructive.

### 7.3 ZATCA clearance and reporting backlog

**Signals:** A-13 or A-14. Invoices stuck at `pending_clearance`. Customers unable to share B2B invoices (standard invoices are not shareable until cleared).

How the queue works (`ZATCA_PHASE2_DESIGN.md` §10.2):

- Every signed document gets a `zatca_submissions` row in the same transaction.
- Retryable answers (network failure, timeout, 401/403, 429, 5xx) stay `pending`, with backoff of 30 s, 1 min, 2 min … capped at 1 h.
- Each row is leased with a compare-and-set on `next_attempt_at`.
- An in-process per-organization timer retries. A worker in the API (`server/src/jobs/zatca-drain.ts`) does the same for every organization, ten seconds after start and then every five minutes, so a restart loses nothing and no cron entry is needed. It starts only when ZATCA is configured.
- `npm run zatca:drain` runs the same pass by hand.
- Simplified documents must be reported within 24 hours. `deadline_at` is on the row.

1. **Size it** (admin connection, platform scope, the same pattern `zatca-drain.ts` uses; read-only):
   ```sql
   begin;
   select set_config('app.scope', 'platform', true);
   select org_id, count(*) as pending,
          min(deadline_at) as earliest_deadline,
          max(attempts) as max_attempts,
          mode() within group (order by last_http_status) as common_status
     from zatca_submissions where status = 'pending'
     group by org_id order by earliest_deadline;
   commit;
   ```
   Per organization, without platform scope: `GET /api/v1/zatca/status` (`queue` counts) and `GET /api/v1/zatca/submissions`.
2. **Classify by `last_http_status` and `last_error`:**
   - **5xx, timeouts or network errors on all organizations:** Fatoora is down or unreachable. Check `ZATCA_API_BASE` reachability from the API host. The queue will catch up by itself, so it is P2 while deadlines are distant.
   - **401/403 on one organization:** that organization's CSID is invalid, revoked or expired (A-15). Re-onboarding needs that organization's admin and a new portal OTP **[H]**.
   - **429:** throttled by ZATCA. Leave the backoff alone.
   - **A `zatca drain failed for a tenant` log line (or a manual drain printing `org(s) failed`)** with an error such as a KEK that no longer opens the key: check that `ZATCA_KEY_ENCRYPTION_KEY` was not changed. A changed or lost KEK means every organization re-onboards (`ZATCA_PHASE2_DESIGN.md` §7). Restore the previous KEK from the secret manager.
3. **Do not wait for the next pass once the cause is fixed.** The API picks due rows up within five minutes by itself. To go sooner, run `npm run zatca:drain` by hand on the API host, or have an organization admin call `POST /api/v1/zatca/submissions/drain` (`invoices:e`). Watch the output lines: `outcome`/`status` per submission, then `drained N organization(s); M submission(s) left for retry; K org(s) failed`.
4. **Rejections** (`400 NOT_CLEARED/NOT_REPORTED` → `rejected`) are final, not backlog. The document keeps its ICV, and the chain continues (`ZATCA_PHASE2_DESIGN.md` §12 item 6, pending the tax adviser). Escalate to L3 and the tax adviser. Never edit a settled submission: a trigger refuses it.
5. **Deadline passed** on any row: P0 escalation to L3 **[H]**, for the owner and tax adviser to decide on disclosure.

### 7.4 Provider outage → 503

**Signals:** A-06. Users report "service unavailable" on one feature. `GET /api/v1/diagnostics/integrations` shows a provider unconfigured or failing.

This behaviour is designed in (`PROVIDERS.md` §1):

- an unconfigured provider answers **503** `external_dependency_unavailable`, naming the missing keys;
- a provider that fails at runtime (timeout, refusal, bad credentials) also answers 503 with our request id, and the provider's error body goes to the server log only;
- a live selector never falls back to mock.

1. **Configured or failing?** Read `GET /api/v1/diagnostics/integrations` (and `GET /api/v1/auth/providers` for auth factors). Missing keys mean a configuration change or a lost secret: restore it from the secret store and restart. Configured but failing means the provider's side; check their status page, then L4.
2. **What still works:**
   - **Moyasar down:** counter payments (`POST /invoices/:id/payments`) still work. Tell staff to take payment at the counter. A gateway payment stuck `initiated` reconciles on the next webhook or `confirm`. A refund stuck in `processing` is never auto-retried, because Moyasar may already have paid it: reconcile against the dashboard first.
   - **Unifonic down:** password sign-in works. OTP-only flows (customer self-registration codes, estimate-approval OTP) fail with 503.
   - **SMTP down:** invites and resets fail with 503. Existing sessions are unaffected.
   - **S3 down:** uploads fail. Nothing falls back to local disk.
3. **Never "fix" an outage** by switching a production selector to `mock`. It fabricates success (`mock: true`) and records nothing real.
4. **Webhook signature failures** after a secret rotation: the provider dashboard disagrees with the workshop's saved Moyasar webhook secret (Integration Center) or with `MESSAGING_WEBHOOK_SECRET`. Fix the pair. Redelivered events are idempotent by event id (`webhook_events`).

### 7.5 Login throttle storms

**Signals:** A-12, or users reporting "too many attempts" with a `Retry-After`.

How the throttling works (`server/src/auth/config.ts`, `server/src/auth/service.ts`):

- **Per-route limits** on unauthenticated endpoints: `LOGIN_RATE_LIMIT_PER_MINUTE` (default 10) and `AUTH_RATE_LIMIT_PER_MINUTE` (default 20). They are keyed by IP before sign-in.
- **Brute-force lockout** in the `login_throttle` table, shared by every API instance: after `LOGIN_MAX_ATTEMPTS` failures (default 8), the account is locked for `LOGIN_LOCKOUT_SECONDS` (default 300). The window is at least 900 s.
- A lockout answers **429** `rate_limited` with `retry-after`. A wrong password answers 401.

1. **Attack or misconfiguration?** Search the logs for `/auth/login` 429s and 401s (request `ip` is logged, the body is redacted).
   - **Many IPs against many accounts:** credential stuffing. Treat as P1 security. Rate-limit at the edge or WAF, **[D] tooling**.
   - **One IP that is your proxy:** `TRUST_PROXY` is wrong, so every user shares the proxy's address and its bucket. Set `TRUST_PROXY` to the proxy's addresses or CIDRs (a hop count is refused at boot), then restart. This is the most likely cause of a storm on day 1.
   - **One account:** a user, or a script with a stale password.
2. **Do not raise the limits or shorten the lockout to make a storm go away.** The lockout is designed to deny an attacker for at most `LOGIN_LOCKOUT_SECONDS`. A locked-out legitimate user waits it out, or an admin resets their password.
3. If accounts were actually compromised, follow [security-breach-response.md](../system/runbooks/security-breach-response.md) (P0).

### 7.6 Disk or backup failure

**Signals:** A-17, A-19, or `db:migrate:deploy` failing at the backup step.

1. **Disk.** Find the consumer: `DEPLOY_BACKUP_DIR` (`<db>-pre-migrate-*.dump`, never pruned by the repository), the media and document directories, logs, the database volume.
   - Move old pre-migrate dumps off-host, after confirming the off-host copy and its checksum. Keep at least the dump from the most recent deploy until the next successful deploy and drill (`BACKUP_RESTORE_DRILL.md` §7).
   - **Never delete files under the media or document directories to free space.** They are customer evidence.
2. **Backup failed.** RPO is no longer met: P1. Re-run the backup now. If the failure is the dump role (`neither superuser nor BYPASSRLS`), restore the backup role's attributes. Do not substitute `--enable-row-security` (§7.2 table).
3. **Prove the next good backup restores.** Run the drill against it (`cd server && npm run ops:restore-drill`, with `DRILL_SOURCE_URL` pointing at the restored copy or production). Commit the record through a PR if it is the monthly production drill.
4. Dump files are `0600` and hold password hashes and personal data. A dump found anywhere readable, or copied anywhere unapproved, is a P0 data incident (compare DEF-001, `docs/19_SECURITY/INCIDENT_2026-09-25_PUBLIC_DB_DUMP.md`).

---

## 8. Post-incident review

Mandatory for P0 and P1 (§3.1). Blameless. Filed with the `DEF-NNN` entry it belongs to: the DEF's `evidence` points at the review, and its `closeWhen` is the observable fix. Every fixed defect gets a regression test (`DISASTER_RECOVERY.md` §3, step 8).

```text
Post-incident review — DEF-___ — <title>
Severity (policy P0–P3): __      Graded by: ______ (role)   Regraded? __ → __ because ______
Detected:     ____-__-__ __:__ AST   by: alert A-__ / customer / staff
Acknowledged: __:__   Mitigated: __:__   Resolved: __:__   (targets: ON_CALL §3.1)
Customer impact: tenants affected (count only — no tenant names in shared docs) __, duration __,
                 money or tax documents affected __, personal data involved yes/no
Timeline (AST, with request ids where relevant):
  __:__ ...
Root cause:
Why detection took as long as it did:
What went well:
What went badly:
Actions (each one a DEF entry, a test, or a doc change — with an owner role and a date):
  1. ...
Notifications made: customers (template used) __  SDAIA __ (72-hour clock, data controller [H])  ZATCA/tax adviser __
Runbook or alert changes needed in ON_CALL.md / GO_LIVE_RUNBOOK.md:
Reviewed by: incident commander ______  repository owner ______ [H]
```

---

## 9. Restore-drill schedule

| Cadence | What | Source |
| --- | --- | --- |
| Every push and PR | Drill against a freshly migrated and seeded CI database (job *Backup and restore drill*). Proves the tooling. The record is uploaded as an artifact and never committed | `BACKUP_RESTORE_DRILL.md` §5 |
| **At least every 30 days** | Drill against **production**, or a production-restored staging copy, with the record committed through a PR. RB-12 fails when the record is older than 30 days. A-18 warns at 25 | `BACKUP_RESTORE_DRILL.md` §5; `project-control/release-gates.mjs` |
| After any change to backup tooling, roles or the PostgreSQL major version | The same production drill | `BACKUP_RESTORE_DRILL.md` §5 |
| **Quarterly (scheduled)** | A **scaled** drill: `.github/workflows/restore-drill-quarterly.yml` runs at 03:17 UTC on 1 January, April, July and October (and on manual dispatch). It grows a dedicated database to the RC3 sizing with `scale-drill-dataset.ts`, drills it, and keeps the record — `evidence.timings` (dump, restore, verify) and the size drilled — as a 400-day artifact. Compare it with the RTO and RPO targets (4 h, 1 h; [D] proposed) and with the previous quarter. Production-copy timing still comes from the monthly drill above | `restore-drill-quarterly.yml`; PARALLEL_TRACKS H.13 V14 |
| During hyper-care | One production drill before exit | GO_LIVE §11.4 item 5 |

The monthly cadence is stricter than quarterly and is the one the release gate enforces. The quarterly drill adds scale and timing. It does not replace the monthly one.

---

## 10. Related documents

| Document | Relationship |
| --- | --- |
| [`GO_LIVE_RUNBOOK.md`](GO_LIVE_RUNBOOK.md) | Cutover, rollback for each component, comms templates and the hyper-care week this rota covers |
| [`BACKUP_RESTORE_DRILL.md`](BACKUP_RESTORE_DRILL.md) | `db:migrate:deploy`, the drill, restore, and the `/metrics` endpoint |
| [`OBSERVABILITY.md`](OBSERVABILITY.md) | Probes, logs, request ids and the audit trail. Its §4 "metrics absent" row predates `server/src/observability/`; §4 was corrected on 2026-10-27 (MVP-26) to say what is present, what is off and what is the operator's |
| [`RUNBOOK_INDEX.md`](RUNBOOK_INDEX.md) | The six incident runbooks in `docs/system/runbooks/` that §5 and §7 link to, and their known drift |
| [`incident-response.md`](../system/incident-response.md) and [`sla-document.md`](../system/sla-document.md) | The source of the proposed times in §3 (on the older P1–P4 scale) |
| [`PROVIDERS.md`](../17_API_INTEGRATION/PROVIDERS.md) | The 503 behaviour of each provider and its keys |
| [`ZATCA_PHASE2_DESIGN.md`](../26_LEGAL_COMPLIANCE/ZATCA_PHASE2_DESIGN.md) | The submission queue, onboarding, known gaps (no certificate renewal) |
| [`TENANT_ISOLATION.md`](../19_SECURITY/TENANT_ISOLATION.md) | Why a cross-tenant 403 or 200 is P0 |
