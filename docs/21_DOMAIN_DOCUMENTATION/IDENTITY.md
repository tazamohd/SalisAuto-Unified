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

**Status:** GENERATED · **Capability:** CAP-IDENTITY · **Sources as of:** 2026-12-29

## Purpose and scope

This domain serves the objective **OBJ-CONTROL** (Keep financial control auditable). It comprises 30 screens, 52 API endpoints and 0 entities, with no permission module of its own — the identity plane is pre-authorization, and its routes are gated by the caller holding their own session.

**This domain has no permission module of its own.** Its screens are grouped by their registry `domain` instead — the registry files them that way because they are pre-authorization, unauthenticated, or reference material rather than a gated business surface.

## Actors

_No permission module gates this domain, so no grants apply. Access is controlled at the route level or the surface is unauthenticated._

The grant says *which module*. The data scope says *which rows*, and it is enforced by row-level security rather than by the grant.

## Entities

_No entity is owned exclusively by this domain._



## API surface

| Method | Path | Permission | Kind | Idempotent | Tests |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/auth/2fa` | — | explicit | — | 2 |
| POST | `/api/v1/auth/2fa/confirm` | — | explicit | — | 2 |
| POST | `/api/v1/auth/2fa/disable` | — | explicit | — | 3 |
| POST | `/api/v1/auth/2fa/enrol` | — | explicit | — | 3 |
| POST | `/api/v1/auth/2fa/recovery-codes` | — | explicit | — | 1 |
| POST | `/api/v1/auth/2fa/verify` | — | explicit | — | 3 |
| POST | `/api/v1/auth/biometric/challenge` | — | explicit | — | 4 |
| GET | `/api/v1/auth/biometric/credentials` | — | explicit | — | 1 |
| DELETE | `/api/v1/auth/biometric/credentials/:id` | — | explicit | — | 1 |
| POST | `/api/v1/auth/biometric/enrol` | — | explicit | — | 3 |
| POST | `/api/v1/auth/biometric/enrol/verify` | — | explicit | — | 2 |
| POST | `/api/v1/auth/biometric/punch-challenge` | — | explicit | — | 1 |
| POST | `/api/v1/auth/biometric/verify` | — | explicit | — | 3 |
| POST | `/api/v1/auth/change-password` | — | explicit | — | 4 |
| DELETE | `/api/v1/auth/customer/pin` | — | explicit | — | 1 |
| GET | `/api/v1/auth/customer/pin` | — | explicit | — | 1 |
| PUT | `/api/v1/auth/customer/pin` | — | explicit | — | 1 |
| GET | `/api/v1/auth/customer/pin/devices` | — | explicit | — | 1 |
| POST | `/api/v1/auth/customer/pin/devices` | — | explicit | — | 1 |
| DELETE | `/api/v1/auth/customer/pin/devices/:id` | — | explicit | — | 1 |
| POST | `/api/v1/auth/customer/pin/request-otp` | — | explicit | — | 3 |
| POST | `/api/v1/auth/customer/pin/sign-in` | — | explicit | — | 2 |
| POST | `/api/v1/auth/delete-account` | — | explicit | — | 3 |
| POST | `/api/v1/auth/forgot-password` | — | explicit | — | 3 |
| POST | `/api/v1/auth/impersonation/end` | — | explicit | — | 2 |
| GET | `/api/v1/auth/invite/:token` | — | explicit | — | 8 |
| POST | `/api/v1/auth/invite/:token/accept` | — | explicit | — | 10 |
| POST | `/api/v1/auth/login` | — | explicit | — | 29 |
| POST | `/api/v1/auth/logout` | — | explicit | — | 5 |
| GET | `/api/v1/auth/me` | — | explicit | — | 22 |
| PATCH | `/api/v1/auth/me` | — | explicit | — | 12 |
| GET | `/api/v1/auth/providers` | — | explicit | — | 7 |
| POST | `/api/v1/auth/refresh` | — | explicit | — | 19 |
| POST | `/api/v1/auth/register` | — | explicit | — | 10 |
| POST | `/api/v1/auth/request-otp` | — | explicit | — | 13 |
| POST | `/api/v1/auth/reset-password` | — | explicit | — | 4 |
| GET | `/api/v1/auth/sessions` | — | explicit | — | 4 |
| DELETE | `/api/v1/auth/sessions/:id` | — | explicit | — | 4 |
| POST | `/api/v1/auth/sessions/revoke-all` | — | explicit | — | 3 |
| GET | `/api/v1/auth/sign-in-number` | — | explicit | — | 1 |
| POST | `/api/v1/auth/sign-in-number/confirm` | — | explicit | — | 2 |
| POST | `/api/v1/auth/sign-in-number/remove` | — | explicit | — | 1 |
| POST | `/api/v1/auth/sign-in-number/request-code` | — | explicit | — | 2 |
| POST | `/api/v1/auth/social/:provider` | — | explicit | — | 3 |
| POST | `/api/v1/auth/sso/callback` | — | explicit | — | 3 |
| POST | `/api/v1/auth/sso/start` | — | explicit | — | 4 |
| POST | `/api/v1/auth/switch-role` | — | explicit | — | 5 |
| POST | `/api/v1/auth/verify-otp` | — | explicit | — | 12 |
| POST | `/api/v1/auth/verify-otp/organization` | — | explicit | — | 2 |
| POST | `/api/v1/public/customers/register` | — | explicit | — | 5 |
| POST | `/api/v1/public/customers/resend-otp` | — | explicit | — | 3 |
| POST | `/api/v1/public/customers/verify-otp` | — | explicit | — | 3 |

## Business rules

_No rule guard in `packages/contract/src/rules` is specific to this domain. Any constraint is in the route handlers, or absent._

## Lifecycles

_No lifecycle in the contract belongs to this domain._

## Screens

| Screen | Route | Surface | Wiring | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-AccountLocked | `/account-locked` | auth | content only | yes | yes | yes | verified | yes |
| D-BiometricSetup | `/biometric-setup` | auth | data-backed | yes | yes | yes | verified | yes |
| D-CookiePolicy | `/cookie-policy` | auth | content only | yes | yes | yes | verified | yes |
| D-CreatePIN | `/create-pin` | auth | content only | yes | yes | yes | verified | yes |
| D-CustomerRegister | `/customer-register` | auth | data-backed | yes | yes | yes | verified | yes |
| D-Error404 | `/error404` | auth | content only | yes | yes | yes | verified | yes |
| D-ForgotPassword | `/forgot-password` | auth | data-backed | yes | yes | yes | verified | yes |
| D-InviteAcceptance | `/invite-acceptance` | auth | data-backed | yes | yes | yes | verified | yes |
| D-LanguageSelection | `/language-selection` | auth | content only | yes | yes | yes | verified | yes |
| D-Login | `/login` | auth | data-backed | yes | yes | yes | verified | yes |
| D-LogoutConfirmation | `/logout-confirmation` | auth | content only | yes | yes | yes | verified | yes |
| D-Maintenance | `/maintenance` | auth | content only | yes | yes | yes | verified | yes |
| D-Onboarding | `/onboarding` | auth | data-backed | yes | yes | yes | verified | yes |
| D-OrganizationSelection | `/organization-selection` | auth | data-backed | yes | yes | yes | verified | yes |
| D-OTPVerification | `/otpverification` | auth | data-backed | yes | yes | yes | verified | yes |
| D-PrivacyPolicy | `/privacy-policy` | auth | content only | yes | yes | yes | verified | yes |
| D-ProfileCompletion | `/profile-completion` | auth | data-backed | yes | yes | yes | verified | yes |
| D-RegionSelection | `/region-selection` | auth | content only | yes | yes | yes | verified | yes |
| D-Register | `/register` | auth | data-backed | yes | yes | yes | verified | yes |
| D-ResetPassword | `/reset-password` | auth | data-backed | yes | yes | yes | verified | yes |
| D-RoleSelection | `/role-selection` | auth | content only | yes | yes | yes | verified | yes |
| D-SessionExpired | `/session-expired` | auth | content only | yes | yes | yes | verified | yes |
| D-SocialLogin | `/social-login` | auth | content only | yes | yes | yes | verified | yes |
| D-Splash | `/splash` | auth | content only | yes | yes | yes | verified | yes |
| D-SSOLogin | `/ssologin` | auth | data-backed | yes | yes | yes | verified | yes |
| D-TermsConditions | `/terms-conditions` | auth | content only | yes | yes | yes | verified | yes |
| D-TwoFactorVerification | `/two-factor-verification` | auth | data-backed | yes | yes | yes | verified | yes |
| D-Unauthorized | `/unauthorized` | auth | content only | yes | yes | yes | verified | yes |
| D-Welcome | `/welcome` | auth | content only | yes | yes | yes | verified | yes |
| D-WorkspaceSelection | `/workspace-selection` | auth | data-backed | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **No rule guard in the shared contract is specific to this domain.** Any business constraint lives in route handlers, where it is not reusable by the form and not asserted by a contract test.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema/` |
| Endpoints and guards | `server/src/auth/factor-routes.ts`, `server/src/auth/routes.ts`, `server/src/auth/customer-pin-routes.ts`, `server/src/routes/platform-impersonation.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | — |
| Screens | `project-control/MASTER_REGISTRY.json` |
