# Partner Portal Design: Co-Sell Visibility, MDF, and Deal Registration

## Executive Summary

The SalisAuto/SLIS-GMS Partner Portal is the digital front door for resellers, integrators, and service partners. It must deliver three core capabilities: co-sell visibility (so partners and direct reps see the same pipeline), Marketing Development Fund (MDF) request workflows, and deal registration with conflict-of-interest detection. A well-designed portal reduces channel friction by 40-60% and increases partner-sourced revenue. This document specifies portal information architecture, role-based access, deal-registration logic, MDF approval flows, and success metrics. The portal is the single source of truth for the partner relationship.

## Table of Contents

1. Portal Information Architecture
2. Co-Sell Visibility and Shared Pipeline
3. Deal Registration Workflow
4. MDF Request and Approval
5. Partner Onboarding and Self-Service
6. Analytics, Reporting, and Governance
7. Use Cases
8. Related Topics, Sources, Audiences

## 1. Portal Information Architecture

The portal is organized around five top-level zones, each with role-restricted sub-sections. The architecture prioritizes "fewest clicks to value" - a partner rep should be able to register a deal in under 90 seconds.

```
+---------------------------------------------------------+
|                  PARTNER PORTAL (SLIS-GMS)              |
+---------------------------------------------------------+
| DASHBOARD | DEALS | MDF | LEARN | SUPPORT | RESOURCES   |
+---------------------------------------------------------+
| Dashboard:   KPIs, alerts, deal status, MDF balance     |
| Deals:       Register, view pipeline, co-sell board     |
| MDF:         Request, track, claim, history             |
| Learn:       Certification, courses, exams              |
| Support:     Tickets, knowledge base, escalations       |
| Resources:   Price lists, configurators, marketing      |
+---------------------------------------------------------+
```

Each zone enforces role-based access control (RBAC). The portal recognizes five roles: Partner Admin, Partner Sales Rep, Partner Marketing, Partner Technical, and Partner Finance. SalisAuto-internal roles (Channel Manager, Channel Ops, Finance Reviewer) operate from the same data model via the internal CRM/PRM bridge.

## 2. Co-Sell Visibility and Shared Pipeline

Co-sell visibility is the portal's most strategically important feature. When a partner registers a deal and SalisAuto direct sales sees the same record, channel conflict drops dramatically.

| Field | Visible to Partner | Visible to SalisAuto Rep | Editable By |
|-------|---|---|---|
| Customer name | Yes | Yes | Partner (creator) |
| Estimated deal size | Yes | Yes | Partner |
| Stage / probability | Yes | Yes | Both (with audit) |
| Competitive notes | Yes | Yes | Both |
| End-customer contact | Yes | Yes | Partner |
| SalisAuto internal margin | No | Yes | Internal only |
| Channel comp percentage | Yes | Yes | Read-only |

The co-sell board uses a Kanban metaphor (Discover -> Qualify -> Propose -> Negotiate -> Closed-Won/Lost). Partner-sourced deals carry a green badge; direct-sourced co-sell carries a blue badge; "neutral" deals (where attribution is disputed) carry a yellow badge and trigger the dispute workflow described in document 23.

```
DISCOVER  -> QUALIFY -> PROPOSE -> NEGOTIATE -> CLOSED
[green]      [green]    [blue]     [yellow]     [green]
  3            5          2           1            8
```

A "deal whisper" feature notifies the assigned SalisAuto rep within 15 minutes of partner registration, including a one-click "accept co-sell" button. If the rep doesn't accept or contest within 48 hours, co-sell is auto-confirmed.

## 3. Deal Registration Workflow

Deal registration protects partner investment in opportunity development. The workflow has six steps:

1. Partner selects customer (from CRM lookup; new customer creates a stub).
2. Partner enters estimated ARR/TCV, products, expected close date.
3. System runs duplicate-check against existing pipeline (customer + product + 90-day window).
4. If duplicate found, system shows conflict resolution screen.
5. Channel Ops reviews registrations above $250K within 1 business day.
6. Approved registrations lock in protected margin/MDF eligibility for 120 days.

