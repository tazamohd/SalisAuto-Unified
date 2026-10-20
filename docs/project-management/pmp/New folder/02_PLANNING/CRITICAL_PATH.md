# Critical Path

| | |
|---|---|
| **Project** | SALIS AUTO — Enterprise Garage Management System (GMS) |
| **Document ID** | `02_PLANNING/CRITICAL_PATH.md` |
| **Owner** | [Assign Owner] |
| **Status** | Draft |
| **Version** | 0.1 |
| **Last Updated** | 2026-09-12 |

---

## Current Critical Path (Draft)

1. Wire all 9 shells to live data (`VITE_API_BASE_URL` HTTP mode) — currently the hardest blocker to production readiness.
2. Rotate/confirm rotation of exposed GitHub PATs and enable secret scanning.
3. Enable and verify CSP.
4. ZATCA e-invoicing compliance pass.
5. First paying tenant onboarded.

## Notes

Recompute whenever `DEPENDENCY_PLAN.md` or `MILESTONES.md` changes materially.

