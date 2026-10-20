# Cloud Marketplaces — AWS Marketplace, Microsoft AppSource, and Google Cloud Marketplace as a Distribution Channel

> **Theme 7 sub-topic.** Cloud marketplaces are an under-appreciated and over-performing channel for B2B SaaS — AWS Marketplace alone is on a multi-billion-dollar GMV trajectory, Microsoft AppSource and Azure Marketplace collectively serve millions of enterprise tenants through Microsoft's worldwide field, and Google Cloud Marketplace is growing rapidly in Saudi public sector and large-enterprise segments. For SalisAuto, cloud marketplaces are simultaneously a frictionless transaction channel (the customer's existing cloud committed-spend can pay for the SalisAuto subscription), a co-sell motion with the hyperscalers' field sales organisations, and a procurement-friendly path through the enterprise approval gauntlet. This document codifies the listing strategy, the co-sell economics, the technical requirements, and the partnership constructs across the three major marketplaces.

---

## Executive Summary

Cloud marketplaces compress the enterprise procurement cycle from months to days by aggregating vendor risk, payment, and contracting under a single hyperscaler-managed transaction surface. AWS Marketplace, Microsoft AppSource (paired with Azure Marketplace), and Google Cloud Marketplace each operate proprietary listing programmes, technical requirements, take-rate structures (3-15% varying by marketplace and product category), and co-sell mechanics with the hyperscaler's field organisation. For SalisAuto, the marketplace play unlocks three structural advantages: customers can apply existing cloud committed-spend against SalisAuto subscriptions (which materially changes the budget conversation in enterprise procurement), the hyperscaler field sales motion becomes an extension of SalisAuto's own sales motion (particularly powerful for Aramco, the ministries, and the SOE cluster who already have large committed-spend relationships with AWS and Microsoft), and the listing itself confers procurement-friendly validation (private offer, custom terms, multi-year contracts all operate inside the marketplace framework). The economic model is complex — listing fees are typically zero or modest, but the marketplace take-rate is 3% (with the AWS ISV Accelerate programme), 3-15% (AppSource), or 3-15% (GCP), and the customer's hyperscaler may demand additional retroactive co-sell discount in private-offer scenarios. The strategic recommendation is a phased listing programme: AWS Marketplace first (largest GCC market share, deepest Saudi public-sector reach via the AWS Riyadh region), Microsoft AppSource and Azure Marketplace second (Microsoft 365 enterprise penetration, Dynamics 365 integration adjacency), Google Cloud Marketplace third (selective for specific public-sector and high-tech-enterprise opportunities). This document codifies the listing strategy, the economics, the co-sell mechanics, and the sample partnership constructs.

---

## Table of Contents

1. The Cloud Marketplace Landscape — Strategic Context
2. AWS Marketplace — Listing Strategy and Economics
3. Microsoft AppSource and Azure Marketplace
4. Google Cloud Marketplace
5. Co-Sell Programmes and Hyperscaler Field Engagement
6. Listing Technical Requirements and Operational Posture
7. Sample Cloud Marketplace Partnership Term Sheet
8. Use Cases — How Marketplace Listings Compound
9. Related Topics and Adjacent Documents
10. Sources
11. Audiences

---

## 1. The Cloud Marketplace Landscape — Strategic Context

Cloud marketplaces have evolved from simple software catalogues into full-spectrum enterprise transaction surfaces with sophisticated co-sell, private-offer, and procurement-integration capabilities. The strategic logic for SalisAuto:

**Committed-spend channel.** Enterprises with multi-year hyperscaler commitments (Aramco, SABIC, the major ministries, large private-sector groups like Olayan and Alfanar) negotiate enterprise discount agreements with AWS, Microsoft, or Google that include a "consumption commitment" — a multi-year spend floor. Increasingly, hyperscalers credit marketplace purchases of partner software (like SalisAuto) against that commitment. The result: an enterprise CIO can buy SalisAuto through AWS Marketplace, the spend reduces their committed-spend deficit risk, and the procurement officer treats it as an extension of an already-approved purchase rather than as a new vendor relationship requiring full procurement onboarding.

