# 06_Operations — Index

Canonical operations references for running SALIS AUTO in production: the runbook index and on-call model, the release procedure with rollback, monitoring thresholds and incident response, and backup, recovery and business continuity. Used by on-call engineers, DevOps, support leads and incident commanders.

| File | What it covers |
|---|---|
| `01_runbook_index_and_on_call.md` | Operational contract, runbook index (OPS, DB, RB-001 to RB-007, BCP), on-call rotation and escalation, severity levels, health rituals |
| `02_deployment_and_release_procedure.md` | Versioning, pre-release gates, Docker Compose and PaaS rollout steps, post-release verification, rollback, change management |
| `03_monitoring_and_incident_response.md` | Monitoring stack, alert thresholds, logging conventions, incident procedure and templates, graceful degradation, support interface |
| `04_backup_recovery_and_dr.md` | Backup tiers and retention, recovery objectives by scenario, restore procedures, DR runbook library, business continuity plan, drill calendar |

See also: `../03_Architecture/04_deployment_and_infrastructure.md`, `../04_Data/03_database_operations_migrations_backups.md`, `/c/DOCWRITR/DEPLOYMENT.md`, `/c/docs/_WRITING/03_wave1_expansion/theme_12_dr_bcp_tabletop/`
