# 2-Technical Documentation — Index

This folder is the engineering orientation set for SALIS AUTO. It summarises the production architecture, explains how the database and API are organised and read, and gives the deployment procedure for the Docker Compose reference stack and PaaS alternatives. New engineers, integration developers and operators start here, then go to the detailed guides in `/c/DOCWRITR` and the architecture documents in `PROJECT/2`.

| File | What it covers |
|---|---|
| `01_architecture_summary.md` | Stack, repository layout, request lifecycle, multi-tenancy and RBAC, portal shells, scale figures, non-functional targets, known debts |
| `02_database_and_api_reference_guide.md` | Schema and entity domains, migrations, sessions, data conventions, API conventions, catalog by domain, worked examples, security findings |
| `03_deployment_guide.md` | Build image, compose services, first-deploy procedure, environment variable names, health checks, backups, monitoring, PaaS options |

See also:

- `../../2/architecture.md`, `../../2/MASTER_ARCHITECTURE.md`, `../../2/MASTER_RBAC_MATRIX.md` — full architecture and role matrix
- `../../2/SALIS AUTO — Database Yellow Findings Hardening Sprint.md` — schema hardening backlog
- `../../vehicle_data_templates/` — import templates aligned to the registry tables
- `../1-Core Project Documents/03_execution_plan_summary.md` — release gate and DR drill requirements
- `../8-Development and Future Planning/` — technology roadmap