**Procurement-friction collapse.** The procurement workflow for a new enterprise vendor through traditional contracting routinely takes 60-180 days (vendor onboarding, legal review, security review, tax registration validation, contract negotiation, signature). The procurement workflow through a hyperscaler marketplace where the vendor is already pre-approved often takes 7-30 days (often less than a week for sub-USD 50K transactions on AWS Marketplace). This is not marginal; it is dispositive on win-rates in time-sensitive deals.

**Hyperscaler field co-sell.** The AWS, Microsoft, and Google field sales organisations are extensively rewarded for marketplace sales. AWS sellers earn quota credit for ISV marketplace transactions in their accounts; Microsoft sellers earn similar credits under the Microsoft Cloud Solution Provider and Co-Sell programmes. When SalisAuto is listed and co-sell-ready, the hyperscaler field reps become a force multiplier — they proactively introduce SalisAuto into accounts where workshop-management or fleet-management problems surface in conversation.

**Listing-as-credibility.** A listed presence on AWS Marketplace or Microsoft AppSource confers procurement-friendly validation that closely resembles an OEM or certified-partner credential. Enterprise procurement and security teams treat marketplace-listed vendors with materially lower scrutiny because the marketplace has done baseline due diligence.

The marketplace landscape relevant to SalisAuto:

| Marketplace | Saudi market position | SalisAuto priority | Take-rate range |
|---|---|---|---|
| AWS Marketplace | Largest GCC cloud share; AWS Riyadh region | High (Year 1) | 3-15% (3% with ISV Accelerate) |
| Microsoft AppSource | M365 deep penetration; Dynamics 365 adjacency | High (Year 1-2) | 3-20% |
| Microsoft Azure Marketplace | Linked with AppSource; infra-led customers | Medium (Year 2) | 3-20% |
| Google Cloud Marketplace | Smaller share but high public-sector growth | Medium (Year 2) | 3-15% |
| Oracle Cloud Marketplace | Niche, finance/ERP focus | Low (Year 2-3) | 3-25% |
| IBM Cloud Catalog | Niche, mainframe-adjacent | Low (Year 3) | 3-25% |

The Year-1 priority is AWS Marketplace plus Microsoft AppSource; Year-2 adds Azure Marketplace and Google Cloud Marketplace.

## 2. AWS Marketplace — Listing Strategy and Economics

AWS Marketplace is the largest enterprise software marketplace globally and has particular relevance in the Saudi market: AWS opened the AWS Riyadh Region in 2024, the Saudi PIF holds equity in AWS Saudi operations, and large Saudi enterprises (Aramco, SABIC, multiple ministries) maintain enterprise discount programmes (EDPs) with AWS. The AWS commercial relationship in Saudi is structural and deep.

### 2.1 AWS Listing Categories

AWS Marketplace supports several listing models, each with different economics and technical posture:

**AMI-based listings** — for software delivered as Amazon Machine Images that customers deploy in their own AWS accounts. Not the right fit for SalisAuto (a multi-tenant SaaS).

**Container-based listings** — for containerised software deployed in customer Kubernetes clusters. Niche fit.

**SaaS Subscriptions** — for true multi-tenant SaaS where AWS Marketplace handles billing but the software runs in the vendor's own infrastructure. This is SalisAuto's primary listing path.

**SaaS Contracts** — for multi-year subscription contracts with flat-fee pricing. Often used for annual or multi-year enterprise deals.

**Professional Services** — for delivered services tied to the software. Useful as an adjunct listing for SalisAuto implementation services.

### 2.2 AWS Take-Rate Structure

AWS Marketplace's standard listing fee is the marketplace listing fee, which AWS charges on customer payments. The standard rate is 3% for ISVs enrolled in the AWS ISV Accelerate programme (with associated co-sell commitments), up to 15% in the standard rate without ISV Accelerate, with category-specific adjustments. The economics:

```
AWS MARKETPLACE TAKE-RATE — Example Calculation

Customer purchase: SAR 500,000 annual SalisAuto Pro subscription
  via AWS Marketplace SaaS Contract (1-year term)

Customer pays AWS:                  SAR 500,000

AWS Marketplace listing fee:
  Standard rate (non-ISV-Accelerate):  15% = SAR 75,000
  ISV Accelerate rate:                  3% = SAR 15,000

SalisAuto receives (with ISV Accelerate): SAR 485,000

Plus AWS may credit a portion of customer spend against
  customer's enterprise commitment with AWS, which means
  SalisAuto is competing for "share of committed spend" rather
  than incremental customer budget.
```

