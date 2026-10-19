# Production Readiness Plan

| | |
|---|---|
| **Project** | SALIS AUTO — Enterprise Garage Management System (GMS) |
| **Document ID** | `02_PLANNING/PRODUCTION_READINESS_PLAN.md` |
| **Owner** | [Assign Owner] |
| **Status** | Active |
| **Version** | 0.1 |
| **Last Updated** | 2026-09-12 |

---

## Known Blockers (as of SRS v1.0, 2026-09-02)

| Blocker | Impact | Owner | Status |
|---|---|---|---|
| No shell/capability is backed by real data — all screens read fixtures | Cannot go live; nothing reflects real tenant state | Tazamohd | Open |
| Exposed GitHub PATs not confirmed rotated | Credential/security exposure | Tazamohd | Open |
| Content-Security-Policy (CSP) disabled | XSS / injection exposure | Tazamohd | Open |

## Readiness Checklist

- [ ] All 9 shells switched from fixtures to `VITE_API_BASE_URL` HTTP mode
- [ ] All exposed secrets rotated; secret scanning enabled on the repo
- [ ] CSP enabled and verified in staging and production
- [ ] ZATCA e-invoicing compliance test cycle passed
- [ ] RLS policies verified per-tenant with negative tests (tenant A cannot read tenant B)
- [ ] RBAC verified across all 14 roles × 28 modules

## Sign-off

Release readiness sign-off recorded in `14_RELEASES/GO_NO_GO.md`.

