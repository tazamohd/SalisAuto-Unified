# Archive Integration Map

**Date:** 2026-10-16  
**Base:** `SalisAuto-Unified` active platform  
**Mode:** capability integration; archive applications remain reference inputs

## Source archives

| Source | Exact archive path | SHA-256 | Evidence scope |
|---|---|---|---|
| SalisAuto | `C:\Users\Salisco\AppData\Local\Temp\codex-file-preview-hFpEqY\SalisAuto.zip` | `25E1A685A09485D7187F644571FB4ECB983A24C506AE77479DDBA945A2A4B256` | 1,343 members; React/Vite/Express/Drizzle; workshop, registration, inventory, billing, AI, Arabic/RTL |
| FleetManagerPro | `C:\Users\Salisco\AppData\Local\Temp\codex-file-preview-XSGN2D\FleetManagerPro.zip` | `A8D0914655FB5597390A69EEBAB7418B2680BAF138A015BEF39A3B4DAC683BDD` | 1,031 members; React/Vite/Express/Drizzle; fleet tracking, telematics, compliance, portals, reporting, integrations |

## Integration rule

`SalisAuto-Unified` is the only active product writer. Do not copy either archive's Express/Vite app, generated `dist`, embedded `.git`, demo assets, or duplicate schema into the active app. Each accepted capability must enter through the existing shared contract, tenant/RLS schema, route registration, repository seam, UI registry, and focused tests.

## SalisAuto archive mapping

| Archive capability | Unified destination | Decision |
|---|---|---|
| Registration and session flow | `app/src/screens/auth/`, `server/src/auth/`, `server/src/routes/organization.ts` | Reuse behavior as reference only; Unified registration and organization lifecycle remain authoritative. |
| Technicians, tasks, skills, shifts | `server/src/db/schema.ts`, `server/src/routes/workshop.ts`, `server/src/routes/payroll.ts`, `packages/contract/src/entities/hr.ts`, `app/src/screens/` | Already represented in the active platform; reconcile missing behavior through current contracts and tests. |
| Job cards, estimates, invoices, payments | `server/src/routes/workshop.ts`, `server/src/routes/estimates.ts`, `server/src/routes/invoices.ts`, `packages/contract/src/entities/` | Reuse domain rules and flow evidence; do not import the old Express handlers. |
| Inventory and procurement | `server/src/routes/inventory.ts`, `server/src/routes/procurement.ts`, `packages/contract/src/rules/inventory.ts`, `packages/contract/src/rules/procurement.ts` | Current server-owned movement and approval rules take precedence. |
| English/Arabic and RTL | `app/src/data/ar-overrides.ts`, `app/src/providers/PreferencesProvider.tsx` | Reuse translation vocabulary selectively; current coverage gates remain authoritative. |
| AI estimation and maintenance suggestions | `server/src/routes/ai.ts`, `app/src/screens/ai/` | Assistive only; no autonomous finance, approval, or regulatory side effects. |

Reference members: `SalisAuto/server/routes.ts`, `SalisAuto/shared/schema.ts`, `SalisAuto/client/src/App.tsx`, `SalisAuto/replit.md`.

## FleetManagerPro archive mapping

| Archive capability | Unified destination | Decision |
|---|---|---|
| Fleet accounts and contracts | `server/src/routes/fleets.ts`, `packages/contract/src/entities/fleet.ts`, `server/src/db/schema.ts` | Extend the existing fleet domain; do not create a second fleet model. |
| Vehicle/driver operations | `packages/contract/src/entities/vehicle.ts`, active vehicle/fleet collections | Reconcile fields into the existing tenant-scoped vehicle and fleet records. |
| Telematics providers and connections | `server/src/integrations/`, new contract/schema only after provider-neutral acceptance criteria | Candidate next implementation slice; credentials and external readiness remain unverified. |
| ELD/HOS/IFTA and compliance | `server/src/routes/`, `packages/contract/src/entities/`, RLS schema | Add only as a bounded domain with Saudi/GCC applicability identified; do not import US-only assumptions blindly. |
| Dispatch, route optimization, geofences | `server/src/routes/fleets.ts`, `app/src/screens/workshop/FleetTracking.tsx` or a new governed fleet screen | Reuse concepts after route, permission, and tenant ownership are defined. |
| Customer and driver portals | `app/src/screens/portals/`, `server/src/routes/public.ts`, portal contracts | Merge actor and tenant rules into the existing portal model. |
| Reports, exports, webhooks, API management | existing report/export/integration route families | Reuse patterns only where they satisfy current audit, RLS, idempotency, and contract rules. |
| White-label settings and language settings | organization/branding and i18n owners | Requires an ownership decision before implementation. |

Reference members: `FleetManagerPro/server/routes.ts`, `FleetManagerPro/shared/schema.ts`, `FleetManagerPro/client/src/App.tsx`, `FleetManagerPro/FEATURES.md`.

## Explicit exclusions

- No archive `package.json`, lockfile, `dist`, `.git`, generated database export, or demo credentials enters the active product.
- No direct merge of old Express routes into the Fastify server.
- No second tenant, user, customer, vehicle, invoice, or fleet schema is introduced.
- No provider integration is marked ready without credentials, sandbox evidence, replay-safe webhooks, and an authorized release gate.
- Archive documentation claims are not acceptance evidence; current source, tests, migrations, and CI remain authoritative.

## Acceptance gates for each imported capability

1. One named owner and one active source of truth.
2. Tenant/RLS and RBAC behavior covered by the shared contract.
3. Route and UI wiring use the existing repository seam.
4. Focused tests cover success, authorization failure, validation failure, and duplicate/replay behavior where applicable.
5. `server` typecheck/tests and the relevant `app` tests pass on the same commit.
6. Documentation and generated registries are regenerated only after source changes are complete.

## Current conclusion

The archives are now registered as controlled reference inputs. SalisAuto capabilities are mostly already represented in Unified; FleetManagerPro contributes the main missing depth in telematics, compliance, dispatch, driver operations, and integration administration. The first implementation slice should be selected from that FleetManagerPro set, beginning with a provider-neutral telematics contract rather than copying the legacy application.
