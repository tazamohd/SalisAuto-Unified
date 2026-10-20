# Acceptance Criteria (Template)

| | |
|---|---|
| **Project** | SALIS AUTO — Enterprise Garage Management System (GMS) |
| **Document ID** | `09_QUALITY/ACCEPTANCE_CRITERIA.md` |
| **Owner** | [Assign Owner] |
| **Status** | Draft |
| **Version** | 0.1 |
| **Last Updated** | 2026-09-12 |

---

## Standard Acceptance Criteria

- Feature reads/writes live data through the API (not fixtures) in `VITE_API_BASE_URL` HTTP mode.
- RBAC enforced for all 14 roles as applicable.
- RLS verified: no cross-tenant data leakage.
- Bilingual Arabic/English + RTL verified.
- No secrets committed; CSP-compatible.

## Per-Feature Criteria

Add feature-specific criteria in the relevant workstream doc under `04_WORKSTREAMS/`.

