# 03_Technical Docs — Index

This folder is the engineering entry point for SALIS AUTO. It condenses the codebase documentation (architecture, database, frontend, endpoint catalogue, deployment guide) into four orientation documents that a new engineer, integrator, or operator can read in an afternoon. Each document points to the deeper source under `/c/DOCWRITR/` for exact route tables and procedures. Environment variables are named but never valued.

| File | What it covers |
|---|---|
| `01_architecture.md` | The production monolith: stack, repository layout, request lifecycle, hybrid router, service and storage layers, portals, real-time, and the relationship to the planned rebuild architecture. |
| `02_api_reference_orientation.md` | Authentication modes, conventions, the nine endpoint domains, representative routes, WebSockets, rate limits, pagination, and how to read any route module. |
| `03_database_reference.md` | PostgreSQL and Drizzle setup, driver selection, schema organisation and domains, core entities, tenancy keys, indexes, migrations, sessions, and conventions. |
| `04_deployment_and_operations.md` | Docker image, the Compose production stack, first deploy, health checks, migrations, backups, monitoring, PaaS alternatives, and operational rules. |

See also: `../05_Architecture & Design/` (solution architecture, design system, multi-tenant and security design), `../08_Deployment & Maintenance/` (runbooks), `../09_Security & Compliance/`, and the source docs at `/c/DOCWRITR/DEPLOYMENT.md`, `DATABASE.md`, `FRONTEND.md`, `ENDPOINTS.md`, and `endpoints/01..09-*.md`.
