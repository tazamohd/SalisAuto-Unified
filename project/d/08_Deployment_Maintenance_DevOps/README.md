# 08_Deployment_Maintenance_DevOps — Index

This folder is the operational manual for running SALIS AUTO in production: how changes reach production, how the stack is deployed and restored, how it is observed and how incidents are handled, and the calendar of recurring maintenance and compliance activities. DevOps, on-call engineers, release managers, and the compliance officer use it.

| File | What it covers |
|---|---|
| `01_cicd_pipeline.md` | Branch and review policy, PR gates, nightly jobs, container build, environments, deployment strategy and rollback, DORA metrics, maturity path |
| `02_deployment_runbook.md` | Prerequisites and environment variable names, Docker Compose topology, first-deploy procedure, health checks, migrations, backups and recovery scenarios, PaaS alternatives, operational rules |
| `03_observability_and_incident_response.md` | Metrics, logs, traces, uptime and alert thresholds, service-level objectives by tier, five-phase incident process, communication rules, post-mortem template, ZATCA failure handling |
| `04_maintenance_calendar.md` | Daily to annual maintenance, security, compliance, and release activities with owners and evidence; Saudi seasonal adjustments; retention checkpoints |

See also: [../05_Product_Architecture_and_Design/](../05_Product_Architecture_and_Design/) · [../07_Quality_Assurance_and_Testing/](../07_Quality_Assurance_and_Testing/) · [../09_Security_Compliance_and_Governance/](../09_Security_Compliance_and_Governance/) · [../21_Crisis_Management_and_Business_Continuity/](../21_Crisis_Management_and_Business_Continuity/)
