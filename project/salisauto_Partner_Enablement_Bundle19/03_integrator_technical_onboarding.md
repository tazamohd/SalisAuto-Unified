# Integrator Technical Onboarding

| | |
|---|---|
| **Audience** | Regional integrators, technical partner staff, partner managers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_partner_program_overview.md`, `../salisauto_Full_20_Bundles_MasterPack/salisauto_Integration_Suite_Bundle18/`, `../c/Utilities_Openapi/` |

## Summary

What a technical partner needs to deploy and integrate SALIS AUTO for their own clients: environments and credentials, the implementation path, the integration surface, and where our responsibility ends and theirs begins.

## Before you start

| Prerequisite | Detail |
|---|---|
| Signed partner agreement | Territory, tier, obligations |
| Certified staff | At least one certified administrator; two for tier progression |
| Sandbox access | Requested through your partner manager, issued per environment |
| Scoped credentials | Your own account, never a shared administrator session |

Credentials are issued per partner and per environment and are supplied as environment variables. They never appear in documentation, tickets, or code.

## Environments

| Environment | Use |
|---|---|
| Sandbox | Development, integration build, training, and demonstration |
| Staging | Pre-production validation for a specific customer, where the deployment justifies it |
| Production | Live customer operation |

Never point development at a production e-invoicing endpoint. Submitting test invoices for real clearance is the single most damaging mistake available in this product, and it is not reversible by deleting the invoice.

## The implementation path

The standard is four to six weeks for a mid-size garage and eight to ten months for enterprise or franchise. The sequence, and the reason each step precedes the next:

1. **Discovery.** Bay count, staff, current systems, data to migrate, integrations needed, who decides.
2. **Tenant configuration.** Identity, tax registration, working hours including seasonal variants, branches and departments. Structure first, because moving records between branches later is painful.
3. **Users and roles.** Invited with roles assigned at issue, from the 24-role model. Do not create everyone as administrator and demote later.
4. **Service catalogue.** Templates with labour lines, durations, and standard parts. Ten good templates remove most of the typing from daily work.
5. **Data migration.** Customers, vehicles, service history, parts, opening stock. Use the import templates in the workspace and validate before loading.
6. **Finance setup.** Chart of accounts, tax settings, invoice numbering, payment methods.
7. **Compliance.** Tax registration number, e-invoicing credentials by environment variable name, sandbox verified before production.
8. **Integrations.** Payments, messaging, email, calendar.
9. **Branding.** For white-label tenants, logo, colours, typography, custom domain, invoice presentation.
10. **Training.** After migration, not before. Learners must practise on their own data.
11. **Monitored go-live.** One week, with someone available.

## The integration surface

Over 1,000 endpoints across nine domains, secured by session authentication with role and tenant checks on every request. The modular catalogue of about 483 endpoints is the target surface to build against; the legacy route list is reference. Full detail is in the API reference and the integration suite bundle.

Five facts that make the surface predictable: everything sits under an `/api` prefix on the same origin; authentication is a session, not a bearer token; the tenant comes from the session and never from a parameter; every response uses the same envelope; and every request body is validated against a schema before any handler runs.

## Common integration work

| Integration | Notes |
|---|---|
| E-invoicing | Built in. Configure credentials per environment; verify in sandbox first |
| Payments | Provider integration with reconciliation. Payment operations are safe to retry |
| Messaging | Arrival, quote, approval, completion, and pickup notifications |
| Accounting export | Confirm the format the client's external accountant expects |
| Telematics and diagnostics | Vehicle data ingestion for fleet clients |
| Client-specific systems | Scope carefully; a bespoke integration is services work, not configuration |

## Where responsibility divides

| Ours | Yours |
|---|---|
| Platform availability against the tier's service level | The client's configuration and data quality |
| Product defects | Implementation decisions |
| Documentation and training material | Delivering training to the client |
| Sandbox and credentials | Keeping credentials secure |
| Notice of changes affecting clients | Passing that notice on |
| Technical support to you within the defined window | First-line support to your client |

A client escalating a product defect reaches us through you, not around you, unless the contract says otherwise.

## Delivery standards

Partner-delivered implementations are measured the same way ours are: implementation duration against the four-to-six-week standard, activation inside thirty days, and retention after a full renewal cycle. Retention on partner-delivered customers is the number that decides whether the partnership continues.

## Mistakes that cost most

- Configuring production e-invoicing before testing in sandbox.
- Creating branches after records exist.
- Training before migration.
- Granting administrator access broadly.
- Building against the legacy route list rather than the modular catalogue.
- Treating bespoke work as configuration, which turns services revenue into engineering cost.

## Open items

- Confirm the sandbox provisioning process and typical lead time `[to confirm]`.
- Confirm the partner technical support response window by tier `[to confirm]`.
