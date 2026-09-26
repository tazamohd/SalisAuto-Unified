<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/domains.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/CAPABILITY_REGISTRY.json
       - project-control/API_REGISTRY.json
       - project-control/ENTITY_REGISTRY.json
       - project-control/PERMISSION_REGISTRY.json
       - project-control/BUSINESS_RULES.json
       - project-control/MASTER_REGISTRY.json
-->

# Domain — Identity and access

**Status:** GENERATED · **Capability:** CAP-IDENTITY · **Sources as of:** 2026-09-26

## Purpose and scope

This domain serves the objective **OBJ-CONTROL** (Keep financial control auditable). It comprises 0 screens, 28 API endpoints and 0 entities, gated by the `auth` permission module.


## Actors

_No permission module gates this domain, so no grants apply. Access is controlled at the route level or the surface is unauthenticated._

The grant says *which module*. The data scope says *which rows*, and it is enforced by row-level security rather than by the grant.

## Entities

_No entity is owned exclusively by this domain._



## API surface

| Method | Path | Permission | Kind | Idempotent | Tests |
| --- | --- | --- | --- | --- | --- |
| POST | `/api/v1/auth/2fa/enrol` | — | explicit | — | 1 |
| POST | `/api/v1/auth/2fa/verify` | — | explicit | — | 1 |
| POST | `/api/v1/auth/biometric/challenge` | — | explicit | — | 1 |
| POST | `/api/v1/auth/biometric/enrol` | — | explicit | — | 1 |
| POST | `/api/v1/auth/change-password` | — | explicit | — | 1 |
| POST | `/api/v1/auth/forgot-password` | — | explicit | — | 2 |
| GET | `/api/v1/auth/invite/:token` | — | explicit | — | **0** |
| POST | `/api/v1/auth/invite/:token/accept` | — | explicit | — | **0** |
| POST | `/api/v1/auth/login` | — | explicit | — | 14 |
| POST | `/api/v1/auth/logout` | — | explicit | — | 1 |
| GET | `/api/v1/auth/me` | — | explicit | — | 2 |
| PATCH | `/api/v1/auth/me` | — | explicit | — | 2 |
| GET | `/api/v1/auth/providers` | — | explicit | — | 1 |
| POST | `/api/v1/auth/refresh` | — | explicit | — | 3 |
| POST | `/api/v1/auth/register` | — | explicit | — | 5 |
| POST | `/api/v1/auth/request-otp` | — | explicit | — | 1 |
| POST | `/api/v1/auth/reset-password` | — | explicit | — | 1 |
| GET | `/api/v1/auth/sessions` | — | explicit | — | 1 |
| DELETE | `/api/v1/auth/sessions/:id` | — | explicit | — | **0** |
| POST | `/api/v1/auth/sessions/revoke-all` | — | explicit | — | 1 |
| POST | `/api/v1/auth/social/:provider` | — | explicit | — | **0** |
| POST | `/api/v1/auth/sso/callback` | — | explicit | — | 1 |
| POST | `/api/v1/auth/sso/start` | — | explicit | — | 1 |
| POST | `/api/v1/auth/switch-role` | — | explicit | — | 1 |
| POST | `/api/v1/auth/verify-otp` | — | explicit | — | 1 |
| POST | `/api/v1/public/customers/register` | — | explicit | — | 6 |
| POST | `/api/v1/public/customers/resend-otp` | — | explicit | — | 1 |
| POST | `/api/v1/public/customers/verify-otp` | — | explicit | — | 1 |

## Business rules

_No rule guard in `packages/contract/src/rules` is specific to this domain. Any constraint is in the route handlers, or absent._

## Lifecycles

_No lifecycle in the contract belongs to this domain._

## Screens

_No screens._

## Known gaps in this domain

- **4 of 28 endpoints have no test matched to them by path.** Matching is by path string, so this over-reports where a test reaches the endpoint through a helper.
- **No rule guard in the shared contract is specific to this domain.** Any business constraint lives in route handlers, where it is not reusable by the form and not asserted by a contract test.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema.ts` |
| Endpoints and guards | `server/src/auth/routes.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | — |
| Screens | `project-control/MASTER_REGISTRY.json` |
