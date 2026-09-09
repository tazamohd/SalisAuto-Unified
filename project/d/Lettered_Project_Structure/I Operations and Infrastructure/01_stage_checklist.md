# Stage I Checklist — Operations and Infrastructure

| | |
|---|---|
| **Audience** | Head of Operations, DevOps, Finance, Tech Lead |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_stage_worksheet.md`, `../H Product Development/01_stage_checklist.md`, `../../Complete_Project_Business_Development/09_Operations_and_Infrastructure_Setup`, `../../08_Deployment_Maintenance_DevOps` |

## Summary
The operations gate has two halves. The business half checks that revenue, customer, finance, people, IT, and vendor operations each have an owner and a rhythm. The infrastructure half checks that production is deployed behind a single public entry point, migrations gate the rollout, health checks and backups exist, and monitoring keeps alerting while the app is down.

## Entry criteria
- Stage H release train is running and a production-readiness report exists.
- A Head of Operations (or founder acting as one) and a DevOps owner are named.
- Domain and DNS are under company control.

## Deliverables checklist

| # | Deliverable | Owner role | Exit criteria | Evidence required | Gate | Status |
|---|---|---|---|---|---|---|
| I1 | Operations pillar map | Head of Operations | Six pillars each with an owner and a source-of-truth system | Pillar table | Gate | |
| I2 | Revenue operations rhythm | Head of Operations | Invoice run, dunning, AR review, renewal alerts dated | Calendar | Gate | |
| I3 | Support model and SLAs | Head of Customer Success | Tier-based response targets; tier-1/2/3 routing; channels | SLA table | Gate | |
| I4 | Finance operations rhythm | Finance | AR, AP, ZATCA reconciliation, VAT, Zakat, bank reconciliation, cash report cadences | Calendar | Gate | |
| I5 | People and IT operations | Head of Operations | Onboarding kit, off-boarding access revocation, SSO baseline | Checklists | | |
| I6 | Vendor and procurement register | Head of Operations | Cloud, hosting, SMS, payments, agencies with contract dates and review cadence | Register | | |
| I7 | Production topology | DevOps | Single public entry, app not directly exposed, database and cache on private network | Topology diagram | Gate | |
| I8 | Deployment procedure | DevOps | Build, migrate, start order enforced by health conditions; rollback in one command | Runbook | Gate | |
| I9 | Health and readiness endpoints | Tech Lead | Liveness and readiness probes wired to the orchestrator | Endpoint list | Gate | |
| I10 | Backup and restore | DevOps | Daily backup; quarterly restore drill; retention stated | Drill log | Gate | |
| I11 | Monitoring and alerting | DevOps | Uptime monitor independent of the app; alerts mapped to runbooks | Monitor config | Gate | |
| I12 | Secrets and configuration policy | Tech Lead | Environment variables referenced by name; secret file permissions; rotation cadence | Policy page | Gate | |
| I13 | Data residency statement | Compliance Officer | Where customer data lives and that it never leaves the private network unencrypted | Statement | | |

## Exit gate
All Gate rows Done. I8 must show that a failed migration blocks the rollout instead of starting a half-migrated app. I11 must show the monitor has no dependency on the application it watches.

## Sign-off

| Role | Name | Date | Decision |
|---|---|---|---|
| Head of Operations | | | Approve / Revise |
| DevOps | | | |
| Tech Lead | | | |

## Worked example: how SALIS AUTO passed this gate

| Row | What SALIS AUTO recorded |
|---|---|
| I1 | Revenue ops (CRM and billing), customer ops (onboarding, support, health), finance ops (AR/AP, payroll relay, tax, ZATCA), people ops, IT and internal tooling, vendor and procurement |
| I2 | Invoice run on the 1st, dunning on the 5th, AR review on the 7th; renewal alerts at T-90, T-60, T-30, T-7 |
| I3 | Tier-based response: basic tier business hours within 8 hours; mid tier within 4 hours; upper tier 7-day within 2 hours; enterprise 30 minutes for Sev-1; tier-1 handles 80%+ of inbound |
| I4 | B2B invoices cleared in real time, B2C reported within 24 hours, daily ZATCA reconciliation; VAT return by the 25th; annual Zakat; weekly bank reconciliation and cash report |
| I7 | Caddy on 80/443 as the only public entry; Express app on port 5000 with no published ports; Postgres 16 and Redis 7 with no published ports; Uptime Kuma reachable at a status subdomain |
| I8 | Two-stage Node 20 Alpine image; one-shot migrate service must exit 0 before the app starts; startup order postgres healthy, migrate complete, app healthy, caddy up |
| I9 | Health, readiness, and liveness endpoints under the API path; compose probes readiness |
| I10 | Optional daily Postgres backup sidecar enabled by profile; quarterly restore drill on the compliance calendar |
| I12 | Environment names such as `DOMAIN`, `DATABASE_URL`, `POSTGRES_PASSWORD`, `SESSION_SECRET`; production env file kept out of git with restricted permissions |

## Common failure modes
- Database port published "temporarily" for debugging and never closed.
- The image entrypoint calls a migration script that the package manifest does not define, so the container exits at start.
- Uptime monitor depends on the app container and goes silent in the exact outage it should report.

## Open items
- The deployment guide flags that the image calls a migrate script not yet defined in the package manifest; confirm it is added before the next production build `[to confirm]`.
- Confirm backup retention period and off-site copy policy `[to confirm]`.
