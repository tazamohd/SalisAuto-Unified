# Customer Data Platform (CDP) Architecture at SalisAuto and SLIS-GMS

## Executive Summary

A Customer Data Platform is the durable, identity-resolved, governance-aware substrate that lets every customer-facing team act on the same customer reality. Without one, marketing sees a different customer than sales does, customer success sees a different customer than finance does, and personalisation, segmentation, journey orchestration, and analytics all degrade into approximations. SalisAuto and SLIS-GMS are standing up a CDP whose role is identity resolution, profile unification, real-time event ingestion, governed activation to downstream tools, and PDPL-aware consent enforcement. This document specifies the build vs buy decision (we are using Segment for ingestion and routing, with our own profile store), the architecture, the identity-resolution rules, the activation pattern, and the discipline that keeps the CDP from becoming a data swamp.

## Table of Contents

1. The CDP's Role and Why We Need One
2. The Architecture
3. Identity Resolution
4. Event Schema and Profile Schema
5. Activation, Audiences and Journey Orchestration
6. Governance, Consent and PDPL
7. Practical Use Cases
8. Related Topics
9. Sources
10. Audiences

---

## 1. The CDP's Role and Why We Need One

A CDP is not a data warehouse, a CRM, or a marketing automation platform; it overlaps with each. The CDP's distinctive function: real-time, identity-resolved, governance-aware unification of customer events and traits, with activation pipes to every tool that talks to the customer.

The case for it at SalisAuto and SLIS-GMS:

- We have at least 14 systems that collect or hold customer data (web, app, contact centre, service centre POS, CRM, billing, claims, marketing automation, support, community, channels, partner portals, plus the data warehouse and the data lake).
- Each system has its own concept of "customer," its own keys, its own consent flag.
- Customer success, marketing, sales, and finance routinely look at the same customer through different windows and arrive at different conclusions.
- Personalisation efforts (file 09) are bounded by the worst-resolved profile.
- PDPL subject-rights requests (access, deletion, portability) are slow and risky because the answer requires manual reconciliation.
- The customer health score (file 11) and advocacy metrics (file 18) require a unified profile to compute.

## 2. The Architecture

We adopt a "composable CDP" approach: best-of-breed ingestion and routing on top of our own profile store, rather than a single-vendor monolith. The decision and its trade-offs are recorded in an ADR (Architecture Decision Record).

```
┌──────────────────────────────────────────────────────────────┐
│ SOURCES                                                       │
│ Web, App, POS, CRM, Billing, Claims, Support, Marketing,     │
│ Community, Partner portals, Email, SMS, Channel integrations │
│   ↓ events (Segment Connections / RudderStack for some apps) │
├──────────────────────────────────────────────────────────────┤
│ INGESTION + ROUTING (Segment)                                │
│ - Standardised event schema                                  │
│ - Consent enforcement at ingest                              │
│ - Routing to downstream destinations                         │
│   ↓                                                           │
├──────────────────────────────────────────────────────────────┤
│ IDENTITY RESOLUTION + PROFILE STORE (Internal)               │
│ - Identity graph                                             │
│ - Unified profile table                                      │
│ - Trait computation                                          │
│ - Governance metadata                                        │
│   ↓                                                           │
├──────────────────────────────────────────────────────────────┤
│ ACTIVATION                                                   │
│ - Reverse ETL to CRM, marketing automation, ads              │
│ - Audience APIs                                              │
│ - Real-time decisioning                                      │
│ - Analytics warehouse export                                 │
└──────────────────────────────────────────────────────────────┘
```

### 2.1 Why Segment for Ingestion

Segment's value is breadth of source / destination integrations (~ 400+), maturity of the event spec, ecosystem familiarity, and a defensible consent enforcement layer. We accept the dependency for the ingestion / routing layer and we own everything downstream.

### 2.2 Why Internal Profile Store

A vendor's "Profile Manager" tends to lock customer data into the vendor's schema and tooling. We hold profile data in our own warehouse and surface it via internal APIs. This keeps the strategic asset internal and lets us evolve the schema as the business does.

### 2.3 RudderStack as Backup Ingestion Path

For specific high-volume, high-cost event categories we have piloted RudderStack — open-source-friendly, self-hostable. The cost model is meaningfully better at very high volumes. We do not run both as primary; we keep RudderStack as a credible alternative and a negotiating posture.

## 3. Identity Resolution

Identity resolution is the central technical and policy problem of the CDP.

### 3.1 Identifier Types

| Identifier | Source | Strength |
|---|---|---|
| `customer_id` | CRM canonical | Strong (when present) |
| National ID / Iqama | Verified onboarding | Strong (PII sensitive) |
| Phone number | Many sources | Medium (changes; shared) |
| Email | Many sources | Medium (multiple per person) |
| Device ID | Mobile / web | Medium (re-installs) |
| Anonymous web ID | Pre-login | Weak (rotates) |
| Vehicle VIN | Service / claim | Strong but vehicle-not-person |

### 3.2 The Resolution Rules

Identity resolution is a stitching problem. The rules:

- A verified `customer_id` is the anchor when present.
- A national ID / Iqama match is treated as a strong join — high precision, PII-sensitive, restricted to authorised contexts.
- Phone number matches are accepted but flagged as "phone-stitched"; the downstream system knows the join is weaker.
- Email matches accepted with the same caveat.
- Device ID matches are accepted within a defined time window.
- A vehicle VIN identifies a vehicle, which belongs to a household, which may have multiple individuals; we never collapse household members through a VIN.
- Conflicts (two strong identifiers pointing different directions) are recorded as identity-graph conflicts and routed to a human reviewer.

