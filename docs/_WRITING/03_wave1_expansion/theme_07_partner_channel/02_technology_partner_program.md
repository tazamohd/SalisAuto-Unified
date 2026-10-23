# Technology Partner Program — Foundation, Build, Drive

> **Theme 7 sub-topic.** The Technology Partner Program is SalisAuto's structured framework for Independent Software Vendors (ISVs), integration partners, hardware vendors, and AI/ML providers who build technical integrations with the platform. The three-tier ladder — Foundation, Build, Drive — escalates partner commitment, technical investment, and SalisAuto co-investment in parallel. This document codifies the tier qualification requirements, benefits per tier, certification curriculum, sandbox access, co-marketing motions, joint go-to-market structures, and the partner-portal infrastructure that makes the programme operationally sustainable.

---

## Executive Summary

A SaaS platform that aspires to be the operating system for the Saudi-and-GCC automotive aftermarket needs an integration surface that is broader than its own engineering team can build. Tyre-pressure monitoring sensors, OBD-II diagnostic dongles, augmented-reality repair-guidance headsets, AI-driven damage-assessment tools, EV battery-health analytics, fleet-telematics platforms, body-shop estimating systems, paint-mix robotics, IoT bay-occupancy sensors, voice-driven service-advisor assistants, accounting-system bridges, marketing-automation integrations, and a hundred other adjacent capabilities are each their own ISV opportunity. Each integration delivers customer value that SalisAuto could not build at the same fidelity. The Technology Partner Program is the framework that turns this fragmented ISV universe into a structured, governed, financially-modelled programme. The three tiers — **Foundation** (free, self-service certification, listed in the marketplace), **Build** (active co-development, structured co-sell, dedicated technical resources), and **Drive** (named strategic alliance, joint roadmap, executive sponsorship, material co-marketing) — escalate commitment in both directions. Foundation gets a partner approximately five working days to onboard; Drive takes six to twelve months and an executive negotiation. The programme operates a Partner Portal (deal registration, asset library, certification tracking, support), a fully-provisioned Sandbox (sample data, integration stubs, test endpoints), a five-domain Certification Curriculum (Platform Architecture, Integration Patterns, Security & Compliance, Vertical Knowledge, Solution Selling), a co-marketing fund scaled by tier (zero / SAR 50K / SAR 150K), and a joint-GTM motion that includes the SalisAuto App Marketplace listing, co-branded sales materials, and (at Drive tier) joint customer-advisory programmes. The programme is the structural answer to product breadth: SalisAuto builds the core; partners build the long tail.

---

## Table of Contents

1. Why a Technology Partner Programme
2. The Three-Tier Ladder — Foundation, Build, Drive
3. Tier Qualification Requirements
4. Benefits by Tier
5. Certification Curriculum
6. Sandbox and Technical Resources
7. The Partner Portal
8. Co-Marketing Programme
9. Joint Go-to-Market Mechanics
10. Sample Technology Partner Agreement Structure
11. Use Cases — How the Programme Operates
12. Related Topics and Adjacent Documents
13. Sources
14. Audiences

---

## 1. Why a Technology Partner Programme

The SalisAuto platform spans 156+ modules across 18 navigation groups. Each module is the surface for an integration opportunity. A workshop running the platform has an effective integration surface in dozens of dimensions: their accounting system (QuickBooks, Xero, Sage, FreshBooks integration already shipping; expansion to regional systems like Tally and ZohoBooks pending); their diagnostic tools (Bosch ESI[tronic], Snap-on Verus, Launch X-431); their tyre-balancing equipment; their alignment equipment; their paint-mix systems; their body-shop estimating systems (Audatex, Solera, GT Motive); their CRM if separate from the bundled CRM; their marketing-automation if they prefer Mailchimp or Klaviyo over the bundled stack; their loyalty-programme platform if customised; their HRMS if Enterprise; their telematics provider for fleet customers (Geotab, Samsara, Cartrack); their security/CCTV systems; their fuel-management systems for fleet; their EV-charging infrastructure for EV-equipped bays; their insurance integration for body shops; their OEM portal for dealer service departments. Building all of these natively is impossible. Building none of them leaves the customer with a fragmented experience that erodes the "unified ecosystem" positioning pillar. The answer is a structured Technology Partner Programme that delivers integration coverage at scale.

