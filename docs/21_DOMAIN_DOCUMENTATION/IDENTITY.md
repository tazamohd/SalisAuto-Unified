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

**Status:** GENERATED · **Capability:** CAP-IDENTITY · **Sources as of:** 2026-11-16

## Purpose and scope

This domain serves the objective **OBJ-CONTROL** (Keep financial control auditable). It comprises 30 screens, 23 API endpoints and 0 entities, gated by the `auth` permission module.


## Actors

_No permission module gates this domain, so no grants apply. Access is controlled at the route level or the surface is unauthenticated._

The grant says *which module*. The data scope says *which rows*, and it is enforced by row-level security rather than by the grant.

## Entities

_No entity is owned exclusively by this domain._



## API surface

| Method | Path | Permission | Kind | Idempotent | Tests |
| --- | --- | --- | --- | --- | --- |
| POST | `/api/v1/auth/change-password` | — | explicit | — | 4 |
| POST | `/api/v1/auth/delete-account` | — | explicit | — | 2 |
| POST | `/api/v1/auth/forgot-password` | — | explicit | — | 3 |
| GET | `/api/v1/auth/invite/:token` | — | explicit | — | 7 |
| POST | `/api/v1/auth/invite/:token/accept` | — | explicit | — | 5 |
| POST | `/api/v1/auth/login` | — | explicit | — | 20 |
| POST | `/api/v1/auth/logout` | — | explicit | — | 3 |
| GET | `/api/v1/auth/me` | — | explicit | — | 10 |
| PATCH | `/api/v1/auth/me` | — | explicit | — | 5 |
| GET | `/api/v1/auth/providers` | — | explicit | — | 2 |
| POST | `/api/v1/auth/refresh` | — | explicit | — | 14 |
| POST | `/api/v1/auth/register` | — | explicit | — | 3 |
| POST | `/api/v1/auth/request-otp` | — | explicit | — | 5 |
| POST | `/api/v1/auth/reset-password` | — | explicit | — | 4 |
| GET | `/api/v1/auth/sessions` | — | explicit | — | 3 |
| DELETE | `/api/v1/auth/sessions/:id` | — | explicit | — | 3 |
| POST | `/api/v1/auth/sessions/revoke-all` | — | explicit | — | 2 |
| POST | `/api/v1/auth/social/:provider` | — | explicit | — | 3 |
| POST | `/api/v1/auth/switch-role` | — | explicit | — | 5 |
| POST | `/api/v1/auth/verify-otp` | — | explicit | — | 5 |
| POST | `/api/v1/public/customers/register` | — | explicit | — | 2 |
| POST | `/api/v1/public/customers/resend-otp` | — | explicit | — | 1 |
| POST | `/api/v1/public/customers/verify-otp` | — | explicit | — | 1 |

## Business rules

_No rule guard in `packages/contract/src/rules` is specific to this domain. Any constraint is in the route handlers, or absent._

## Lifecycles

_No lifecycle in the contract belongs to this domain._

## Screens

| Screen | Route | Surface | Data-backed | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-AccountLocked | `/account-locked` | auth | **mock** | — | — | — | verified | yes |
| D-BiometricSetup | `/biometric-setup` | auth | **mock** | — | yes | yes | verified | yes |
| D-CookiePolicy | `/cookie-policy` | auth | **mock** | — | — | — | verified | yes |
| D-CreatePIN | `/create-pin` | auth | **mock** | — | yes | yes | verified | yes |
| D-CustomerRegister | `/customer-register` | auth | yes | yes | yes | yes | verified | yes |
| D-Error404 | `/error404` | auth | **mock** | — | — | — | verified | yes |
| D-ForgotPassword | `/forgot-password` | auth | **mock** | — | yes | — | verified | yes |
| D-InviteAcceptance | `/invite-acceptance` | auth | **mock** | — | — | — | verified | yes |
| D-LanguageSelection | `/language-selection` | auth | **mock** | — | — | — | verified | yes |
| D-Login | `/login` | auth | **mock** | — | yes | — | verified | yes |
| D-LogoutConfirmation | `/logout-confirmation` | auth | **mock** | — | — | — | verified | yes |
| D-Maintenance | `/maintenance` | auth | **mock** | — | — | — | verified | yes |
| D-Onboarding | `/onboarding` | auth | **mock** | — | — | — | verified | yes |
| D-OrganizationSelection | `/organization-selection` | auth | **mock** | — | — | yes | verified | yes |
| D-OTPVerification | `/otpverification` | auth | **mock** | — | yes | yes | verified | yes |
| D-PrivacyPolicy | `/privacy-policy` | auth | **mock** | — | — | — | verified | yes |
| D-ProfileCompletion | `/profile-completion` | auth | yes | yes | yes | yes | verified | yes |
| D-RegionSelection | `/region-selection` | auth | **mock** | — | — | — | verified | yes |
| D-Register | `/register` | auth | **mock** | — | — | — | verified | yes |
| D-ResetPassword | `/reset-password` | auth | **mock** | — | yes | — | verified | yes |
| D-RoleSelection | `/role-selection` | auth | **mock** | — | — | — | verified | yes |
| D-SessionExpired | `/session-expired` | auth | **mock** | — | — | — | verified | yes |
| D-SocialLogin | `/social-login` | auth | **mock** | — | — | — | verified | yes |
| D-Splash | `/splash` | auth | **mock** | — | — | — | verified | yes |
| D-SSOLogin | `/ssologin` | auth | **mock** | — | — | — | verified | yes |
| D-TermsConditions | `/terms-conditions` | auth | **mock** | — | — | — | verified | yes |
| D-TwoFactorVerification | `/two-factor-verification` | auth | **mock** | — | yes | yes | verified | yes |
| D-Unauthorized | `/unauthorized` | auth | **mock** | — | — | — | verified | yes |
| D-Welcome | `/welcome` | auth | **mock** | — | — | — | verified | yes |
| D-WorkspaceSelection | `/workspace-selection` | auth | yes | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **27 of 30 screens read design fixtures rather than the API.** They render and are asserted; they have not exchanged data with the server.
- **No rule guard in the shared contract is specific to this domain.** Any business constraint lives in route handlers, where it is not reusable by the form and not asserted by a contract test.
- **20 screens declare neither a loading nor an error state.** Acceptable for a static reference screen; a defect for one that fetches.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema.ts` |
| Endpoints and guards | `server/src/auth/routes.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | — |
| Screens | `project-control/MASTER_REGISTRY.json` |