The 3% ISV Accelerate rate is contingent on SalisAuto's enrolment in the ISV Accelerate co-sell programme, which requires named AWS-partner-team engagement, joint pipeline reporting, and quota-credit reconciliation. The 12-point spread between the standard 15% rate and the 3% ISV Accelerate rate is the principal economic incentive to invest in the deeper co-sell relationship.

### 2.3 AWS Listing Mechanics

The AWS listing path:

1. **AWS Partner Network (APN) membership** — base requirement. SalisAuto registers as an APN partner (free).
2. **AWS Foundational Technical Review (FTR)** — assesses SalisAuto's platform against AWS architecture best practices, security posture, operational maturity. Pass is a prerequisite for marketplace listing.
3. **Marketplace listing creation** — SalisAuto creates the SaaS Subscription or SaaS Contract listing, including pricing model, EULA, listing copy, and pricing tiers.
4. **AWS approval and publication** — AWS Marketplace operations team reviews and publishes the listing (typical 2-4 weeks).
5. **ISV Accelerate enrolment** — once listed, SalisAuto can apply for ISV Accelerate. Approval involves a co-sell readiness assessment, named AWS partner-team assignment, and a Joint GTM Plan.
6. **AWS Competency** — for category-specific endorsement (e.g., AWS Industrial Software Competency, AWS Public Sector Solution Provider). Adds credibility and unlocks additional co-sell levers.

### 2.4 Private Offers and Enterprise Procurement

A critical AWS Marketplace feature for SalisAuto's enterprise motion is the Private Offer — a custom-priced, custom-term listing extended to a named customer through AWS Marketplace. Private Offers support multi-year terms, custom EULAs, flexible payment schedules, and bilateral negotiations — and they retain the procurement-friction advantages of standard marketplace transactions.

Use case pattern: SalisAuto negotiates a 3-year enterprise deal with a Saudi enterprise customer (custom pricing, custom service levels). Rather than executing the deal as a direct contract requiring full vendor-onboarding, the deal is executed as an AWS Marketplace Private Offer. The customer pays through AWS, applies the spend against their AWS EDP, treats the transaction as an extension of their existing AWS relationship. SalisAuto receives the contract value minus 3% marketplace fee.

## 3. Microsoft AppSource and Azure Marketplace

Microsoft operates two interrelated marketplaces — AppSource (focused on business applications, particularly Microsoft 365 and Dynamics 365 adjacencies) and Azure Marketplace (focused on Azure-deployed infrastructure and SaaS). For SalisAuto, both have relevance but AppSource is the principal listing target because:

- AppSource is the discovery surface for the millions of Microsoft 365 / Dynamics 365 enterprise tenants in the GCC.
- AppSource integrates with Microsoft's Co-Sell programme through the Microsoft Cloud Partner Programme, unlocking field co-sell.
- Dynamics 365 customer accounts are natural adjacencies for SalisAuto (the same operations leaders use Dynamics for CRM/ERP and SalisAuto for workshop/fleet).
- Microsoft's Saudi enterprise presence is large — Microsoft is the dominant productivity-suite provider across the Saudi enterprise and public sector.

### 3.1 Microsoft Take-Rate Structure

Microsoft Commercial Marketplace operates a tiered take-rate. The standard rate has historically been 20% for transactional listings, reduced to 3% for "Microsoft Preferred Solutions" or for listings transacted under Microsoft's Marketplace Rewards programme. The economic structure has evolved across recent years — the practical posture for an ISV pursuing co-sell is the 3% effective rate via Marketplace Rewards / Co-Sell programmes.

The customer payment model can be transacted (Microsoft bills the customer, takes the fee, settles to SalisAuto), list-only (the listing is a marketing surface only, transaction happens off-platform), or a hybrid. The transacted model maximises procurement-friction collapse but bears the take-rate; the list-only model preserves direct contracting but loses the marketplace-channel advantages.