The strategic value of the programme compounds in three directions. First, **product moat**: integrations are switching-cost amplifiers. A workshop with twelve integrations live is materially harder to displace than one with two. Second, **vertical depth**: certain verticals — body shop, fleet, EV, dealer service — require specific integrations that are deal-breakers if absent. Technology Partner Program is how SalisAuto delivers those integrations without burning core-engineering capacity. Third, **partner-led demand generation**: a Drive-tier partner with their own customer base brings their customers to SalisAuto as part of a joint solution narrative.

The programme is governed by the Partner Engineering Lead (a role in Engineering reporting to the VP Engineering, with dotted-line to the Head of Channel) and operationally executed by a Partner Engineering team that grows from one FTE in Year 1 to five FTEs by Year 3.

## 2. The Three-Tier Ladder — Foundation, Build, Drive

The three tiers are positioned along three dimensions: **partner commitment** (what the partner invests), **SalisAuto commitment** (what SalisAuto invests), and **commercial structure** (how the relationship monetises).

```
TECHNOLOGY PARTNER PROGRAMME — Three-Tier Ladder

┌─────────────────────────────────────────────────────────────┐
│                                                             │
│   FOUNDATION  ──►  BUILD  ──►  DRIVE                        │
│                                                             │
│   Open    Application  Negotiated                           │
│   Free    Approved     Executive-sponsored                  │
│   5 days  6 weeks      6–12 months                          │
│                                                             │
│   ────────  ────────  ────────                              │
│   FOUNDATION                                                │
│   - Self-service signup                                     │
│   - Read-only API access                                    │
│   - Sandbox tenant (basic)                                  │
│   - Listing in App Marketplace (post-certification)         │
│   - No co-marketing budget                                  │
│   - Async support only                                      │
│   - Free                                                    │
│                                                             │
│   ────────  ────────  ────────                              │
│   BUILD                                                     │
│   - Application + acceptance                                │
│   - Read-write API access                                   │
│   - Webhook subscriptions                                   │
│   - Sandbox tenant (full feature set)                       │
│   - Premium listing in App Marketplace                      │
│   - SAR 50K co-marketing budget (50/50 match)               │
│   - Quarterly business review                               │
│   - Dedicated Partner Engineer (shared)                     │
│   - Inclusion in 2 SalisAuto marketing campaigns/year       │
│   - Annual fee: SAR 25K (waived in Year 1 of partnership)   │
│                                                             │
│   ────────  ────────  ────────                              │
│   DRIVE                                                     │
│   - Executive negotiation                                   │
│   - All Build benefits +                                    │
│   - Custom API surfaces (partner-specific endpoints)        │
│   - Joint product roadmap (under NDA, quarterly)            │
│   - SAR 150K co-marketing budget (50/50 match)              │
│   - Monthly business review + executive QBR                 │
│   - Named Partner Engineer (dedicated)                      │
│   - Co-branded marketing campaigns                          │
│   - Joint customer advisory board seat                      │
│   - Annual partner summit speaker slot                      │
│   - Press-release rights (with mutual approval)             │
│   - Joint solution architecture (PoC funding)               │
│   - Annual fee: SAR 100K                                    │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

The ladder is **promotion-oriented** — Foundation partners can apply to Build after demonstrating six months of active integration use, three or more shared customer wins, and a documented investment commitment. Build partners can apply to Drive after twelve months of Build partnership, ten or more shared customer wins, demonstrated co-marketing ROI, and strategic alignment review at the Partner Council. There is no automatic progression; each tier movement is an explicit governance decision.

The ladder is also **demotion-capable** — Drive partners who fail to maintain the activity baseline (joint sales motion, co-marketing participation, regular QBRs) can be moved to Build or Foundation tier at the annual review. Demotion is rare but its existence is intentional; it prevents the Drive tier from accumulating partners who once mattered but no longer engage.

## 3. Tier Qualification Requirements

### 3.1 Foundation Tier

**Application:** Online self-service form. **Approval:** Automated after legal-document acceptance and identity verification.

Requirements:
- Legal entity (corporation, LLC, or equivalent) with verifiable registration
- Acceptance of Foundation Tier Agreement (standard terms, non-negotiable)
- Acceptance of Data Processing Addendum (DPA) covering PDPL, GDPR equivalents
- Designated technical contact (engineer with email + phone)
- Designated business contact
- A product or technology with stated relevance to the automotive aftermarket
- Sandbox-tenant signup
- Completion of asynchronous Foundation Certification module (≈4 hours)

Foundation tier is designed to be permeable — any credible ISV, hardware vendor, or technology provider can become a Foundation partner within a working week. The friction is intentionally low because the programme depends on broad participation to seed a vibrant App Marketplace.

### 3.2 Build Tier

**Application:** Online application form + supporting documentation. **Approval:** Partner Council review within four weeks.

Requirements (in addition to Foundation):
- Twelve months of operating history as a Foundation partner OR demonstrable equivalent depth from prior SalisAuto-platform-equivalent integration work
- At least one shipped integration with documented customer use
- Demonstrated technical capability (architecture review by Partner Engineering)
- Commercial commitment to joint go-to-market (executive sign-off from partner)
- Partner-side product roadmap shared under NDA
- Annual fee SAR 25,000 (waived in Year 1 of partnership)
- Designated marketing contact and committed co-marketing campaign plan
- Completion of Build Certification track (≈20 hours, including hands-on labs)

The Partner Council review covers: strategic alignment with SalisAuto roadmap, market signal (is this integration something multiple customers ask for), partner viability (is the partner business stable enough to invest in), and channel-conflict assessment (does the partner compete with SalisAuto in any segment).

### 3.3 Drive Tier

**Application:** Executive-led negotiation, no online application. **Approval:** Partner Council approval + Executive Leadership Team approval.

Requirements (in addition to Build):
- Twelve months of demonstrated Build partnership
- Ten or more shared customer wins (customers using both products together)
- Demonstrated co-marketing ROI from at least two campaigns
- Strategic alignment (the partnership materially changes the strategic position of one or both companies)
- Executive sponsorship (named C-level sponsor at partner)
- Annual fee SAR 100,000
- Commitment to joint product roadmap (under NDA, quarterly)
- Commitment to joint customer-advisory-board participation
- Senior technical resource committed (Architect-level partner engineer)
- Press-release approval rights mutually executed

Drive partnerships are deliberately rare. The strategic target is three Drive partners by end of Year 2, six by end of Year 3, twelve by end of Year 5. The rarity is itself a benefit — being a Drive partner means meaningful executive engagement and material co-marketing investment that gets diluted if the tier is over-populated.

## 4. Benefits by Tier

The benefit structure is designed to make tier movement commercially attractive. Each tier introduces benefits that materially affect the partner's ability to drive their own business through SalisAuto.

### 4.1 Technical Benefits

| Benefit | Foundation | Build | Drive |
|---|---|---|---|
| Sandbox tenant access | Yes (basic) | Yes (full) | Yes (full + custom) |
| Read-only API access | Yes | Yes | Yes |
| Read-write API access | No | Yes | Yes |
| Webhook subscriptions | No | Yes | Yes |
| Custom API surfaces | No | No | Yes |
| Rate limits | Standard | Elevated | Custom |
| Pre-release API access | No | Beta access | Alpha access |
| Dedicated Partner Engineer | No | Shared | Named |
| SLA on Partner Engineering response | 5 business days | 1 business day | 4 business hours |
| Architecture review sessions | Self-service docs | Quarterly | Monthly |
| PoC funding (joint customer) | No | No | Up to SAR 100K/yr |

### 4.2 Commercial Benefits

| Benefit | Foundation | Build | Drive |
|---|---|---|---|
| App Marketplace listing | Yes (basic) | Premium | Featured |
| Co-marketing budget | Zero | SAR 50K/yr (50/50) | SAR 150K/yr (50/50) |
| Joint marketing campaigns | No | 2 per year | 6+ per year |
| Co-branded sales collateral | No | Yes (templates) | Yes (custom) |
| Press release rights | No | With approval | With approval |
| Partner Summit speaker slot | No | Audience attendance | Speaker slot |
| Customer Advisory Board seat | No | No | One seat |
| Sales-team SPIFs (partner-attributed deals) | No | No | Optional |

### 4.3 Strategic Benefits

| Benefit | Foundation | Build | Drive |
|---|---|---|---|
| Quarterly Business Review | No | Yes | Yes (executive) |
| Product roadmap visibility | Public docs | Quarterly under NDA | Quarterly + standing channel |
| Strategy alignment session | No | Annual | Quarterly |
| Joint strategic-planning input | No | Limited | Yes |
| Executive sponsor at SalisAuto | None | VP Engineering | C-level |

## 5. Certification Curriculum

The certification curriculum is structured across five domains, each domain has Foundation / Build / Drive depth tiers. A partner's individuals (not the partner-company) hold certifications; certifications expire annually and require a delta module to recertify.

### 5.1 Domain 1 — Platform Architecture

**Foundation:** Overview of SalisAuto platform architecture (4 hours): the 18 navigation groups, the 24-role RBAC model, multi-tenancy, Arabic/English bilingualism, the AWS deployment posture, the API surface (REST and webhook), authentication (OAuth2, OIDC), and data-model fundamentals.

**Build:** Deep-dive on multi-tenant architecture (10 hours): tenant isolation, data-segregation guarantees, performance characteristics, error handling patterns, integration patterns (sync vs async), idempotency, retry semantics.

**Drive:** Internal architecture access under NDA (variable, typically 20–40 hours): the actual platform architecture, scaling considerations, roadmap, and design rationale. Drive partners attend an internal architecture review series.

### 5.2 Domain 2 — Integration Patterns

**Foundation:** Standard integration patterns (4 hours): pulling data via REST, subscribing to webhooks, pushing data via mutation APIs, file-based imports/exports, OAuth2 user-context vs service-account models.

**Build:** Advanced integration patterns (10 hours): event-driven architecture, eventual-consistency handling, conflict resolution, idempotent processing, retry-and-backoff strategy, observability of integration runs, partner-owned UI surfaces (embedded apps), pre-built integration kits.

**Drive:** Custom integration surface design (variable): joint design of partner-specific endpoints, deep system extensibility, embedded partner UI as first-class platform components.

### 5.3 Domain 3 — Security & Compliance

**Foundation:** Security fundamentals (2 hours): API authentication and authorisation, scope-based access, PDPL and GDPR basics, data classification, the SalisAuto data-handling policy.

**Build:** Compliance deep-dive (6 hours): PDPL detailed requirements, ZATCA invoicing implications for integrations, audit-log requirements, encryption-in-transit and at-rest, vulnerability-disclosure programme.

**Drive:** Joint compliance posture (variable): joint completion of security questionnaires for enterprise customers, joint SOC 2 alignment, joint penetration-testing programmes, regulatory-engagement collaboration.

### 5.4 Domain 4 — Vertical Knowledge

**Foundation:** Automotive-aftermarket basics (4 hours): typical workshop workflow, job-card lifecycle, parts requisition, customer-experience touchpoints, the role of insurance, OEMs, fleet, and EV in the workshop's customer mix.

**Build:** Vertical-specific deep dives (variable, 6 hours per vertical the partner serves): body-shop workflow and insurance claims, fleet management and SLA-based service contracts, EV diagnostics and safety, OEM dealer service department processes, quick-lube high-throughput operations.

**Drive:** Co-developed vertical playbooks: drive-tier partners often co-author the SalisAuto vertical playbooks with their specific market knowledge embedded.

### 5.5 Domain 5 — Solution Selling

**Foundation:** Sales-narrative basics (2 hours): how SalisAuto positions, the four positioning pillars, the ROI walk-through, the three subscription tiers.

**Build:** Joint-sale enablement (6 hours): how to position the integrated solution, joint-discovery question patterns, the joint demo flow, objection handling, ROI calculation with integrated benefits, pricing-and-packaging interactions.

**Drive:** Strategic sales motion (variable): joint key-account management training, joint pursuit team formation, joint pricing approval flows, joint contract-template usage.

### 5.6 Certification Delivery

Foundation certifications are delivered through an asynchronous LMS (Learning Management System), accessible via the Partner Portal. Build certifications include both asynchronous content and live cohort-based labs (run quarterly). Drive certifications are bespoke and often involve onsite training at SalisAuto offices or at the partner's offices.

Each certification ends in a knowledge-check exam (80% pass), a hands-on lab exercise, and a capstone (e.g., demonstrate a sample integration end-to-end). Certified individuals are listed in the Partner Portal with their certification status; partners can use the certification status in their own marketing (e.g., "Certified on SalisAuto Build tier").

## 6. Sandbox and Technical Resources

The Sandbox is the central infrastructure that makes the technical motion possible. Each partner — Foundation, Build, or Drive — gets one or more dedicated Sandbox tenants. The Sandbox is a fully-functional SalisAuto tenant pre-populated with realistic sample data.

### 6.1 Sandbox Data

The sample tenant represents a fictional workshop in Riyadh with the following data shape: 10 service bays, 12 technicians, 240 sample customers, 380 sample vehicles (spanning ten OEMs and twenty models, year-range 2010–2025), 60 sample jobs in various states (booked, in-progress, awaiting-parts, completed, invoiced), 3,000 SKU parts catalogue, 12 months of historical financial data, sample loyalty-programme membership, sample insurance-claim records, sample fleet-customer SLAs, sample OEM-warranty records.

The data is refreshed weekly with the prior week's randomised events appended so the Sandbox reflects an active workshop. Refresh is non-destructive (any partner-created data persists), but the sample-data layer is updated.

### 6.2 Sandbox Connectivity

The Sandbox is accessible via the same API surface as production: REST endpoints, webhook subscriptions, embedded-UI iframes, file import/export. The Sandbox API uses a separate authentication scope so a partner can develop against the Sandbox without risking production-credential exposure.

The Sandbox includes test endpoints for partner-provided destinations: a partner can register a webhook URL pointing at their development environment and receive sandbox events for testing. The Sandbox also exposes a "Replay" facility — a partner can request the Sandbox to replay specific event sequences (a job-card state machine traversal, a parts requisition, a customer-portal interaction) to deterministically test integration behaviour.

### 6.3 Developer Documentation

The developer documentation lives at `developers.salisauto.com` (planned) and provides: API reference (OpenAPI 3.0 spec with interactive try-it-out), webhook event catalogue, authentication and authorisation guides, integration pattern recipes (common integration scenarios with full code samples in TypeScript, Python, and PHP), SDK downloads (TypeScript and Python SDKs at minimum), versioning and deprecation policy, status page (production uptime + partner-API specifically), and a changelog (per-version delta documentation).

The developer documentation surface is engineered to be discoverable through search (SEO-indexed for technical queries), navigable through a clear taxonomy, and operationally trustworthy (every published integration sample has an automated test in CI that confirms it still works against the current API). The cost of bad documentation is directly translatable to partner abandonment; the cost of good documentation pays back through reduced support load and faster partner integration time-to-first-success.

### 6.4 Technical Support

Foundation partners use community support (a public forum and the documentation search). Build partners get access to a partner-specific Slack channel where the SalisAuto Partner Engineering team responds within one business day SLA. Drive partners get direct access to their named Partner Engineer with a four-business-hour SLA on technical questions.

## 7. The Partner Portal

The Partner Portal at `partners.salisauto.com` (planned) is the operational nerve centre for the indirect motion across all partner categories, including Technology Partners. The portal includes:

- **Dashboard** — high-level view of partnership health: tier status, certifications current/expiring, recent activity, KPIs.
- **Deal Registration** — register pre-sale opportunities to claim partner-attribution, see registration status, view SalisAuto-direct conflicts.
- **Lead Distribution** — receive leads referred by SalisAuto to partners with matching capability.
- **Asset Library** — sales decks (template + co-branded variants), one-pagers per vertical, integration demo videos, customer case studies, technical white papers, ROI calculators, comparison sheets vs. competitors. Assets are versioned and partner-downloads tracked.
- **Certification Tracking** — per-individual certification status, in-progress courses, exam results, recertification due-dates.
- **Sandbox Management** — provision/refresh sandbox tenants, manage sandbox users, view sandbox usage analytics.
- **Marketing Hub** — co-marketing campaign workspace: campaign brief templates, asset upload, joint-campaign performance metrics, co-marketing-fund balance and approvals.
- **Commission / Economics Ledger** — for partners with commercial flows (referral fees, co-sell rebates), the running ledger of accrued and paid commission, with downloadable statements.
- **Support Tickets** — interface for technical and commercial issues with SLA tracking.
- **News & Roadmap** — partner-specific news feed (new product features, partner spotlight, programme updates) and roadmap visibility (NDA-gated for Build and Drive).

The portal is engineered as a separate web application from the main SalisAuto platform (different subdomain, different auth context, different design system) but reuses platform components and APIs where appropriate. The build investment is approximately one engineer-quarter for v1; ongoing maintenance is approximately 0.25 FTE.

## 8. Co-Marketing Programme

The co-marketing programme is the funded engine of joint demand generation. The mechanics differ by tier.

### 8.1 Build Tier Co-Marketing

Build partners get SAR 50,000 of annual co-marketing fund, matched 50/50 by the partner. Total annual joint marketing spend is therefore SAR 100,000 per Build partner.

Approved spend categories:
- Joint webinars (production cost, promotion cost, attendee-acquisition cost)
- Joint white papers (writing, design, distribution)
- Joint customer case studies (production cost, video, PR)
- Co-branded one-pagers and pitch decks (design cost)
- Joint trade-show presence (booth costs, branded materials)
- Joint digital advertising (Google Ads, LinkedIn, Meta) targeting shared ICP
- Joint email campaigns to partner-and-SalisAuto opt-in lists

Spend is approved against a campaign plan. The partner submits a campaign brief through the Partner Portal; the SalisAuto Marketing team reviews and approves within five business days. Spend is reimbursed to the partner against documented receipts, or paid directly by SalisAuto to vendors with partner attribution.

Build partners are expected to complete at least two co-marketing campaigns per year. Annual review at the Partner Council considers co-marketing ROI as one of the tier-maintenance criteria.

### 8.2 Drive Tier Co-Marketing

Drive partners get SAR 150,000 of annual co-marketing fund, matched 50/50 by the partner. Total annual joint marketing spend is therefore SAR 300,000 per Drive partner.

In addition to the Build categories, Drive partners can fund:
- Co-branded video productions (case-study videos, brand films)
- Joint event production (workshop tours, customer summits)
- Joint analyst-relations activities (briefings with Gartner, IDC, Forrester)
- Joint PR campaigns (coordinated press releases, joint media tours)
- Joint customer-advisory programmes (advisory-board events, customer dinners)
- Sponsorship of SalisAuto Partner Summit

Drive partners are expected to complete at least six campaigns per year and to participate in at least one joint customer event annually.

### 8.3 Co-Marketing ROI Tracking

Every co-marketing campaign carries attribution tracking: UTM codes on digital campaigns, dedicated landing pages, custom registration forms for webinars and events, and downstream pipeline-and-revenue attribution back through the SalisAuto CRM. The Partner Portal surfaces a campaign-by-campaign ROI report so partners can see the pipeline and revenue their campaigns generated.

The ROI bar for Build partners is approximately 3:1 pipeline-to-spend within twelve months. For Drive partners, 5:1 over a longer window. Campaigns that miss the bar trigger a planning conversation but do not auto-disqualify the partner; consistent under-performance is part of the annual tier-review consideration.

## 9. Joint Go-to-Market Mechanics

The joint GTM motion has several structured elements that distinguish a Drive partnership from a Build partnership.

### 9.1 Joint Discovery and Demo

A Drive-partner joint discovery call involves both SalisAuto and the partner's pre-sales engineers, with a coordinated discovery script that maps customer pain to the integrated solution. A joint demo follows that demonstrates the integrated workflow — for example, a fleet telematics vendor's data flowing into the SalisAuto Predictive Maintenance Dashboard with the predictive-maintenance work-order being created in the SalisAuto job-card system from a telematics-detected fault code.

The joint demo is a tangible artifact: a recorded video and a live-demo script that any joint pursuit can use. Drive partners co-produce two to four joint demo flows per year.

### 9.2 Joint Pursuit Teams

Drive-partner deals over a threshold value (typically SAR 500,000 of annual contract value) form a joint pursuit team: a SalisAuto AE, a SalisAuto SE, a partner AE, a partner SE, and an executive sponsor from each party. The team operates under a documented joint-pursuit plan, has shared CRM visibility, and meets weekly during active pursuit.

### 9.3 Joint Pricing and Commercial Negotiation

Joint pursuits often involve joint pricing — a bundle that combines SalisAuto subscription with partner product/service at a discounted joint price. The bundle pricing requires approval from both parties' commercial-approval flows. SalisAuto's joint-pricing latitude is set by tier: Build partners can bundle up to 15% discount on SalisAuto pricing for joint pursuits; Drive partners can bundle up to 25% with Partner Council approval.

### 9.4 Joint Customer Success

Joint customers are joint customer-success accountabilities. The Customer Success Manager assigned to the customer coordinates with the partner's customer-success counterpart on a documented cadence (typically monthly for the first six months, then quarterly). Joint customer health-scores roll up to both companies' executive reviews.

### 9.5 The App Marketplace Listing

All certified partner integrations appear in the SalisAuto App Marketplace, a customer-facing surface inside the platform that workshops use to discover and install integrations. Marketplace listings include: integration name, partner name, description, screenshots, supported workflows, customer reviews and ratings, installation instructions, and pricing (if the integration is paid). Foundation partners get basic listings; Build partners get Premium listings (enhanced presentation, search-ranking boost); Drive partners get Featured listings (homepage placement, editorial spotlight rotation).

## 10. Sample Technology Partner Agreement Structure

The standard Build Tier Agreement is presented below as a term sheet. The Foundation Agreement is shorter and simpler; the Drive Agreement is negotiated bilaterally.

```
BUILD-TIER TECHNOLOGY PARTNER AGREEMENT — Term Sheet
─────────────────────────────────────────────────────

