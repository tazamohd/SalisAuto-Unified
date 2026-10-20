# MoCI Consumer Protection Bureau for SalisAuto / SLIS-GMS

## Executive Summary

The Ministry of Commerce Consumer Protection Bureau, operating under the Consumer Protection Law (Royal Decree M/24 dated 21/03/1437H) and the Implementing Regulations issued in 2017 and updated through 2024, administers the consumer complaint regime that materially shapes the operational obligations of vehicle dealerships and the platforms supporting them. The Bureau operates the Balagh complaint platform with mandatory acceptance and response timeframes, the Maroof commercial transparency registry that affects merchant reputation and consumer trust, the Najiz dispute resolution and notarization framework, and the negative-record sanctions regime affecting commercial registration renewals and credit profiles. This document specifies the response timeframes, the dispute resolution workflow, the negative-record consequences, and the SLIS-GMS configuration that supports dealership tenants in meeting Bureau requirements.

## Table of Contents

- [1. Regulatory Foundation and the Consumer Protection Architecture](#1-regulatory-foundation-and-the-consumer-protection-architecture)
- [2. The Balagh Complaint Platform and Mandatory Response Timeframes](#2-the-balagh-complaint-platform-and-mandatory-response-timeframes)
- [3. Dispute Resolution Pathways and the Najiz Integration](#3-dispute-resolution-pathways-and-the-najiz-integration)
- [4. Negative-Record Impact and Sanctions Cascade](#4-negative-record-impact-and-sanctions-cascade)
- [5. SLIS-GMS Consumer Protection Module](#5-slis-gms-consumer-protection-module)
- [6. Practical Use Cases](#6-practical-use-cases)
- [7. Maroof Integration and Reputation Management](#7-maroof-integration-and-reputation-management)

## 1. Regulatory Foundation and the Consumer Protection Architecture

### 1.1 The Consumer Protection Law

The Consumer Protection Law (Royal Decree M/24 dated 21/03/1437H) establishes a comprehensive framework covering: the consumer's right to safety, the right to information, the right to choose, the right to be heard, the right to redress, the right to consumer education, and the right to a healthy environment. The law applies to all commercial transactions involving consumers, with extensive sectoral overlays for automotive sales (where the after-sales service and warranty regime is detailed), financial services (overlapping with SAMA's customer protection rules), and digital commerce (overlapping with TIA's e-commerce regulations).

### 1.2 The Implementing Regulations

The Implementing Regulations issued by Ministerial Resolution in 2017 and updated through 2024 specify the operational mechanics. Material elements include: the merchant's obligation to display prices clearly and in Saudi Riyals, the obligation to provide a written contract for transactions above SAR 1,000, the warranty obligations including the minimum warranty terms by product category, the return and refund policies including the minimum 7-day cooling-off period for distance contracts, and the complaint handling obligations including response timeframes.

### 1.3 The Automotive Sector Overlay

The automotive sector has specific overlays addressing the particularly consumer-sensitive nature of vehicle transactions. Key provisions include: mandatory disclosure of vehicle history including prior accidents, manufacturer warranty pass-through obligations for authorized dealers, parts authenticity warranties (with the underlying anti-counterfeit overlay from the Saudi Standards, Metrology and Quality Organization), service quality minimum standards, and the explicit consumer right to a competitive estimate before authorizing service work above SAR 500.

### 1.4 The Bureau's Operational Authority

The Consumer Protection Bureau, as a unit within the Ministry of Commerce, holds direct enforcement authority including: investigation of complaints, inspection of merchant premises, issuance of warnings, imposition of administrative fines, referral for criminal prosecution in severe cases, and recommendation to the Commercial Registration authority for action against the merchant's CR. The Bureau's authority is supplemented by the courts' jurisdiction over civil claims and the Board of Grievances' administrative review jurisdiction.

## 2. The Balagh Complaint Platform and Mandatory Response Timeframes

### 2.1 The Balagh Platform

Balagh is the Ministry of Commerce's online complaint platform, operating since 2018 and substantially modernized through 2023. Consumers file complaints via the Balagh web portal or mobile application, providing the merchant identity, the transaction details, the complaint description, and supporting documentation. The platform routes the complaint to the implicated merchant for response and tracks the workflow through resolution.

### 2.2 Mandatory Acceptance Timeframe

The merchant must accept (acknowledge receipt of) the complaint within 24 hours of platform notification. Acceptance is operationally distinct from substantive response; it confirms the merchant is engaged with the complaint and is acting to investigate. Failure to accept within 24 hours triggers an automated escalation to the Bureau's intervention queue and is recorded against the merchant's compliance profile.

### 2.3 Mandatory Response Timeframe

The merchant must provide a substantive response to the complaint within 7 calendar days of acceptance for standard complaints and within 3 calendar days for complaints classified as urgent (involving safety, health, or material financial harm). The substantive response must address the complaint's factual basis, the merchant's position on the dispute, and the proposed resolution. The 7-day and 3-day windows are firm; extension is available only on petition to the Bureau with substantive justification.

| Complaint Stage | Standard Window | Urgent Window | Failure Consequence |
|---|---|---|---|
| Initial Acceptance | 24 hours | 12 hours | Bureau escalation, compliance record |
| Substantive Response | 7 calendar days | 3 calendar days | Default judgment risk, Bureau penalty |
| Resolution Closure | 30 calendar days | 14 calendar days | Negative record, compliance review |
| Appeal Window (consumer) | 15 calendar days post-closure | 15 calendar days | Closes consumer recourse via Balagh |
| Bureau Investigation (if escalated) | 60 calendar days | 30 calendar days | Determination binding |

### 2.4 Resolution and Closure

Resolution closure must occur within 30 calendar days of the original complaint filing for standard complaints and within 14 calendar days for urgent complaints. Closure requires either consumer acceptance of the merchant's proposed resolution, Bureau-facilitated mediated resolution, or escalation to a formal dispute resolution pathway. Closure with consumer acceptance preserves the merchant's compliance record; closure with Bureau intervention adds a record to the merchant's compliance profile even where the resolution favors the merchant.

## 3. Dispute Resolution Pathways and the Najiz Integration

### 3.1 The Tiered Resolution Architecture

The dispute resolution architecture is tiered. Tier 1 is direct merchant-consumer resolution through the Balagh platform with no Bureau intervention. Tier 2 is Bureau-facilitated mediation where Balagh closure cannot be achieved within the standard window. Tier 3 is formal mediation through the Najiz platform operated by the Ministry of Justice. Tier 4 is litigation in the Commercial Court or, for certain consumer matters, the Civil Court. Escalation flows naturally up the tiers as resolution at lower tiers fails.

### 3.2 Najiz Mediation

Najiz is the Ministry of Justice's online judicial services platform incorporating mediation services for civil and commercial disputes. The mediation service uses certified mediators with sector specialization (including dedicated automotive sector mediators). Mediation outcomes have legal effect equivalent to a court judgment when both parties accept the mediator's settlement proposal. Najiz mediation typically resolves within 45-60 days of initiation, compared to 6-12 months for litigation.

### 3.3 The Cooperation Obligation

Merchants are legally obligated to participate in Bureau-facilitated mediation and Najiz mediation when invoked. Refusal to participate or non-cooperative participation is itself a violation triggering separate sanctions. The participation obligation extends to providing requested documentation, attending mediation sessions (in person or by approved teleconference), and engaging in good-faith negotiation. Documented bad-faith participation can trigger the case being decided against the non-cooperating party as a procedural default.

### 3.4 Litigation Path

Where mediation fails, litigation proceeds in the appropriate court. Automotive consumer disputes typically proceed in the Commercial Court for transactions above SAR 100,000 and the General Court for smaller transactions. The Saudi judicial system has materially shortened automotive dispute timelines through procedural reforms — typical case length is now 9-15 months from filing to first-instance judgment, with appeal available in defined circumstances.

```
+--------------------------------------------------------------+
|        Consumer Complaint Resolution Pathway Cascade         |
+--------------------------------------------------------------+
|                                                              |
|   [Consumer Files Complaint via Balagh]                      |
|              |                                               |
|              v                                               |
|   [24h Merchant Acceptance Required]                         |
|              |                                               |
|     +--------+--------+                                      |
|     v                 v                                      |
|  [Accepted]      [Not Accepted -> Auto-Escalation]           |
|     |                 |                                      |
|     v                 |                                      |
|   [7-day Substantive Response]                               |
|              |                                               |
|     +--------+--------+                                      |
|     v                 v                                      |
|  [Resolved]      [Unresolved]                                |
|     |                 |                                      |
|     |                 v                                      |
|     |        [Bureau Mediation - 30d]                        |
|     |                 |                                      |
|     |        +--------+--------+                             |
|     |        v                 v                             |
|     |    [Resolved]       [Escalated to Najiz]               |
|     |                          |                             |
|     |                          v                             |
|     |                  [Najiz Mediation - 60d]               |
|     |                          |                             |
|     |                          v                             |
|     |                  [Litigation if needed]                |
|     v                                                        |
|   [Compliance Record Updated]                                |
|                                                              |
+--------------------------------------------------------------+
```

## 4. Negative-Record Impact and Sanctions Cascade

### 4.1 The Compliance Profile

Every commercially registered entity has a compliance profile maintained by the Ministry of Commerce. The profile tracks complaint volumes, response timeframe adherence, resolution outcomes, formal sanctions issued, and Bureau investigation history. The profile is consulted in three principal contexts: commercial registration renewals (annual), the Maroof transparency score (continuously updated), and the credit profile maintained by SIMAH (where commercial complaints feed the commercial credit assessment).

### 4.2 The Commercial Registration Renewal Impact

Commercial registration renewals require a clean compliance profile or a remediation plan for outstanding issues. Material negative records — repeated complaints, unresolved investigations, unpaid administrative fines — can trigger renewal denial or conditional renewal with remediation requirements. The CR is the foundation of legal commercial operation; loss or conditional restriction has cascade effects on all dependent regulatory relationships including the VAT registration, the customs registration, and the labor regulator file.

### 4.3 The Maroof Score Impact

Maroof is the Ministry of Commerce's commercial transparency platform displaying public scores and reviews for registered merchants. The Maroof score draws inputs from the compliance profile, consumer reviews submitted through the Maroof interface, and verified transaction data. A degraded Maroof score affects consumer choice (particularly for online and BNPL-integrated transactions where the consumer sees the score at point of purchase) and affects the merchant's standing with payment processors and financing partners. Significant Maroof score degradation can trigger automatic listing on a public watch-list.

### 4.4 The Cascade Sanctions Architecture

The cascade sanctions architecture means that an initially minor consumer protection violation can escalate through multiple regulatory dimensions. A late response to a Balagh complaint triggers a compliance record. Accumulated compliance records reduce the Maroof score. A reduced Maroof score affects payment processor risk pricing. A repeated pattern triggers Bureau investigation. Bureau investigation findings affect CR renewal. The cascade architecture creates strong incentives for upstream compliance even where the immediate consequence of a single violation appears small.

## 5. SLIS-GMS Consumer Protection Module

### 5.1 The Balagh Integration

SLIS-GMS provides direct integration with the Balagh platform for tenant dealerships. The integration receives complaint notifications through the Bureau's authorized API, surfaces them to the tenant's customer service team within minutes of platform receipt, supports collaborative complaint response composition with internal review workflow, and submits the response back through the integration with full audit trail. The integration's response-time SLA is 4 hours from Bureau notification to tenant team notification, well within the 24-hour acceptance window.

### 5.2 The Workflow Engine

The Workflow Engine routes complaints to the appropriate tenant function based on the complaint category. Vehicle sale complaints route to the sales manager; service complaints route to the service manager; financing complaints route to the finance desk; warranty complaints route to the warranty coordinator. The routing is configurable per tenant to reflect organizational structure differences. The Engine also enforces the response timeframes through escalation paths — internal escalation at 12 hours unacknowledged, management escalation at 18 hours unacknowledged, executive escalation at 22 hours unacknowledged.

### 5.3 The Response Template Library

The Response Template Library provides starting points for common complaint categories with content that has been validated by the Compliance Office for tone, legal accuracy, and Consumer Protection Law compliance. Templates cover: warranty dispute response, service quality complaint response, finance disclosure complaint response, accessory authenticity complaint response, and delivery delay complaint response. Templates are starting points only — substantive customization is required for each case and the templates explicitly flag the customization points.

### 5.4 The Compliance Dashboard

The Compliance Dashboard provides each tenant with continuously updated visibility into their consumer protection compliance posture including: open complaints with countdown to deadlines, monthly complaint volume trends, complaint categorization analysis, resolution outcome distribution, and benchmark comparison against peer tenants. The dashboard supports proactive remediation by identifying patterns before they trigger formal sanctions.

## 6. Practical Use Cases

### Use Case 1: Warranty Dispute Acceptance and Resolution

A customer files a Balagh complaint alleging that a warranty claim for a transmission failure was wrongly denied by a dealership tenant. The Balagh integration receives the complaint notification at 14:32 local time. The SLIS-GMS Workflow Engine routes the complaint to the warranty coordinator at 14:36 and to the service manager at 14:36 for visibility. The coordinator acknowledges at 15:14 (within the 24-hour acceptance window). The substantive response is composed over the following 4 business days drawing on the response template library and incorporating the underlying service history pulled from the SLIS-GMS service records. The response, including supporting documentation, is submitted on day 5 (within the 7-day substantive response window). The consumer accepts the resolution offered and the complaint closes within 12 days of original filing with no compliance record impact.

### Use Case 2: Service Quality Complaint Escalation

A customer files a Balagh complaint regarding the quality of a service performed at a dealership tenant. The dealership disputes the complaint factual basis. Bureau mediation is invoked at day 14 when direct resolution cannot be achieved. The dealership's compliance officer participates in the mediation session via teleconference with full documentation extracted from SLIS-GMS including the service order, the technician notes, the quality control checklist, and the customer signature confirmation. The Bureau mediator proposes a partial refund plus a complimentary service voucher as the resolution. The dealership accepts and the consumer accepts. The complaint closes with Bureau-facilitated resolution at day 28 within the 30-day window. The compliance profile records the Bureau intervention but with a positive resolution outcome.

### Use Case 3: Pattern-Based Proactive Remediation

The SLIS-GMS Compliance Dashboard identifies that one tenant dealership has experienced a 40% increase in service quality complaints over the prior 90 days, all relating to a specific service category (engine diagnostic). The dashboard's pattern detection flags the trend to the tenant's executive team and to the SalisAuto Customer Success team. Investigation identifies that a recent technician training gap is the underlying cause. The tenant implements targeted training, replaces the relevant equipment, and the complaint volume returns to baseline over the subsequent 60 days. Critically, no formal Bureau sanction was triggered because the remediation occurred before complaint volumes reached the investigation threshold.

## 7. Maroof Integration and Reputation Management

### 7.1 The Maroof Architecture

Maroof is a Ministry of Commerce platform displaying merchant transparency information to consumers. The Maroof profile includes the merchant's verified commercial registration, the merchant's contact information, the merchant's policies (return, warranty, privacy), consumer reviews and ratings, and a transparency score derived from the underlying compliance profile and review patterns. The Maroof badge — displayed on the merchant's website, in the dealership premises, and in marketing materials — signals consumer protection conformance and is a meaningful purchase decision input for many Saudi consumers.

### 7.2 The Verification and Onboarding

Onboarding to Maroof requires verification of the merchant's commercial registration, the merchant's stated policies, and the merchant's contact verification. SLIS-GMS supports tenant Maroof onboarding by providing pre-formatted policy documentation, the verified contact information bundle, and the integration with the merchant's actual operational policies (so that the Maroof-displayed policies reflect what is operationally enforced rather than aspirational text).

### 7.3 Review Management

Consumer reviews submitted to Maroof are public and persistent. Negative reviews can be challenged through a defined process requiring substantive evidence that the review is false, malicious, or violates the platform's content standards. The SLIS-GMS Reputation Management module monitors Maroof reviews for tenant dealerships, surfaces negative reviews for immediate response, and supports the review challenge process where appropriate. The module also identifies patterns in negative reviews that suggest underlying operational issues warranting remediation.

### 7.4 The Strategic Reputation Posture

For a SLIS-GMS dealership tenant, the Maroof score functions as both a regulatory artifact and a marketing asset. A high Maroof score supports consumer trust at the point of purchase, supports the dealership's standing with payment processors and finance partners, and supports the dealership's negotiating position with OEMs. The strategic posture for most tenants is to actively manage the Maroof presence, respond constructively to reviews, and treat the score as a meaningful KPI in the operational dashboard.

---

### Related Topics

- TIA Marketing Communications Compliance (Theme 1, Document 19)
- MoCI Anti-Commercial Concealment Law (Theme 1, Document 08)
- Saudi Standards Authority Vehicle and Parts Standards (Theme 2, Document 04)
- Najiz Judicial Services Integration (Theme 1, Document 07)
- SIMAH Commercial Credit Profile (Theme 5, Document 07)

### Sources

- Royal Decree M/24 dated 21/03/1437H — Consumer Protection Law
- Implementing Regulations to Consumer Protection Law (2017, updated 2024)
- Ministry of Commerce Balagh Platform Operational Procedures
- Ministry of Justice Najiz Mediation Framework
- Ministry of Commerce Maroof Transparency Programme Terms
- Saudi Commercial Court Procedural Rules
- Saudi Standards, Metrology and Quality Organization Vehicle Standards

### Audiences

- SalisAuto Customer Experience Office
- SLIS-GMS Consumer Protection Module Engineering
- Dealership Tenant Customer Service Managers
- Dealership Tenant Warranty and Service Managers
- Legal Counsel on Consumer Protection Matters
- Tenant Onboarding and Compliance Verification