### 3.2 Microsoft Listing Mechanics

The Microsoft listing path:

1. **Microsoft Cloud Partner Programme membership** — base requirement.
2. **Microsoft Partner ID and Solutions Partner designation** — establishes partner profile.
3. **Co-Sell Ready status** — earned through a documented Co-Sell Solution Onboarding process including customer success stories, joint GTM plan, named field-sales engagement plan, and security/compliance attestation.
4. **Listing creation** — SalisAuto creates the AppSource and/or Azure Marketplace listing with pricing model, content, and certification.
5. **Microsoft technical validation** — Microsoft validates the listing meets technical requirements.
6. **Listing publication** — typically 4-6 weeks from submission.
7. **Marketplace Rewards enrolment** — earns reduced take-rate plus co-sell levers.
8. **Microsoft Solutions Partner Designation in relevant categories** — Business Applications, Modern Work, Infrastructure — adds further credibility and unlocks higher-tier rewards.

### 3.3 Dynamics 365 Integration Adjacency

A specific strategic angle for SalisAuto on Microsoft is the Dynamics 365 integration adjacency. Saudi enterprises and public-sector entities that use Dynamics 365 Field Service or Dynamics 365 Supply Chain Management have a natural integration story with SalisAuto's workshop and parts modules. A documented SalisAuto-Dynamics 365 integration unlocks: AppSource featured-listing positioning, Microsoft Dynamics partner co-sell motion, joint solution architecture that customers can buy as a packaged solution.

## 4. Google Cloud Marketplace

Google Cloud Marketplace is structurally smaller than AWS Marketplace and Microsoft Commercial Marketplace, but it has specific relevance for SalisAuto in two segments: Saudi public-sector customers who are exploring GCP for sovereign-data scenarios, and high-tech-enterprise customers (NEOM, ROSHN, the digital giga-projects) who have GCP commitments.

### 4.1 Google Take-Rate Structure

Google Cloud Marketplace charges a 3% transaction fee on SaaS partners enrolled in the Google Cloud Partner Advantage programme (down from a historical 20%). The 3% is competitive with AWS ISV Accelerate. Other take-rate considerations: Google operates a sales-incentive structure where field sellers earn quota credit for marketplace partner sales, similar to AWS and Microsoft.

### 4.2 Google Listing Mechanics

The Google listing path is structurally similar to AWS and Microsoft:

1. **Google Cloud Partner Advantage membership** — base requirement.
2. **Specialization** — Google offers category specialisations (Application Modernization, Data Analytics, etc.) that confer credibility.
3. **Marketplace listing** — creation through the GCP Producer Portal.
4. **Google approval and publication** — 4-8 weeks.
5. **Co-sell programme enrolment** — engages Google's field sales motion.

The Year-1 priority on Google Cloud Marketplace is selective — SalisAuto will list but not invest heavily in optimisation until Year 2 when specific GCP-led opportunities materialise.

## 5. Co-Sell Programmes and Hyperscaler Field Engagement

The co-sell programmes — AWS ISV Accelerate, Microsoft Co-Sell, Google Cloud Partner Sell-With — are the structural mechanism that converts marketplace listings from passive shop-windows into active sales motions.