PARTIES
  Partner:       [Partner legal entity]
  SalisAuto:     [SalisAuto legal entity]

TERM
  Initial:       24 months from Effective Date
  Renewal:       12-month auto-renew unless 60-day notice
  Termination:   60-day notice for convenience
                 Immediate for material breach (cured 30 days)

FEES
  Annual fee:    SAR 25,000 (waived in Year 1 of partnership)
  Co-marketing:  SAR 50,000/year from SalisAuto, matched
                 50/50 by Partner

GRANTS
  License from SalisAuto to Partner:
    - Use of SalisAuto APIs per Developer Terms
    - Use of SalisAuto trademarks per Brand Guidelines
    - Right to call themselves "Build Tier Technology Partner"
    - Listing in App Marketplace (Premium tier)

  License from Partner to SalisAuto:
    - Use of Partner product per documented integration scope
    - Use of Partner trademarks in co-marketing per Brand Guidelines
    - Right to demonstrate integration in SalisAuto marketing

OBLIGATIONS — PARTNER
  - Maintain working integration through API changes
  - Provide technical support per documented partner-support SLA
  - Participate in 2+ co-marketing campaigns per year
  - Provide named technical and business contacts
  - Maintain at least one Build-Certified individual
  - Annual Joint Business Plan review

OBLIGATIONS — SALISAUTO
  - Provide API access per Developer Terms
  - Provide Sandbox tenant
  - Provide dedicated Partner Engineer (shared)
  - 1 business day SLA on technical questions
  - Quarterly Business Review
  - 90 days advance notice on breaking API changes
  - App Marketplace Premium listing