```
+-------------+    +-------------+    +-------------+
| Partner     | -> | Duplicate   | -> | Channel Ops |
| submits     |    | check       |    | review      |
+-------------+    +-------------+    +-------------+
                         |                  |
                         v                  v
                   +-------------+    +-------------+
                   | Conflict?   |    | Approved /  |
                   | -> dispute  |    | Declined    |
                   +-------------+    +-------------+
```

Auto-approval rules: deals under $50K, customers with no prior SalisAuto activity, and partners with Gold or Platinum tier auto-approve. The 120-day protection window is renewable if partner shows documented progress (meeting notes, proposal sent, etc.).

## 4. MDF Request and Approval

The MDF module operationalizes co-marketing investment. Partners request funds tied to specific campaigns (webinars, field events, content syndication, paid ads). The approval workflow is calibrated to request size:

| Request Size | Approver | SLA |
|---|---|---|
| Under $5K | Channel Manager | 2 business days |
| $5K - $25K | Regional Channel Director | 5 business days |
| $25K - $100K | VP Channel | 10 business days |
| Over $100K | CRO + Finance | 15 business days |

Each request requires: campaign description, target audience, expected leads/pipeline impact, budget breakdown, proof-of-execution plan, and matching partner contribution (typically 50/50). Post-event, partner uploads receipts and lead lists; claim is paid within 30 days of complete documentation.

Annual MDF budgets allocate to partners based on prior-year sourced revenue, tier, and strategic priority. A Gold partner with $5M sourced revenue might receive $250K MDF (5% allocation). The portal shows a real-time balance: requested, approved, executed, claimed, remaining.

## 5. Partner Onboarding and Self-Service

New partners self-onboard via a guided 8-step wizard: company profile -> contract acceptance -> banking/tax setup -> team invitations -> certification enrollment -> price list access -> co-sell preferences -> first deal registration. Time-to-first-registration is a KPI; the target is under 14 days.

Self-service eliminates 70% of inbound channel manager queries: tier benefits, comp calculations, MDF balance, certification status, marketing assets, NFR (Not-For-Resale) license requests, and quote generation are all self-served.

## 6. Analytics, Reporting, and Governance

The portal exposes three analytics layers:

- **Partner self-view:** their own pipeline, MDF, certifications, ranking against tier requirements.
- **Channel Manager view:** their book of partners, leaderboards, MDF utilization, deal-reg quality, dispute frequency.
- **Executive view:** total partner-sourced revenue, MDF ROI, tier mix evolution, partner NPS.

Governance includes quarterly access reviews (terminated partner users de-provisioned within 24 hours), audit logs for every deal-reg edit, and SOC2-aligned data handling. The portal carries a "partner data exit" feature: a departing partner can download their pipeline and contact history within 30 days of contract termination.

## Use Cases

**UC-1: New partner registers first deal.** Lebanese reseller "Beirut Auto Solutions" registers a $180K deal with a Tripoli fleet operator. Duplicate-check finds no conflict. Channel Ops auto-approves (Gold tier). The assigned SalisAuto rep accepts co-sell within 4 hours; partner and rep coordinate via the deal-page comment thread.

**UC-2: MDF for regional event.** Kazakhstan partner requests $40K for an Almaty automotive expo booth. Request routes to Regional Channel Director, who approves with conditions (must capture 200+ leads, share lead list within 7 days post-event). Claim paid 22 days after event, 6 leads converted to deals worth $310K.

**UC-3: Co-sell conflict resolution.** Pakistan partner registers Karachi deal; direct rep had been working same account for 6 months but never logged activity. Yellow-badge dispute triggers escalation per document 23. Resolution: 50/50 split on commission, partner retains MDF eligibility.

## Related Topics

- Document 22: Partner Business Reviews
- Document 23: Partner Dispute Resolution
- Document 24: Partner Enablement Curriculum
- Document 25: Partner Sales Comp Alignment

## Sources

- SalisAuto Channel Charter v3.2 (internal)
- Forrester PRM Wave 2025
- SLIS-GMS CRM data model (internal Confluence)
- Partner Advisory Board minutes Q4 2025

## Audiences

VP Channel, Channel Operations, Partner Admins, IT/Product (portal build team), Finance (MDF controls), Legal (data exit & contracts).
