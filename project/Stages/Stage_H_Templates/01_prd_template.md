# PRD Template

| | |
|---|---|
| **Audience** | Product managers, engineering leads, designers, QA, customer success reviewers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_release_checklist_template.md`, `../../2/prd.md`, `../../2/user-stories.md`, `../Stage_K_Team_Organization_Pack/02_raci_matrix.md` |

## Summary
This template mirrors the section structure of the live SALIS AUTO product requirements document so that a feature-level or module-level PRD reads like a slice of the master document. It covers vision, personas, scope, requirements, workshop lifecycle, compliance, UX, RBAC, pricing impact, KPIs, roadmap, assumptions, and dependencies. The worked example is a feature PRD for customer status notifications.

## Purpose and when to use
Write a PRD for any change that touches more than one module, adds a role or permission, changes a compliance behaviour, or needs a release note. Small fixes need a ticket, not a PRD. The PRD is the input to the release checklist.

## Fill-in structure (mirrors the master PRD)

| # | Section | What to write for a feature PRD |
|---|---|---|
| 1 | Executive summary | The feature in three sentences and the decision it needs |
| 2 | Product vision and strategy | Which strategy block and OKR it serves |
| 3 | Target users and personas | Personas affected, from the 24 roles and the portal users |
| 4 | Product scope | In scope, out of scope, later |
| 5 | Feature requirements by domain | Numbered requirements with acceptance criteria |
| 6 | Workshop lifecycle | Where in the job-card lifecycle it acts |
| 7 | ZATCA compliance | Any effect on invoices, QR, clearance, archive |
| 8 | User experience requirements | Screens, RTL, mobile, accessibility |
| 9 | RBAC and authorisation | Roles, actions (view / create / edit / delete / approve), approval ceilings |
| 10 | Pricing and packaging | Which tier includes it |
| 11 | Success metrics and KPIs | Leading and lagging metrics with baselines |
| 12 | Release roadmap | Phases and dates |
| 13 | Assumptions and constraints | Technical and business |
| 14 | Dependencies and integrations | Internal modules, external services (named by env var, never by value) |
| 15 | References | Links to briefs, plans, designs |

Acceptance criteria are written as "Given / When / Then" and each maps to at least one test.

## SALIS AUTO worked example: customer status notifications (feature PRD)

### 1. Executive summary
Send the customer an Arabic-first WhatsApp or SMS message at each job-card status change (received, diagnosed, approved, in progress, ready), with a portal link. Reduces "is my car ready" calls, which cost service advisors 20+ hours a week. Decision needed: ship WhatsApp Business templates first and SMS as fallback.

### 2. Vision and strategy
Serves the Accessible pillar (24/7 self-service) and the Y1 objective of logo retention above 90%. Supports the ROI model line of a 60% no-show reduction.

### 3. Personas
Service advisor (BRANCH scope, `/dashboard`), receptionist, call centre agent, customer portal user (`/client/dashboard`), VIP client. Owner sees the notification log in reports.

### 4. Scope
- In: status-change triggers; bilingual templates; opt-out; delivery log; portal deep link.
- Out: marketing campaigns (handled by the marketing automation module); voice calls.
- Later: push notifications in the customer mobile PWA.

### 5. Requirements (excerpt)
| ID | Requirement | Acceptance criterion |
|---|---|---|
| R1 | Trigger on job-card status transition | Given a job card moves to Ready, when the customer has a valid phone, then a message is queued within 5 seconds |
| R2 | Phone numbers enforced to E.164 `+966` format | Given a stored number without country code, when a message is queued, then it is normalised or rejected with a logged reason |
| R3 | Template in Arabic by default, English on customer preference | Given a customer with preferred language English, when a message sends, then the English template is used |
| R4 | Opt-out honoured | Given a customer opted out, when a status changes, then no message is sent and the log records "suppressed" |
| R5 | Delivery status recorded | Given provider callbacks, when delivery succeeds or fails, then the log shows the state per message |

### 6. Workshop lifecycle
Acts at each transition of the job-card lifecycle; no change to estimate approval or invoicing logic.

### 7. ZATCA compliance
No effect on invoice generation. The "invoice ready" message links to the portal where the ZATCA-compliant invoice with QR is shown.

### 8. UX
Template preview in settings with RTL rendering; message text follows the messaging matrix (for example "سيارتك جاهزة للاستلام."). Portal link opens the customer PWA. WCAG 2.1 AA on the settings screen.

### 9. RBAC
| Role | View log | Edit templates | Approve sending |
|---|---|---|---|
| Owner / General Manager | Yes | Yes | Yes |
| Branch Manager | Yes | Yes | Yes |
| Service Advisor | Yes | No | Automatic on status change |
| Receptionist, Call Centre Agent | Yes | No | No |
| Customer | Own messages | Opt-out only | n/a |

### 10. Pricing and packaging
Included in all tiers; message volume cost is a third-party cost line (SMS and WhatsApp providers).

### 11. KPIs
| Metric | Baseline | Target |
|---|---|---|
| Inbound status calls per branch per week | `[to confirm]` | down 50% at day 60 |
| No-show rate | `[to confirm]` | down 60% (ROI model reference) |
| Delivery success rate | n/a | above 98% |

### 12. Roadmap
Phase 1 WhatsApp templates and log; Phase 2 SMS fallback; Phase 3 PWA push.

### 13. Assumptions and constraints
WhatsApp Business template approval times vary; customers must consent at intake; messages contain no financial figures beyond the invoice link.

### 14. Dependencies
Messaging provider credentials referenced by environment variable name only (for example the Twilio and WhatsApp settings); customer portal; job-card module; PDPL consent record.

## Open items
- Set baselines for calls per branch and no-show rate from two design partners `[to confirm]`.
- Confirm the WhatsApp Business template approval owner.