```
┌────────────────────────────────────────────────────────────┐
│   CLOUD MARKETPLACE CO-SELL MECHANICS — Standard Pattern   │
├────────────────────────────────────────────────────────────┤
│                                                            │
│  STAGE 1: PARTNER DEVELOPMENT                              │
│  ──────────────────────                                    │
│  - SalisAuto named partner team is established             │
│  - Hyperscaler partner manager engaged                     │
│  - Joint GTM Plan documented (target accounts,             │
│    target segments, joint marketing, joint events)         │
│                              │                             │
│                              ▼                             │
│  STAGE 2: LEAD SHARING (BIDIRECTIONAL)                     │
│  ──────────────────────────────                            │
│  - SalisAuto registers target accounts and opportunities   │
│    in hyperscaler partner portal                           │
│  - Hyperscaler field sellers register opportunities they   │
│    identify in their accounts                              │
│  - Joint pipeline reviewed monthly                         │
│                              │                             │
│                              ▼                             │
│  STAGE 3: JOINT SELLING                                    │
│  ────────────────────                                      │
│  - SalisAuto sellers and hyperscaler sellers run joint     │
│    customer meetings                                       │
│  - Hyperscaler architect supports joint solution design    │
│  - Customer references shared bilaterally                  │
│                              │                             │
│                              ▼                             │
│  STAGE 4: TRANSACTION                                      │
│  ──────────────────                                        │
│  - Customer transacts through marketplace (preferred) or   │
│    direct (acceptable but loses co-sell credit)            │
│  - Hyperscaler field seller earns quota credit             │
│  - SalisAuto receives net of marketplace fee               │
│                              │                             │
│                              ▼                             │
│  STAGE 5: POST-SALE                                        │
│  ─────────────────                                         │
│  - Joint success management                                │
│  - Reference development for case studies                  │
│  - Expansion opportunities tracked through co-sell channel │
│                                                            │
└────────────────────────────────────────────────────────────┘
```

The co-sell economics are asymmetric in SalisAuto's favour: the hyperscaler invests dedicated field sales attention against SalisAuto's pipeline (often worth tens of thousands of dollars per opportunity in seller time) and SalisAuto pays the marketplace fee on closed business (typically 3% with ISV Accelerate or Marketplace Rewards). The arrangement is structurally attractive when SalisAuto can deliver the customer outcomes that the hyperscaler's seller wants to feature in their accounts.

The operational discipline required: SalisAuto must operate a Cloud Alliances function — a dedicated team that manages the relationship with each hyperscaler partner organisation, maintains the joint GTM plan, runs the monthly pipeline reviews, and tracks the co-sell metrics. This is a meaningful operating investment (1-2 FTE in Year 1 scaling to 4-6 by Year 3) but is a precondition to extracting full marketplace value.

## 6. Listing Technical Requirements and Operational Posture

Each hyperscaler imposes technical requirements on marketplace listings. The requirements are similar in structure across the three majors:

**Security and compliance attestations.** SOC 2 Type II report (current), ISO 27001 certification (or equivalent), penetration test summary (annual), data-handling and privacy documentation. AWS specifically requires Foundational Technical Review (FTR) outputs.

**Architecture documentation.** Diagrams of SalisAuto's architecture, data-flow documentation, multi-tenancy posture, disaster-recovery posture.

**Operational maturity.** Documented incident-response procedures, SLA documentation, support contact procedures.

**KSA-specific data-residency posture.** Documented commitment to KSA data residency, the cloud region SalisAuto operates from (AWS Riyadh region for AWS Marketplace primary listing), and KSA-specific compliance attestations.

**Listing content.** Marketing copy, screenshots, pricing models, customer case studies, white papers (preferred).

**Customer support readiness.** A documented support channel for marketplace customers, separate from direct-sales customers, including a Saudi-staffed L1 capability.

The aggregate operational posture to support marketplace listings:

| Capability | Cost (estimated, annual) | Operational owner |
|---|---|---|
| SOC 2 Type II audit | SAR 200,000 | Security |
| ISO 27001 maintenance | SAR 150,000 | Security |
| Annual penetration test | SAR 100,000 | Security |
| Cloud Alliances function (1-2 FTE Y1) | SAR 500,000-900,000 | Cloud Alliances |
| Marketplace-customer support uplift | SAR 200,000 | Customer Success |
| Architecture & documentation maintenance | SAR 150,000 | Engineering |
| **Total Year 1 marketplace-readiness cost** | **~SAR 1,300,000-1,700,000** |   |

Against this cost, the marketplace channel should deliver — if executed well — meaningful incremental revenue. Realistic Year-1 marketplace-attributed ARR target: SAR 2-4M (AWS Marketplace at SAR 1.5-3M, AppSource at SAR 500K-1.5M). The break-even arithmetic is therefore reasonably comfortable at the low end of the expectation range and clearly positive at the mid-to-high end.

## 7. Sample Cloud Marketplace Partnership Term Sheet

