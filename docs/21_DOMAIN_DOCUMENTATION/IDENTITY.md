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

**Status:** GENERATED · **Capability:** CAP-IDENTITY · **Sources as of:** 2026-12-05

## Purpose and scope

This domain serves the objective **OBJ-CONTROL** (Keep financial control auditable). It comprises 30 screens, 24 API endpoints and 0 entities, gated by the `auth` permission module.


## Actors

_No permission module gates this domain, so no grants apply. Access is controlled at the route level or the surface is unauthenticated._

The grant says *which module*. The data scope says *which rows*, and it is enforced by row-level security rather than by the grant.

## Entities

_No entity is owned exclusively by this domain._



## API surface

| Method | Path | Permission | Kind | Idempotent | Tests |
| --- | --- | --- | --- | --- | --- |
| POST | `/api/v1/auth/change-password` | — | explicit | — | 4 |
| POST | `/api/v1/auth/customer/pin/sign-in` | — | explicit | — | 2 |
| POST | `/api/v1/auth/delete-account` | — | explicit | — | 2 |
| POST | `/api/v1/auth/forgot-password` | — | explicit | — | 3 |
| GET | `/api/v1/auth/invite/:token` | — | explicit | — | 7 |
| POST | `/api/v1/auth/invite/:token/accept` | — | explicit | — | 5 |
| POST | `/api/v1/auth/login` | — | explicit | — | 23 |
| POST | `/api/v1/auth/logout` | — | explicit | — | 4 |
| GET | `/api/v1/auth/me` | — | explicit | — | 18 |
| PATCH | `/api/v1/auth/me` | — | explicit | — | 12 |
| GET | `/api/v1/auth/providers` | — | explicit | — | 6 |
| POST | `/api/v1/auth/refresh` | — | explicit | — | 16 |
| POST | `/api/v1/auth/register` | — | explicit | — | 5 |
| POST | `/api/v1/auth/request-otp` | — | explicit | — | 7 |
| POST | `/api/v1/auth/reset-password` | — | explicit | — | 4 |
| GET | `/api/v1/auth/sessions` | — | explicit | — | 3 |
| DELETE | `/api/v1/auth/sessions/:id` | — | explicit | — | 3 |
| POST | `/api/v1/auth/sessions/revoke-all` | — | explicit | — | 2 |
| POST | `/api/v1/auth/social/:provider` | — | explicit | — | 3 |
| POST | `/api/v1/auth/switch-role` | — | explicit | — | 5 |
| POST | `/api/v1/auth/verify-otp` | — | explicit | — | 7 |
| POST | `/api/v1/public/customers/register` | — | explicit | — | 3 |
| POST | `/api/v1/public/customers/resend-otp` | — | explicit | — | 1 |
| POST | `/api/v1/public/customers/verify-otp` | — | explicit | — | 2 |

## Business rules

_No rule guard in `packages/contract/src/rules` is specific to this domain. Any constraint is in the route handlers, or absent._

## Lifecycles

_No lifecycle in the contract belongs to this domain._

## Screens

| Screen | Route | Surface | Data-backed | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-AccountLocked | `/account-locked` | auth | **mock** | yes | yes | yes | verified | yes |
| D-BiometricSetup | `/biometric-setup` | auth | yes | yes | yes | yes | verified | yes |
| D-CookiePolicy | `/cookie-policy` | auth | **mock** | yes | yes | yes | verified | yes |
| D-CreatePIN | `/create-pin` | auth | **mock** | yes | yes | yes | verified | yes |
| D-CustomerRegister | `/customer-register` | auth | yes | yes | yes | yes | verified | yes |
| D-Error404 | `/error404` | auth | **mock** | yes | yes | yes | verified | yes |
| D-ForgotPassword | `/forgot-password` | auth | yes | yes | yes | yes | verified | yes |
| D-InviteAcceptance | `/invite-acceptance` | auth | yes | yes | yes | yes | verified | yes |
| D-LanguageSelection | `/language-selection` | auth | **mock** | yes | yes | yes | verified | yes |
| D-Login | `/login` | auth | yes | yes | yes | yes | verified | yes |
| D-LogoutConfirmation | `/logout-confirmation` | auth | **mock** | yes | yes | yes | verified | yes |
| D-Maintenance | `/maintenance` | auth | **mock** | yes | yes | yes | verified | yes |
| D-Onboarding | `/onboarding` | auth | yes | yes | yes | yes | verified | yes |
| D-OrganizationSelection | `/organization-selection` | auth | **mock** | yes | yes | yes | verified | yes |
| D-OTPVerification | `/otpverification` | auth | yes | yes | yes | yes | verified | yes |
| D-PrivacyPolicy | `/privacy-policy` | auth | **mock** | yes | yes | yes | verified | yes |
| D-ProfileCompletion | `/profile-completion` | auth | yes | yes | yes | yes | verified | yes |
| D-RegionSelection | `/region-selection` | auth | **mock** | yes | yes | yes | verified | yes |
| D-Register | `/register` | auth | **mock** | yes | yes | yes | verified | yes |
| D-ResetPassword | `/reset-password` | auth | yes | yes | yes | yes | verified | yes |
| D-RoleSelection | `/role-selection` | auth | **mock** | yes | yes | yes | verified | yes |
| D-SessionExpired | `/session-expired` | auth | **mock** | yes | yes | yes | verified | yes |
| D-SocialLogin | `/social-login` | auth | **mock** | yes | yes | yes | verified | yes |
| D-Splash | `/splash` | auth | **mock** | yes | yes | yes | verified | yes |
| D-SSOLogin | `/ssologin` | auth | yes | yes | yes | yes | verified | yes |
| D-TermsConditions | `/terms-conditions` | auth | **mock** | yes | yes | yes | verified | yes |
| D-TwoFactorVerification | `/two-factor-verification` | auth | **mock** | yes | yes | yes | verified | yes |
| D-Unauthorized | `/unauthorized` | auth | **mock** | yes | yes | yes | verified | yes |
| D-Welcome | `/welcome` | auth | **mock** | yes | yes | yes | verified | yes |
| D-WorkspaceSelection | `/workspace-selection` | auth | yes | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **19 of 30 screens read design fixtures rather than the API.** They render and are asserted; they have not exchanged data with the server.
- **No rule guard in the shared contract is specific to this domain.** Any business constraint lives in route handlers, where it is not reusable by the form and not asserted by a contract test.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema.ts` |
| Endpoints and guards | `server/src/auth/routes.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | — |
| Screens | `project-control/MASTER_REGISTRY.json` |
