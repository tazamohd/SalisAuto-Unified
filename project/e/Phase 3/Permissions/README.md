# Phase 3 / Permissions — Index

This folder defines who can read what in the SALIS AUTO knowledge base. The product has 24 professional roles in four scopes (SYSTEM, GARAGE, BRANCH, FRANCHISE) plus external portal users, and the KB must serve tenant staff, internal SALIS AUTO staff, partners, and the public without leaking operational or contractual detail. Readers: documentation lead, security and compliance officer, platform configurator, and writers deciding an article's class.

| File | What it covers |
|---|---|
| `01_access_model_by_role.md` | The three audience tiers, the role-to-visibility table for all 24 roles and portal users, tenant scoping, plan gating, and enforcement points |
| `02_confidentiality_classes.md` | The five confidentiality classes, the content-type classification table, the sanitisation protocol for moving content between classes, and the periodic audit |

## Decisions recorded here

- Five classes: public, partner, tenant, internal, restricted. Default is internal when uncertain.
- Tenant-class content is visible only inside an authenticated garage session; role tags narrow it further.
- Internal content never shares a repository or site with public content.

See also: `../Platforms/` (how classes are enforced at publish time), `../../Phase 2/Structure/02_metadata_and_tagging_scheme.md` (the `confidentiality` and `roles` fields), `../../../2/MASTER_RBAC_MATRIX.md` (live matrix).