```
CLOUD MARKETPLACE PARTNERSHIP — AWS ISV ACCELERATE — Term Sheet
────────────────────────────────────────────────────────────────

PARTIES
  Hyperscaler: Amazon Web Services [applicable AWS legal entity]
  ISV Partner: SalisAuto [legal entity TBD]

PROGRAMME ENROLMENT
  - AWS Partner Network registration: completed
  - AWS Foundational Technical Review: PASSED
  - AWS Marketplace listing(s): SalisAuto SME SaaS Subscription
    + SalisAuto Enterprise SaaS Contract + SalisAuto Pro
    Services listing
  - AWS ISV Accelerate enrolment: this term sheet

TERM
  Initial:     24 months ISV Accelerate enrolment
  Renewal:     Annual review and renewal
  Termination: 90 days notice; reversion to standard 15% rate

MARKETPLACE LISTING FEE
  Standard rate:                15% on customer payments
  ISV Accelerate rate:           3% on customer payments
  Applies to all SalisAuto marketplace listings while enrolled

CO-SELL OBLIGATIONS — SalisAuto

  A. Joint GTM Plan
     - Document targeted Saudi accounts (initial list of 80)
     - Document segment focus (mid-market workshops, fleet
       operators, public-sector ministries)
     - Annual refresh; quarterly progress review

  B. Pipeline Registration
     - SalisAuto registers all qualified opportunities in
       AWS Partner Central within 30 days of qualification
     - Joint pipeline reviewed monthly with named AWS PSM
     - Bidirectional opportunity sharing

  C. Reference Customer Development
     - Minimum 4 reference customers per year willing to
       participate in joint case studies (subject to customer
       approval and AWS marketing review)
     - 2 named AWS Marketplace transaction case studies

  D. Marketing Co-Investment
     - SalisAuto allocates SAR 300,000/yr to joint marketing
       (AWS MDF matching potentially available subject to
       AWS MDF rules and budget)
     - Joint participation in AWS Summit Riyadh and AWS re:Invent
     - Joint webinar series (2 per year minimum)

  E. Architecture Commitment
     - SalisAuto operates primary deployment in AWS Riyadh
       region
     - SalisAuto maintains documented architectural alignment
       with AWS Well-Architected Framework
     - SalisAuto pursues AWS Competency in relevant category
       (e.g., Industrial Software, Public Sector Solution
       Provider) within 18 months

CO-SELL OBLIGATIONS — AWS

  A. Named AWS Partner Sales Manager (PSM) for SalisAuto
  B. Bidirectional opportunity registration
  C. Joint customer engagement support
  D. Solutions Architect engagement for joint customers
  E. Access to AWS Marketplace Operations support
  F. AWS field-sales quota-credit eligibility for SalisAuto
     marketplace transactions
  G. AWS event participation opportunities (subject to AWS
     event approval processes)

PRIVATE OFFER FRAMEWORK
  - SalisAuto may extend Private Offers through AWS Marketplace
    for negotiated enterprise transactions
  - Private Offer terms negotiated bilaterally with customer
  - 3% ISV Accelerate rate applies to Private Offer transactions
  - Custom EULA, multi-year terms supported

DATA HANDLING
  - SalisAuto retains all customer relationship data
  - AWS Marketplace handles billing data subject to AWS standard
    privacy terms
  - Marketplace customer is contracted to SalisAuto's EULA
    plus AWS Marketplace standard terms

TERMINATION CONSEQUENCES
  - Reversion to standard marketplace listing fee (15%)
  - Existing private offers and customer contracts unaffected
  - Joint marketing fund unused balance refundable pro-rata

GOVERNING LAW
  - As per AWS Marketplace standard partner agreement terms
```

The Microsoft Co-Sell Ready agreement is structurally similar, with Microsoft-specific co-sell programme mechanics. The Google Cloud Partner Sell-With agreement is similar with Google-specific terms.

## 8. Use Cases — How Marketplace Listings Compound

### Use Case 1 — Aramco Subsidiary Private Offer through AWS Marketplace

