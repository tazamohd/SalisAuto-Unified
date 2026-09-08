# Onboarding by Persona

| | |
|---|---|
| **Audience** | Customer success managers, implementation consultants, sales engineers, trainers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_training_curriculum.md](01_training_curriculum.md) · [02_certification_program.md](02_certification_program.md) · [../10_Customer_Support_and_Experience/01_support_model_and_tiers.md](../10_Customer_Support_and_Experience/01_support_model_and_tiers.md) · [../06_Feature_Modules_and_Requirements/03_user_stories_by_role.md](../06_Feature_Modules_and_Requirements/03_user_stories_by_role.md) |

## Summary

A three-bay independent garage and a twelve-branch chain should not receive the same onboarding script. This document defines five persona-specific onboarding paths (single-bay independent, multi-bay independent, multi-branch chain, fleet or corporate, insurance partner-linked), the activation criteria for each, how the path is chosen at intake, the tooling that tracks it, and the anti-patterns to avoid. It also maps each path to the training tracks its users should complete.

## The five paths

| Path | Persona | Timeline | Cadence | Owner |
|---|---|---|---|---|
| A Single-bay independent | Small owner-operator | 7 days | High-touch WhatsApp | Shared CSM pool (1:200) |
| B Multi-bay independent | Larger owner (for example 10 bays) | 14 days | Onboarding call plus weekly | Named CSM (1:100) |
| C Multi-branch chain | Chain owner | 90 days | Steering committee | Named CSM plus Customer Success lead |
| D Fleet or corporate | Fleet manager | 60 days | Enterprise solutions engineer | Named CSM plus SE |
| E Insurance partner-linked | Claims adjuster or network manager | 30 days | Insurance workflow | Named CSM |

## Path A: single-bay independent

| Window | Activities |
|---|---|
| Day 0 | Welcome email and WhatsApp template; self-serve setup wizard; optional 20-minute call |
| Days 1 to 3 | Daily WhatsApp check-in; branding, first customers and vehicles; first job card walkthrough |
| Days 4 to 7 | First ZATCA invoice issued; customer-portal QR poster generated and printed; activation met |
| Days 8 to 30 | Weekly WhatsApp pulse; day-30 review (15 minutes) with health and NPS pulse |

Training: Orientation plus Service Advisor track for the owner; Technician track if staff exist.

## Path B: multi-bay independent

| Window | Activities |
|---|---|
| Day 0 | Welcome email, WhatsApp, onboarding call scheduled |
| Day 1 | 60-minute call; tenant configured; users invited (manager, accountant, technicians); first job card with the team; first customer and vehicle imported |
| Days 2 to 7 | Daily WhatsApp pulse; technician PWA installations; parts inventory setup; first ZATCA invoice and customer-portal flow |
| Week 2 | 30-minute check-in; permissions tightened; reporting walkthrough |
| Day 30 | 60-minute review; activation; renewal-likelihood score; expansion conversation |
| Days 60 and 90 | Monthly check-in; first QBR at day 90 |

Training: Orientation for all; Manager, Service Advisor, Technician, and Accountant tracks by role.

## Path C: multi-branch chain

Five-phase, 90-day rollout with a chartered steering committee:

| Phase | Timing | Content |
|---|---|---|
| 0 Discovery and contracting | Week 0 | Steering committee chartered; HQ-to-branch hierarchy designed |
| 1 Pilot branch | Weeks 1 to 3 | One branch live end to end |
| 2 Wave rollout | Weeks 4 to 10 | Remaining branches in waves |
| 3 Stabilisation | Weeks 11 to 13 | Issues closed; reporting tuned |
| 4 Optimisation and QBR | Months 4 to 6 | Consolidated reporting; process improvements |
| 5 Steady state | Month 7+ | Monthly check-ins and QBRs |

Stakeholders: executive sponsor (COO or CFO), project owner (operations manager), branch managers, head-office accountant, IT if internal. Special tasks: HQ-to-branch hierarchy, SSO integration, accounting export to the head-office system, multi-branch reporting customisation, brand standards across branches. This path aligns with the 8-to-10-month enterprise and franchise implementation model for the largest networks.

Training: Branch Manager certification for every branch manager; Accountant track for head office; Admin track for the internal IT owner.

## Path D: fleet or corporate

| Window | Activities |
|---|---|
| Days 0 to 30 | Procurement and contract finalisation; security questionnaire; DPA, MSA, and SLA signed; implementation kickoff |
| Days 31 to 45 | Tenant and integrations configured; vehicle master imported from the fleet system; driver and vehicle assignments mapped; fleet reporting customised; test invoicing |
| Days 46 to 60 | Soft go-live; daily executive-sponsor contact; consolidated billing verified |

Training: VIP client portal walkthrough for fleet staff; Accountant track for the corporate finance contact.

## Path E: insurance partner-linked

| Window | Activities |
|---|---|
| Day 0 | Partner workflow confirmed; claim-linked job-card templates enabled |
| Days 1 to 14 | Adjuster access configured; damage-assessment and photo flows tested; first claim invoice in sandbox |
| Days 15 to 30 | First live insurance-claim invoice approved and settled; reporting to the partner verified |

## Activation criteria per path

| Path | Activation |
|---|---|
| A | 5 job cards, 1 invoice, 1 customer-portal view |
| B | 10 job cards, 5 invoices, 2 users, 1 customer-portal view |
| C | Every branch with at least 5 job cards; multi-branch consolidation viewed once; 1 chain-wide invoice |
| D | Vehicle master imported; 10 fleet invoices issued; executive sponsor reviewed reporting |
| E | First insurance-claim invoice approved and settled |

Anyone not activated by day 21 (paths A and B) receives a concierge intervention.

## Choosing the path at intake

1. Inbound signup categorised by ideal-customer-profile fit.
2. Demo discovery confirms the path.
3. Pilot signup reconfirms.
4. Day-0 welcome routes by path.

Tooling: a CRM field for onboarding path; CSM dashboard filtered by path; path-specific email and WhatsApp templates; activation tracking per path.

## Anti-patterns

- Treating a chain as a single-tenant onboarding.
- Treating a single-bay garage as enterprise and over-burdening it with calls.
- Skipping the activation check.
- Not assigning a named CSM on Standard and Premium tiers.

## Internal new-hire onboarding (SALIS AUTO staff)

| Day | Activities |
|---|---|
| 1 | Accounts, acceptable-use and IP agreements signed, handbook sections 01 and 11 read |
| Week 1 | Orientation track in the sandbox; functional section of the handbook; shadow a CSM call or a sprint review |
| Week 2 to 4 | Role track completed and assessed; first supervised deliverable; security training |
| Day 30 | Manager check-in; 30-60-90 goals agreed |

## Open items

- Ratio targets (1:200 shared pool, 1:100 named) `[to confirm]` against current CSM headcount.
- Confirm insurance-partner workflow tooling for path E.
