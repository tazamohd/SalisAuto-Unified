# Monitoring deployment (MVP-26 · C050)

The **minimum** monitoring deployment for SALIS AUTO: the API's own metrics,
the two external probes, the alert rules that implement
`docs/29_OPERATIONS_DEVOPS/ON_CALL.md` §5, a dashboard, and a path from a
controlled failure to a **named** responder.

It is a *deployment*, not a feature: the repository ships the configuration,
the alert catalogue, the drill and the honest posture read. The parts that
need a human — the sink, the credentials, the roster, the rota — are the
operator's, and this file says exactly which ones and how.

---

## 1. What is in this directory

| File | What it is | Who fills it in |
| --- | --- | --- |
| `prometheus.yml` | Scrape configuration: the API, the two external probes, the host exporter, Alertmanager and Prometheus themselves | The operator (target domain, token path) |
| `rules/alerts.yml` | The alert rules, one per catalogue entry | Nobody — it is generated from the catalogue and cross-checked by a test |
| `alertmanager/alertmanager.yml` | The routing and the sink | **The operator** (receivers, escalation) |
| `grafana/` | The datasource, the dashboard provisioning and the dashboard | Nobody |
| `oncall-roster.example.json` | The roster **template** | **The operator** (the real people) |
| `docker-compose.monitoring.yml` | The overlay that starts the stack | The operator (paths, Grafana password) |

The alert rules and the roster are the two halves of one thing: the rules say
*which* surface failed, the roster says *who* answers it. `npm run
ops:alert-drill -- --check-routing` proves the two agree before any real
incident needs them to.

## 2. Bring-up

```bash
# 1. The secrets directory: the API's METRICS_TOKEN, in a file, mode 0400.
sudo install -d -m 0750 /opt/salis/monitoring/secrets
sudo install -m 0400 /dev/null /opt/salis/monitoring/secrets/salis-metrics-token
sudo sh -c 'printf %s "$METRICS_TOKEN" > /opt/salis/monitoring/secrets/salis-metrics-token'
# The file holds the raw token. No "Bearer " prefix.

# 2. The directory the backup check writes its Prometheus textfile into.
sudo install -d -m 0755 /opt/salis/monitoring/textfile

# 3. Start the stack (it joins the staging project's network).
export MONITORING_SECRETS_DIR=/opt/salis/monitoring/secrets
export MONITORING_TEXTFILE_DIR=/opt/salis/monitoring/textfile
export GRAFANA_ADMIN_PASSWORD='<the operator's password>'
docker compose --env-file /opt/salis/staging/.env \
  -f deploy/stack/docker-compose.yml \
  -f deploy/monitoring/docker-compose.monitoring.yml \
  --profile monitoring up -d
```

Then, from the API host, prove the scrape works before trusting anything
downstream of it:

```bash
curl -sS -H "Authorization: Bearer $METRICS_TOKEN" http://api:3001/metrics | head
```

If that answers `404`, the token is wrong or unset — **not** that the metrics
code is missing. The metrics endpoint ships in every build and answers 404 to
a missing or wrong token on purpose, so that its existence is not disclosed
(`server/src/observability/plugin.ts`). `GET /diagnostics/observability` says
the same thing from the inside: `metrics.codePresent` is always true and
`metrics.enabled` says whether this deployment turned it on.

## 3. The operator's checklist — the four things only a human can do

| # | What | Where | Consequence if skipped |
| --- | --- | --- | --- |
| 1 | Set `METRICS_TOKEN` on the API **and** write it to the secrets file | API env + `$MONITORING_SECRETS_DIR/salis-metrics-token` | No scrape: `SalisMetricsScrapeAbsent` fires and every other rule stays silent |
| 2 | Replace the placeholder receivers with the real responders' addresses | `alertmanager/alertmanager.yml` | Alerts fire and go to `example.invalid` — the classic silent failure. `SalisPagingDeliveryFailing` catches a *failing* sink, not a placeholder one, so the drill is the proof |
| 3 | Fill the roster with the named primary and secondary for all seven classes | `oncall-roster.json` (copy of the example) | The drill refuses to run: placeholders are rejected |
| 4 | Point the blackbox targets at this deployment's public API domain | `prometheus.yml` | The external readiness check probes somebody else's API |

