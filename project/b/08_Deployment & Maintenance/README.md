# 08_Deployment & Maintenance — Index

This folder is the operations handbook for running a SALIS AUTO production instance: how the container is built and the Docker Compose stack (Caddy, Express, PostgreSQL, Redis, Uptime Kuma) is brought up, what recurring maintenance looks like, which runbook to follow when an alert fires, and how data is backed up and restored. It is written for DevOps and on-call engineers and for implementation partners hosting a self-managed instance. Environment variables are referenced by name only.

| File | What it covers |
|---|---|
| `01_deployment_guide.md` | Runtime requirements, two-stage image build, compose topology, first-deploy procedure, health endpoints, migrations, release procedure, managed-platform alternatives, custom domains |
| `02_maintenance_schedule_and_runbooks.md` | Operational contract (uptime, latency, RTO, RPO), daily to annual maintenance calendar, alert thresholds, runbooks for app down, readiness failure, rollback, ZATCA failures, error spikes, security events, seasonal notes |
| `03_backup_and_recovery.md` | Backup tiers and retention (10-year ZATCA rule), recovery objectives by scenario, step-by-step restore procedures, drill cadence, incident roles, backup data residency |

See also: `../07_Testing & Quality Assurance/03_qa_checklists_and_release_gates.md` for the gate that precedes every deploy, `../09_Security & Compliance/` for the incident-response and PDPL rules referenced in the runbooks, and `../05_Architecture & Design/` for the system design the stack implements.
