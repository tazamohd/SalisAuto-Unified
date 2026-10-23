# User Workflows Scenarios Persona By Persona Librar

_Wave-1 expansion drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/user_workflows_scenarios_persona_by_persona_library_v2.md`. Target ~4000 words. This expansion takes the source content and develops the Theme 01 Saudi Regulatory angle in depth._

## Executive summary

SalisAuto's scenario catalogue is the operational vocabulary of the platform: it translates the 24-role matrix into reproducible, step-by-step end-to-end workflows used for acceptance testing, training, onboarding, and rollout planning. The catalogue is organised by persona with prefixed identifiers — Admin scenarios (SC-A01..A04+), Customer scenarios (CS-001..CS-008), Manager (M-), Service Advisor (SA-), Technician (T-), Accountant (AC-), Purchase Agent (PA-), HR Manager (HR-), Receptionist (R-), Call Center Agent (CC-), and Compliance Officer (CP-) — plus cross-role scenarios that exercise the full customer journey from estimate creation through approval, technician assignment, parts ordering, job execution, quality control, invoicing, payment, and loyalty point accrual. Each scenario follows a uniform structure: actors, preconditions, numbered step-by-step flow, postconditions, exceptions, and the screens touched. This document expands the brief into a full scenario library with concrete flows, alternative paths, exception handling, and the cross-role canonical journey that is the single most useful acceptance test for verifying that role permissions, portal scoping, the six-sta

## 1. Theme 01 Saudi Regulatory - regulatory and policy context

Technician Scenarios (T-) 6. Manager Scenarios (M-) 7. Accountant Scenarios (AC-) 8. Purchase Agent Scenarios (PA-) 9.

## 2. Source-document key facts

HR Manager Scenarios (HR-) 10. Receptionist & Call Center Scenarios (R-, CC-) 11. Compliance Officer Scenarios (CP-) 12. Cross-Role End-to-End Customer Journey 13.

## 3. Technical surface area

First-Login Quick Start & Role-Personalised Dashboards 14. Sources & Audiences --- Every scenario in this catalogue follows the same structure so that QA teams, trainers, implementation consultants, and product managers can read them interchangeably. - **Actors** — every role that touches the scenario. - **Preconditions** — system state and prior actions required before the scenario begins.

## 4. Operational workflows

- **Flow** — numbered steps describing user actions and the system's responses. - **Postconditions** — the state of the system after a successful flow. - **Exceptions** — alternative outcomes and how the system handles them. - **Screens touched** — primary pages used during execution (used for screen-reference cross-checking).

## 5. Compliance and audit posture

Scenario IDs use a role-prefix convention so a scenario reference like "SC-A02" or "T-04" is self-locating. The Admin track is `SC-A0x` (`SC` = scenario, `A` = administrator); customer flows use the `CS-NNN` prefix; role-specific scenarios use a single-letter role prefix (M-, SA-, T-, AC-, PA-, HR-, R-, CC-, CP-). Universal preconditions across every scenario: the user has an active account in the seeded or live system, has logged in at `https://salisauto.net` (or `http://localhost:5000` in development), and the appropriate role has been assigned via the `userRoleBranch` join. Default seeded password for all staff is `password123` (changed on first login at Profile → Security).

## 6. Risk and exposure analysis

--- **Actors:** System Administrator. **Preconditions:** Fresh tenant deployment, master admin credentials in hand. Admin logs in at `/login` with master credentials (`admin@salisauto.com` / `password123`). Navigates to Settings → System Configuration.

## 7. Stakeholder map

Enters Garage Profile: business name, logo upload, address, city, country, CR (Commercial Registration) number. Adds Branch Locations: for each branch enters name, address, phone, branch-manager assignment, service-bay count, operating hours. Selects Subscription Plan from `STARTER` / `PRO` / `ENTERPRISE`. Configures Payment Gateways: Stripe (publishable + secret keys) and / or PayPal (client ID + secret).

## 8. Implementation checklist

Configures SMS: Twilio (Account SID, Auth Token, Twilio Phone Number — must be `+966` for Saudi). Configures Email: GetResponse API key, default `from` address, default `reply-to`. Toggles Feature Flags for the tenant (AI Chatbot, Predictive Maintenance, Parts Marketplace, Video Estimates, Barcode Scanner, Customer Portal). Saves and verifies in System Info that all integrations show "connected".

## 9. KPIs and observability

**Postconditions:** Garage fully configured. Tenant is ready for staff onboarding (SC-A02). **Exceptions:** - Invalid Stripe / PayPal credentials → system surfaces validation error; admin re-enters. - TRN (Tax Registration Number) fails 15-digit validation → admin corrects.

## 10. Roadmap and open questions

- SMS test message to admin's own phone fails → admin verifies Twilio number, region, and sender ID against Saudi telco compliance. **Screens touched:** `/login`, `/dashboard`, `/system-settings`, `/integrations`, `/system-info`, `/vat-settings`, `/zatca-settings`. **Actors:** System Administrator (or HR Manager with override). **Preconditions:** SC-A01 complete.

## Practical use cases

1. **Theme 01 Saudi Regulatory compliance review** - Use this expansion to brief auditors and regulators on the User Workflows Scenarios Persona By Persona Librar surface.
2. **Implementation partner enablement** - KSA channel partners can use this as a single-document briefing on the User Workflows Scenarios Persona By Persona Librar module's Theme 01 Saudi Regulatory angle.
3. **Internal training** - Engineering, ops, and compliance teams can use this expansion to align on the User Workflows Scenarios Persona By Persona Librar architecture from a Theme 01 Saudi Regulatory lens.

## Related topics

- Brief and full-topic counterparts for `User Workflows Scenarios Persona By Persona Librar` (if canonical slots exist).
- Theme overview `00_theme_overview.md` for `theme_01_saudi_regulatory`.
- Other expansions in the same theme bucket: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`.

## Sources

- `_ORGANIZED/overview/user_workflows_scenarios_persona_by_persona_library_v2.md`

## Audiences

- Compliance officers and theme 01 saudi regulatory subject-matter experts.
- Implementation partners and KSA channel teams.
- Internal engineering, operations, and product leadership.