**The named responder is a person, and this repository does not hold names.**
ON_CALL §4 puts the rota and the contact details with the operating
organisation. The roster file lives on the monitoring host and is **not**
committed. The example file ships with placeholders that the loader refuses,
so it can never be mistaken for a working roster.

## 4. The drill — a controlled failure that reaches the named responder

```bash
cd server

# Does every class resolve to a named person? No message is sent.
npm run ops:alert-drill -- --check-routing --roster ../deploy/monitoring/oncall-roster.json

# The controlled failure: page the named responder for one class.
npm run ops:alert-drill -- --class db --roster ../deploy/monitoring/oncall-roster.json

# Escalate to the secondary responder instead.
npm run ops:alert-drill -- --class db --escalate --roster ../deploy/monitoring/oncall-roster.json

# Resolve without sending (a rehearsal of the routing).
npm run ops:alert-drill -- --class db --dry --roster ../deploy/monitoring/oncall-roster.json
```

The drill takes an alert from the same catalogue the posture endpoint serves,
resolves the named responder for that class, and pages them over the
deployment's real email transport. The page is marked `[DRILL]` in its
subject, so a rehearsal can never be read as an incident.

Its outcome is honest in every case:

| Outcome | What it means | Exit code |
| --- | --- | --- |
| `delivered`, `mock: false` | The named responder was paged over SMTP | 0 |
| `delivered`, `mock: true` | The routing was proven against the mock transport; **no mailbox was reached** | 0 |
| `refused` | Paging is not configured; the record names the keys that would turn it on | 1 |
| `failed` | The transport is configured and the relay refused the message | 1 |

A `refused` drill is **not** a pass, and it is not a missing feature: the
alerting *code* is in every build, and what is missing is the operator's
transport. That is the difference this whole task exists to make visible.

The record is written to `project-control/MONITORING_ALERT_DRILL.json` by
default. It carries the responder's name and address as the roster gave them:
committing it is the owner's decision, like the restore-drill record.

## 5. Diagnosing with what is logged

The logs are JSON on stdout, already redacted at the serialiser: the
authorization header, cookies, passwords, one-time codes and tokens never
reach a line, and query strings are stripped entirely. What a responder has
to work with:

- **`x-request-id`** — on every response, in every error envelope, and on the
  audit row for the mutation. It is the correlation key between what a user
  saw, what the log recorded and what changed in the database.
- **The error `code`** — the envelope's stable taxonomy (`not_found`,
  `rate_limited`, `external_dependency_unavailable`, …) separates error
  *classes* in the log.
- **The metrics** — the request rate, the latency and the status class per
  route template. No tenant, user or organization id is in a label, by
  design: a scrape is an operations credential, not a tenant one.

The request log carries no query string, so a slow list request cannot be
reproduced from the log line alone — the request id is the handle instead.

## 6. What this stack does not do

- It does not archive: Prometheus keeps 15 days and nothing more. The audit
  log is the record of what changed, not this.
- It does not page by SMS or phone. The sink is email, on the operator's
  relay.
- It does not replace the restore drill (`npm run ops:restore-drill`), the
  log alert on the API's ZATCA drain, the ZATCA deadline SQL check or the disk check:
  those have no metric to fire on and are named in ON_CALL §5 as
  operator-side. The alert catalogue in `server/src/ops/monitoring/catalogue.ts`
  says which is which.
- It does not watch the app's frontend. There is no RUM and no error tracker.

## 7. Related documents

| Document | Relationship |
| --- | --- |
| `docs/29_OPERATIONS_DEVOPS/ON_CALL.md` | The alert catalogue this implements (§5), the rungs (§4) and the playbooks (§7) |
| `docs/29_OPERATIONS_DEVOPS/OBSERVABILITY.md` | What the API can be observed with, and the correction of its stale "metrics absent" row |
| `docs/29_OPERATIONS_DEVOPS/BACKUP_RESTORE_DRILL.md` | The `/metrics` endpoint and the backup textfile this stack reads (§9) |
| `server/src/ops/monitoring/catalogue.ts` | The alert catalogue in code — the source the rules file is checked against |
| `server/src/ops/monitoring/oncall.ts` | The roster loader and the routing proof |
| `server/src/ops/monitoring/paging.ts` | The page, over the deployment's SMTP sender |
