# Stage I Worksheet — Operations and Infrastructure

| | |
|---|---|
| **Audience** | Head of Operations or DevOps recording the operating backbone and production set-up |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_stage_checklist.md`, `../../08_Deployment_Maintenance_DevOps`, `../../v2_Developer_Pack/02_Developer_Pack/03_local_setup_and_conventions.md` |

## Summary
Fill in the pillar owners, operational calendars, support SLAs, production services, health endpoints, and configuration names. SALIS AUTO examples come from the operations plan and the deployment and database guides. Never write secret values into this worksheet; reference environment variables by name only.

## 1. Operations pillars

| Pillar | Your owner and source of truth | SALIS AUTO example |
|---|---|---|
| Revenue operations | | CRM for pipeline; billing system for invoices, payments, MRR |
| Customer operations | | Onboarding playbook, support routing, training, health score |
| Finance operations | | AR/AP, payroll relay, tax, ZATCA, expense control |
| People operations | | ATS for hiring, e-signature for contracts, onboarding kit, off-boarding checklist |
| IT and internal tooling | | Internal SaaS stack, SSO, security baseline |
| Vendor and procurement | | Cloud, hosting, SMS, payments, agencies |

## 2. Revenue and finance calendar

| Activity | Your date | SALIS AUTO example |
|---|---|---|
| Invoice run | | 1st of month |
| Dunning | | 5th; three-step dunning on failed payments |
| AR review | | 7th (operations) and 15th (finance aging review) |
| Renewal alerts | | T-90, T-60, T-30, T-7 days |
| Churn loss codes | | Captured at every cancellation; analysed monthly |
| ZATCA reconciliation | | Daily report; B2B cleared real time; B2C reported within 24 hours |
| VAT return | | Prepared by external accountant by the 25th |
| Bank reconciliation | | Weekly |
| Cash report | | Weekly to founder; monthly to investors |

## 3. Support model

| Tier | Your SLA | SALIS AUTO example |
|---|---|---|
| Basic | | Business hours; response within 8 hours |
| Standard | | Business hours; response within 4 hours |
| Premium | | Seven days; response within 2 hours |
| Enterprise / chain | | Bespoke; 30 minutes for Sev-1 |
| Channels | | In-app chat primary; WhatsApp Business; email; phone fallback |
| Routing | | Tier-1 resolves 80%+; tier-2 customer success; tier-3 engineering; every ticket tagged for voice-of-customer review |
| Contractual uptime | | 99.5% / 99.9% / 99.95% by tier with service credits 5% / 10% / 15% |

## 4. Production topology

| Service | Your choice | Exposure | SALIS AUTO example |
|---|---|---|---|
| Reverse proxy | | | Caddy 2 on 80/443 plus 443/udp; automatic HTTPS; only public entry |
| Application | | | Express on port 5000; no published ports; reached only through the proxy |
| Migration job | | | One-shot service; must exit 0 before the app starts |
| Database | | | Postgres 16; no published ports; data stays on the compose network for KSA residency |
| Cache and queues | | | Redis 7 with append-only persistence; multi-process rate limiting |
| Uptime monitor | | | Uptime Kuma at a status subdomain; no dependency on the app |
| Backup | | | Optional daily Postgres backup sidecar enabled by profile |
| Named volumes | | | pgdata, redisdata, caddy_data, caddy_config, kuma_data |

## 5. Deployment procedure

| Step | Your procedure | SALIS AUTO example |
|---|---|---|
| DNS | | A/AAAA records for the domain and status subdomain before first start, or certificate issuance fails |
| Environment file | | Copy the production example; restrict permissions; keep out of git |
| Bring up | | Compose with the production file and the env file; startup order enforced by health conditions |
| Image | | Two-stage Node 20 Alpine build; Vite client plus bundled server; exposes 5000 |
| Rollback | | Previous image tag redeploy; one command |

## 6. Health and configuration names

| Item | Your entry | SALIS AUTO example |
|---|---|---|
| Health endpoints | | General health, readiness (database), liveness under the API path; root-level variants also exist |
| Required env var names | | `DATABASE_URL`, `SESSION_SECRET`, `POSTGRES_PASSWORD`, `DOMAIN`, `NODE_ENV` |
| Optional env var names | | `SENTRY_DSN`, `VITE_SENTRY_DSN`, `AWS_S3_BUCKET`, `BACKUP_HOUR_UTC` |
| Database driver rule | | Neon serverless when the URL points at Neon, otherwise node-postgres; application code is driver-agnostic |
| Session store | | Sessions table in Postgres, one-week TTL; table must exist before login works |

## 7. Backup, restore, and monitoring

| Item | Your entry | SALIS AUTO example |
|---|---|---|
| Backup cadence | | Daily via sidecar at a configured UTC hour |
| Restore drill | | Quarterly (compliance calendar) |
| Retention | | `[to confirm]` |
| Alert routing | | Uptime Kuma alerts to operations; runbook per alert |
| Error tracking | | Sentry DSN names reserved for server and client |

## Open items
- Migrate script definition in the package manifest `[to confirm]`.
- Backup retention and off-site policy `[to confirm]`.
