# 05_Product_Architecture_and_Design — Index

This folder documents how SALIS AUTO is built: the production stack and layering, the design system that keeps 235 screens consistent, and the PostgreSQL data model beneath them. Engineers, designers, architects, and technical reviewers use it as the reference before touching code or evaluating the platform.

| File | What it covers |
|---|---|
| `01_system_architecture.md` | Production stack, repository layout, hybrid router and service layers, four-layer multi-tenant isolation, portal architecture, WebSockets, performance and SLA targets, whitepaper versus shipped architecture, hosting |
| `02_design_system_and_ux.md` | Design System v14.0.0: palette and colour rules, typography and RTL, spacing, 33 base components, seven page archetypes, 18-group navigation, interaction patterns, accessibility, test hooks, documentation coverage |
| `03_data_model.md` | PostgreSQL and Drizzle setup, 13 schema domains, tenancy strategy, core entity graph, keys and indexes, conventions, storage layer, migrations 0001 to 0009, sessions and audit tables |

See also: [../06_Feature_Modules_and_Requirements/](../06_Feature_Modules_and_Requirements/) · [../08_Deployment_Maintenance_DevOps/](../08_Deployment_Maintenance_DevOps/) · [../09_Security_Compliance_and_Governance/](../09_Security_Compliance_and_Governance/) · [../v2_Developer_Pack/](../v2_Developer_Pack/)