### 3.3 Identity Graph

The identity graph is a versioned, time-aware graph: nodes are identifiers and people, edges are observed joins with timestamps and confidence. This lets us answer "who was this anonymous web visitor in March, given they later logged in in May" — and it lets us correctly handle a customer who switched phones in April.

## 4. Event Schema and Profile Schema

### 4.1 Event Schema

Every event has at minimum:

- `event_name` (canonical taxonomy)
- `timestamp`
- `user_id` (resolved) and `anonymous_id` (pre-login)
- `context` (device, IP-geolocation, app version, etc.)
- `properties` (event-specific)
- `consent` (snapshot of the customer's consent at the time of the event)

The event taxonomy is governed; new event names require a PR against the taxonomy repo, eyes from data engineering and analytics, and a downstream-impact note.

### 4.2 Profile Schema

The unified profile holds:

- Stable identity attributes (resolved IDs, household links)
- Traits (computed from events: tenure, last-service-date, lifetime spend, segment assignment)
- Preferences (language, channel preference, accessibility mode)
- Consent state (per purpose, with history)
- Subject-rights status (deletion requested, restriction in place)
- Derived AI scores (health score, churn score, advocacy tag)

Traits are computed in scheduled jobs (for slow-moving) and streaming jobs (for fast-moving like "currently in active service event"). The compute layer is documented; every trait has a definition and a freshness SLA.

## 5. Activation, Audiences and Journey Orchestration

### 5.1 Audience Construction

Audiences (e.g., "Mass consumer, L1 maturity, RFM 543, consent-marketing-yes") are constructed against the unified profile, versioned, and pushed to destinations.

### 5.2 Destinations

Reverse ETL pushes audiences and traits to:

- Marketing automation (campaign targeting, suppression lists)
- Ad platforms (where consent allows)
- CRM (CSM and AM visibility)
- Support tools (context for agents)
- In-product personalisation (file 09)
- Analytics warehouse (joined to other data sources)

### 5.3 Journey Orchestration

The CDP holds the journey state for orchestrated multi-step customer journeys (e.g., "post-acquisition L0 → L1 nurture, 6 steps over 60 days, branched by event response"). The orchestrator triggers actions through the same destinations; the journey state and the customer state stay in the CDP.

## 6. Governance, Consent and PDPL

### 6.1 Consent Capture and Enforcement

Every event ingested into the CDP carries the customer's consent state at the time of the event. The CDP enforces consent at every activation point: a destination only receives the customer if the customer consented to that purpose. This is the "consent enforcement at activation" pattern; it is more defensible than enforcing only at collection.

### 6.2 Subject Rights

The CDP is the system that answers "what do you have on me?" (access), "delete it" (deletion), and "send it to a competitor" (portability). The unified profile is the canonical answer; the activation log shows where data went; the lineage shows what was derived from it.

### 6.3 Retention

Profile retention is governed; events are summarised and aged. The default for raw events is 24 months; summarised traits persist for the contract life of the customer plus the retention required by tax / regulatory.

### 6.4 Auditability

Every consent change, every subject-rights action, every audience definition change, every destination push is logged with timestamp and actor. The auditor's question — "show me how this customer ended up in this campaign" — has a verifiable answer in seconds.

## 7. Practical Use Cases

**Use Case 1: A Subject Access Request Closed in Two Hours**

A customer files a PDPL access request. The CDP query returns the unified profile, the event history (within retention), the consent history, the audience memberships, and the destinations that received the customer's data. The DPO reviews, packages, and responds. Pre-CDP the same request took 11 days and involved seven systems.

**Use Case 2: A Cross-Channel Journey for L0 → L2 Activation**

A newly-acquired Mass consumer customer is at L0 (walk-in). The CDP recognises the acquisition event and triggers a 60-day journey: app-install push, first-service nudge, the in-app onboarding sequence, the activation-celebration moment when first self-serve transaction completes. The activation rate to L2 within 90 days rises from 21% to 38% over two quarters.

**Use Case 3: A Marketing Misfire Prevented**

A campaign targets "lapsed customers, 12+ months since last service." The CDP enforces consent at activation and removes 14% of the candidate audience who had withdrawn marketing consent. Pre-CDP, that 14% would have received the campaign and possibly filed PDPL complaints; with the CDP, the campaign ships to a consented audience and produces results without exposure.

## 8. Related Topics

- File 09: Segment-of-one personalisation (consumes profile)
- File 11: Customer health score design (computed in / from CDP)
- File 16: Customer segmentation strategy (CDP operationalises segments)
- File 18: Customer advocacy metrics (advocate cohort in CDP)
- Theme 04 file 18: AI for compliance auto-checks (validates CDP flows)
- Theme 04 file 16: LLM observability (joined to CDP for user_session_id)

## 9. Sources

- CDP Institute Real CDP framework
- Segment "Composable CDP" reference architecture
- RudderStack OSS documentation
- PDPL implementing regulations
- Internal ADR-187 (CDP architecture decision)
- Internal data lineage spec v2.4

## 10. Audiences

- **Primary**: Data Engineering, Marketing Ops, CS Ops, DPO
- **Secondary**: Product, AI Platform, Analytics
- **Tertiary**: Executive (architecture overview), Internal Audit
