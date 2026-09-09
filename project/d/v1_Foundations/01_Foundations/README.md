# 01_Foundations — Index

This folder is the shared vocabulary for everyone who works on or with SALIS AUTO. It holds three documents that move from the outside in: what the product is and who it serves, how the business is modelled as data, and how users are organised into tenants, roles, and navigation groups. Product managers, onboarding trainers, sales engineers, support staff, and new developers all start here before reading any specialised pack. Nothing in this folder requires reading code.

| File | What it covers |
|---|---|
| `01_foundations_overview.md` | Product identity, brand variants, vision and pillars, scale numbers, portals, target customers, positioning against legacy systems |
| `02_core_concepts_and_domain_model.md` | The Customer → Vehicle → Job Card → Invoice → Payment graph, 13 schema domains, junction tables, identifiers, audit and soft-delete conventions |
| `03_tenancy_roles_and_navigation.md` | Isolation by `garageId` and `branchId`, the 24 roles across 4 scopes, portal users, role groups, permission overrides, the 18 navigation groups and role filtering |

See also: `../../v2_Developer_Pack` (how these concepts appear in code), `../../v3_AI_Layer` (AI features that sit on top of this domain model), `../../01_Introduction_and_Overview`, `../../06_Feature_Modules_and_Requirements`.
