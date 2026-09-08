# 05_Architecture & Design — Index

This folder explains the design of SALIS AUTO at the level above the code: the solution architecture that maps business capabilities to layers and portals, the design system that governs every screen, and the multi-tenant and security model that protects tenant data. It is written for solutions architects, senior engineers, designers, security reviewers, and technical buyers doing due diligence. The engineering detail behind it lives in `03_Technical Docs`.

| File | What it covers |
|---|---|
| `01_solution_architecture.md` | Capability-to-layer mapping, the logical architecture, integration landscape, the GMS + SP + CRM data flow, real-time and jobs, hosting topology, and the relationship between the live monolith and the planned rebuild architecture. |
| `02_design_system.md` | Design System v14.0.0: palette tokens, typography and RTL, spacing, the 33 base components, seven page archetypes, portal layouts, recurring patterns, command palette, accessibility, test-id conventions, and white-label theming. |
| `03_multi_tenant_and_security_design.md` | Four-layer tenant isolation, RBAC with 24 roles and 2,500+ permissions, authentication and sessions, data and application hardening, audit trail, monitoring and incident response, backups, Saudi compliance controls, and known findings. |

See also: `../03_Technical Docs/` (architecture, API, database, deployment), `../04_Visuals/03_brand_visual_identity.md`, `../09_Security & Compliance/`, `../../2/MASTER_ARCHITECTURE.md` and `../../2/MASTER_RBAC_MATRIX.md`.