DATA PROCESSING
  Standard DPA addendum executed
  PDPL, GDPR compliance maintained on both sides

INTELLECTUAL PROPERTY
  Each party retains all rights to its pre-existing IP
  Jointly-developed materials owned per documented split
  No assignment of IP without explicit written agreement

CONFIDENTIALITY
  Mutual NDA with 5-year survival post-termination
  Roadmap information under enhanced NDA

NON-COMPETE / EXCLUSIVITY
  No exclusivity granted in either direction
  Partner free to integrate with SalisAuto competitors
  SalisAuto free to integrate with Partner competitors
  Non-circumvention: no soliciting joint customers off-platform

CHANGE CONTROL
  Material agreement changes require Partner Council approval
  + Partner executive signoff
  30-day notice on non-material changes

DISPUTE RESOLUTION
  Good-faith negotiation 60 days
  Binding arbitration under DIFC or KSA rules
  KSA commercial courts (Riyadh) as last resort

GOVERNING LAW
  Kingdom of Saudi Arabia
```

The agreement is a starting template; specific terms (annual fee, co-marketing fund, custom API access, exclusivity provisions for narrow markets) can be negotiated within documented latitude. Drive-tier agreements typically run twenty to forty pages of negotiated terms and address joint roadmap, joint customer commitments, joint communications, joint compliance, and executive escalation paths.

## 11. Use Cases — How the Programme Operates

### Use Case 1 — Foundation Onboarding of a Diagnostic-Tool Vendor

Snap-on Saudi Arabia operates a regional distribution of Snap-on diagnostic tools. They want to build an integration that pushes Snap-on diagnostic-scan data into SalisAuto job cards. A Snap-on engineer signs up at the Partner Portal, accepts the Foundation Agreement, signs the DPA, and completes the Foundation Certification online in two days. They receive Sandbox credentials. They build a v1 integration in three weeks using the documented webhook and REST endpoints. The integration is reviewed by Partner Engineering for security and technical compliance and approved. The integration appears in the App Marketplace as a Foundation-tier listing. Six workshops install it in the first month. Snap-on tracks customer signal and submits a Build-tier application after six months of demonstrated use.

### Use Case 2 — Build Partnership with a Fleet Telematics Provider

Cartrack operates fleet-telematics services in KSA. They had a prior Foundation partnership with SalisAuto for fifteen months and twenty installed customers. They apply for Build tier and are approved. A Joint Business Plan is signed: two co-marketing webinars per year (one for fleet managers, one for workshop operators), a joint white paper on predictive-maintenance ROI, and joint trade-show presence at the LEAP conference. Cartrack pays the SAR 25K annual fee (Year 2 onward; waived Year 1). The co-marketing budget of SAR 50K SalisAuto + SAR 50K Cartrack funds three campaigns in Year 1 of Build tier, generating SAR 1.8M in joint pipeline and SAR 450K of closed-won within twelve months. Cartrack's Build-tier individual completes Build Certification within two months. The partnership is reviewed at the annual Joint Business Plan refresh.

### Use Case 3 — Drive Partnership with an AI Damage-Assessment Vendor

A regional AI vendor (hypothetical: "VisualClaim") provides AI-driven vehicle-damage assessment from photographs, used in body-shop and insurance contexts. They have a Build-tier partnership for two years with twenty-eight shared customers. They are nominated for Drive tier promotion. The Partner Council reviews and approves. A six-month negotiation between executive teams concludes with a Drive Agreement that includes: SAR 100K annual fee, joint product roadmap covering integration of VisualClaim's API with SalisAuto's body-shop module, joint customer-advisory programme involving five customer body-shops, named C-level sponsors at each company, monthly executive QBR, SAR 150K co-marketing budget (SalisAuto-matched), and a joint press release announcing the strategic partnership. The partnership materially accelerates SalisAuto's body-shop vertical traction in Year 3.

### Use Case 4 — Foundation-to-Build Promotion

An accounting-integration ISV operates a SalisAuto-to-Tally bridge as a Foundation partner. They have been live for eight months with forty-five workshops using their bridge. They apply for Build tier promotion citing forty-five active customers, three customer case studies, and a year-on-year revenue from the bridge of SAR 180K. The Partner Council reviews: strategic alignment (high — Tally is the most-requested accounting integration in the Saudi mid-market); market signal (strong — customer ask volume is documented); partner viability (acceptable — the ISV has three engineers and stable revenue); channel conflict (none — SalisAuto does not plan a native Tally bridge). Build tier is approved. The ISV begins Build certification and joins the next quarter's Build cohort.

### Use Case 5 — Drive Partner Joint Pursuit of a Major Body-Shop Chain

A 14-branch body-shop chain in the Eastern Province is evaluating SalisAuto. The VisualClaim Drive-partner team and SalisAuto direct team form a joint pursuit. A joint discovery call uncovers: chain processes 3,800 claims/month, the manual damage-assessment is a bottleneck and is the chain's primary operational pain. A joint demo demonstrates: VisualClaim AI estimate generation from customer-submitted photos flowing into SalisAuto job-card creation with automatic Tawuniya / Bupa claim pre-population. The joint pricing bundle is: SAR 4M annual SalisAuto Enterprise subscription + SAR 2M annual VisualClaim subscription, bundled at SAR 5.5M (an 8% effective bundle discount). The chain signs in Q2; the integration deployment runs five months across the seven canonical Enterprise phases. The joint customer-success cadence runs for the first year.

## 12. Related Topics and Adjacent Documents

- `00_theme_overview.md` — channel-mode taxonomy, ecosystem strategy, governance.
- `01_b2b_parts_network_economics.md` — the marketplace dynamics that mirror many of the technology-partner-programme dynamics for the parts-supplier category.
- `03_reseller_var_program.md` — the reseller programme that often overlaps with Technology Partner relationships when a partner is both a technology partner and a reseller of SalisAuto subscriptions.
- `04_implementation_partner_network.md` — the implementation partner programme that complements the Technology Partner programme on the services side.
- `_TOPIC_FULL/10_integrations.md` — the integration catalogue that this programme expands.
- `_TOPIC_FULL/04_platform_architecture.md` — the technical architecture that partners build against.

## 13. Sources

- `_ORGANIZED/business/financials_and_gtm.md` — B2B Partnership Strategy, technology-partner reference (diagnostic-tool vendors), technical-integration collaboration model.
- `_TOPIC_FULL/03_financials_pricing_and_gtm.md` — partner-types enumeration (diagnostic-tool vendors as a named category).
- `TOPIC_EXPANSION_OPPORTUNITIES.md` — Theme 7 sub-topic enumeration of Foundation/Build/Drive tiers.
- `_ORGANIZED/technical/` — platform architecture documentation referenced by the certification curriculum.

## 14. Audiences

- **Partner Engineering Lead** — primary owner of the technical partner programme.
- **Head of Channel** — programme owner and Partner Council chair.
- **Partner Engineers** — daily technical interface with partners.
- **Build-tier and Drive-tier Partners** — primary external consumers of this document.
- **Marketing Team** — operates the co-marketing programme.
- **Sales Engineers (SEs)** — participate in joint discovery and demo motions.
- **Product Management** — interfaces with Drive partners on joint roadmap.
- **Executive Leadership** — Drive-tier negotiation and quarterly executive QBR participation.

---

*Theme 7 / Sub-topic 2 — Technology Partner Program — Foundation, Build, Drive*
