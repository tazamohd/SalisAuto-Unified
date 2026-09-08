# Key-Person Risk and Continuity

| | |
|---|---|
| **Audience** | CEO, COO, CISO, General Counsel, board chair, Head of People Operations, function heads who own succession trees |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_founder_succession_plan.md`, `01_exit_optionality.md`, `../21_Crisis_Management_and_Business_Continuity/04_tabletop_exercise_library.md`, `../11_Team_Training_and_Certification/` |

## Summary

SALIS AUTO is a founder-led company that depends on a small group of people holding customer relationships, codebase ownership, regulatory know-how and signing authority. This document treats talent as a continuity surface in the same way the BCP treats infrastructure: it identifies the key persons, maps single points of expertise, defines the succession tree and shadow programme, fixes what must exist before any loss, and gives the first-24-hours runbook for a sudden executive loss. The founder-specific estate and family layer lives in the companion succession plan.

## 1. Scope: what counts as executive loss

| Variant | Notice | Reversible | Response variant |
|---|---|---|---|
| Sudden death | None | No | Full activation |
| Medical incapacitation | Hours to days | Maybe | Acting role, watchful wait |
| Amicable resignation | 30 to 90 days | Yes | Structured handover |
| Hostile resignation | 0 to 7 days | No | Activation plus legal posture |
| Arrest or detention | None | Maybe | Activation, legal and comms |
| Voluntary sabbatical | Months | Yes | Acting role with a return path |

The hardest cases are sudden death and hostile departure: no handover window, immediate ambiguity, and a clock on external communication.

## 2. Key-person matrix and dependency map

The matrix is held in a restricted database (CEO, COO, CISO, General Counsel, board chair). As of May 2026 it named 14 individuals:

| Function | Role | ID | Replacement window |
|---|---|---|---|
| Executive | CEO | KP-001 | 30 days (acting) |
| Executive | COO | KP-002 | 30 days (acting) |
| Executive | CTO | KP-003 | 60 days (interim) |
| Executive | CFO | KP-004 | 60 days (interim) |
| Executive | CISO | KP-005 | 90 days (interim) |
| Executive | General Counsel | KP-006 | 60 days (interim) |
| Engineering | Principal architect | KP-007 | 90 days |
| Engineering | Lead SRE | KP-008 | 60 days |
| Engineering | ZATCA integration lead | KP-009 | 120 days |
| Engineering | Marketplace platform lead | KP-010 | 90 days |
| Product | Head of Product | KP-011 | 60 days |
| Customer | Head of Customer Success | KP-012 | 60 days |
| Sales | Head of Sales | KP-013 | 60 days |
| Operations | Remote operations director | KP-014 | 90 days |

The replacement window is the estimated time to bring a substitute to competence assuming internal succession with a handover; where no internal successor is plausible it assumes external hiring.

Beyond named people, the dependency map tracks knowledge nodes and rates each red, amber or green every quarter:

| Dependency | Rating (Q1 2026) | Mitigation |
|---|---|---|
| ZATCA Phase 2 integration knowledge (KP-009 plus one tangential engineer) | Red | Paired engineer onboarding in progress |
| Largest-customer senior-buyer relationship (single CS owner) | Red | Joint account management with Head of CS for the top three customers |
| CFO finance-stack knowledge | Red | Interim cover viable; documentation gap to close |
| KSA payment rails (Mada, gateway integrations) held by one engineer not on the matrix | Amber | Add to matrix and pair `[to confirm]` |
| Production vault sole authoriser (CTO) | Amber | Emergency-access kits held by CEO and COO |

People on the matrix should know they are critical; people not on it should not feel devalued. The Head of People Operations handles those conversations individually.

## 3. Succession tree and shadow programme

Every key role has a primary (current holder), a secondary (steps in for hours to days) and a tertiary (steps in if both are unavailable or if the secondary needs development first).

| Role | Secondary | Tertiary |
|---|---|---|
| CEO | COO | Board-appointed interim |
| COO | Head of Operations | CEO |
| CTO | Principal architect | Head of Engineering |
| CFO | Head of Finance | External CFO from the network |
| CISO | Head of Security Engineering | External virtual CISO |
| General Counsel | Senior Legal Counsel | External counsel partner |

Function heads (Engineering, CS, Sales, Product, remote operations) maintain the same three-layer tree for their non-executive key roles.

Board-pre-authorised continuity resolutions, so a sudden CEO incapacity never creates a governance vacuum:

- The COO may act as CEO for up to 30 days without board action.
- The CEO may appoint a named successor as acting COO for up to 30 days.
- The board chair may call an emergency board meeting on 24 hours' notice, held virtually.

Shadow programme, which turns the tree from nominal into real:

1. Executive secondaries attend the primary's key meetings monthly; operational secondaries more often.
2. Secondaries hold read-only or low-stakes access to the systems the role uses.
3. A quarterly handover-readiness conversation between primary and secondary.
4. Once a year the secondary takes the seat for one week (executive) or longer (operational) while the primary is on extended leave.
5. An acting-role allowance applies when a secondary acts for more than 14 days.

## 4. Pre-loss readiness kit

The single biggest predictor of survival is what was done in advance. The kit must contain:

- [ ] Named successors per role, reviewed annually
- [ ] Signing-authority bench matrix, with alternates already registered on the Commercial Registration (re-registration otherwise takes 7 to 14 days)
- [ ] Sealed envelope at a notary holding root credentials, cloud root MFA and code-signing keys, recoverable by two named officers under a defined trigger (never copied into any document)
- [ ] Key-person insurance in force
- [ ] Buy-sell agreement between shareholders
- [ ] Founder will and estate plan (see `02_founder_succession_plan.md`)
- [ ] Power-of-attorney plan
- [ ] Communications template library (staff, customers, investors, press, family-approved statement)
- [ ] One executive-loss tabletop per year (the Q4 exercise)

Saudi-specific traps: founder shares held personally fall under Sharia inheritance apportionment unless structured through a holding entity; bank mandates freeze on sudden loss unless joint signatories or a holding structure exist; CR signatory changes are not same-day.

## 5. First 24 hours runbook

The Crisis Management Team activates on confirmation. Two tracks run in parallel and are never mixed: continuity (acting roles, signing, customers, bank, media) and dignity (family liaison, condolences, funeral, bereavement support).

| T+ | Action |
|---|---|
| 0h | Event confirmed by family or authority |
| 0h30 | Board chair called and convenes the CMT |
| 1h | Virtual CMT meeting: confirm facts, no leaks |
| 2h | Acting CEO identified per the succession plan |
| 3h | Family liaison appointed, separate from comms |
| 4h | Small senior leadership group informed |
| 6h | Bank notified, accounts protected |
| 8h | All-hands internal announcement |
| 12h | Top 20 customers contacted proactively |
| 16h | Major investors and board informed |
| 20h | Media holding statement issued |
| 24h | Grief and counselling support opened |

Activation authorities:

| Trigger | Authority | Action |
|---|---|---|
| Death certified | Board chair | Activate acting CEO |
| Medical incapacitation | Chair plus two directors | Activate acting CEO, time-boxed |
| Resignation accepted | Chair | Name acting, begin search |
| Arrest or criminal charge | Chair plus Legal | Suspend, name acting |

CEO succession runs in three stages: immediate acting (24 to 72 hours, COO, keep the trains running, no strategy pivots or major hires and fires); interim (3 to 6 months, board-confirmed with a broader mandate, recruiter engaged); permanent (board search committee, internal candidates fairly considered). Above-threshold deals need board approval until the permanent CEO is seated.

## 6. Knowledge externalisation

Key persons owe the company documentation, not just presence:

- Runbooks for every production-critical procedure, reviewed quarterly.
- Architecture decision records for the ZATCA signing pipeline, payment rails and tenancy isolation.
- Customer relationship notes in the CRM, not in personal inboxes.
- Decision log entries for founder-level decisions.
- Vault ownership with at least two named recovery holders for every critical item.

The Q4 tabletop scores whether these artefacts were findable and usable by the secondary without the primary in the room.

## Open items

- Add the payment-rails engineer to the key-person matrix and assign a pair `[to confirm]`.
- Confirm that CR-registered alternates exist today for the CEO and CFO signing roles `[to confirm]`.
- Decide whether founder shares should move into a holding entity to avoid automatic inheritance apportionment; legal advice required.
- Confirm the acting-role allowance rate in the compensation policy.