An Aramco subsidiary with a fleet of 8,000 vehicles is in discussion with SalisAuto for a 3-year fleet-platform deployment. Direct procurement through the subsidiary would trigger 90-150 days of full vendor-onboarding (new-supplier review, security review, IKTVA documentation review, contract negotiation). The subsidiary has a substantial AWS Enterprise Discount Programme commitment. SalisAuto and the AWS account team agree to structure the deal as an AWS Marketplace Private Offer: 3-year term, SAR 4.8M total contract value, custom EULA, custom payment schedule (annual upfront). The Private Offer is constructed in 14 days, the customer transacts through AWS Marketplace, AWS credits the spend against the customer's EDP, the customer's procurement team treats the deal as an extension of an existing AWS relationship rather than a new vendor onboarding. Procurement cycle compresses from estimated 120 days to 22 days. SalisAuto pays 3% AWS Marketplace fee = SAR 144K. The economic trade-off — losing SAR 144K to gain a 100-day procurement-time acceleration on a SAR 4.8M deal — is overwhelmingly favourable.

### Use Case 2 — Microsoft Co-Sell Drives Three Ministerial Wins

SalisAuto achieves Microsoft Co-Sell Ready status in Q2 Year 1 and partners with Microsoft's Saudi public-sector field team. Over the next 12 months, Microsoft sellers introduce SalisAuto into 22 ministerial conversations where the ministry's Dynamics 365 implementation is being expanded. The integration story — SalisAuto for workshop/fleet operations, Dynamics 365 for procurement-and-finance, AppSource as the unified procurement surface — resonates with three ministries. Total ARR closed through Microsoft co-sell across 12 months: SAR 6.8M across three deals (averaging SAR 2.3M each across 2-year terms). Microsoft marketplace fee at 3% (Marketplace Rewards) = SAR 204K. SalisAuto's own field sales investment per deal is materially reduced because the Microsoft sellers carry the relationship-building load.

### Use Case 3 — AWS Marketplace SME Self-Service Channel

SalisAuto publishes a standard SaaS Subscription listing on AWS Marketplace for the SME workshop tier at SAR 1,500/month. Small workshops that already use AWS for their own hosting (a smaller segment but real — independent workshops with chains of 5-15 locations often use AWS for their owner-developed legacy systems) self-discover the listing through AWS Marketplace search and subscribe directly without sales engagement. Over Year 1, 38 SME customers self-subscribe through the marketplace. Total Year 1 ARR contribution: ~SAR 685K. Cost of acquisition: effectively zero variable cost beyond the marketplace fee (15% standard rate on these self-service transactions, ~SAR 103K). The unit-economics are exceptional — this is the highest-margin acquisition channel in SalisAuto's portfolio, and the self-service motion compounds as marketplace search traffic grows.

## 9. Related Topics and Adjacent Documents

- `00_theme_overview.md` — channel-mode taxonomy, ecosystem strategy, governance.
- `01_government_channels.md` — public-sector procurement that benefits from marketplace listing channels.
- `04_equipment_vendor_partnerships.md` — vendor partnerships that intersect cloud marketplace co-sell.
- `_TOPIC_FULL/03_financials_pricing_and_gtm.md` — channel-mix in revenue stream evolution.
- `_TOPIC_FULL/04_security_and_data.md` — security and compliance posture that gates marketplace listing.

## 10. Sources

- AWS Marketplace public partner documentation (ISV Accelerate, FTR, Private Offers).
- Microsoft Commercial Marketplace public partner documentation (AppSource, Azure Marketplace, Marketplace Rewards).
- Google Cloud Marketplace partner documentation (Partner Advantage).
- `_ORGANIZED/business/financials_and_gtm.md` — channel-mix positioning.
- `TOPIC_EXPANSION_OPPORTUNITIES.md` — Theme 7 sub-topic enumeration.

## 11. Audiences

- **Head of Cloud Alliances** — primary owner of the marketplace and hyperscaler partnership portfolio.
- **Head of Enterprise Sales** — beneficiary of marketplace co-sell motion.
- **Head of Public Sector** — beneficiary of marketplace procurement channel.
- **Head of Security and Compliance** — owner of marketplace technical requirements.
- **Finance and Operations** — owners of marketplace settlement, take-rate accounting.
- **Executive Leadership** — strategic visibility into hyperscaler partnerships.

---

*Theme 7 / Sub-topic — Cloud Marketplaces and the Hyperscaler Channel*
