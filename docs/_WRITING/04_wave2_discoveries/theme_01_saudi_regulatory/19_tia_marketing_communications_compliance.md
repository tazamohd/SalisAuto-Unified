# TIA Marketing Communications Compliance for SalisAuto / SLIS-GMS

## Executive Summary

The Telecommunications and Information Technology Authority (TIA), the successor to CITC under the restructuring effected by Royal Order A/13 dated 06/01/1445H, regulates marketing communications transmitted through Saudi telecommunications channels under the Anti-Commercial Concealment Law extension to digital marketing, the Telecommunications and Information Technology Act (Royal Decree M/106), and the Anti-Spam and Marketing Communications Framework issued in 2019 and substantially updated in 2024. SalisAuto's SLIS-GMS supports dealership marketing campaigns at scale across SMS, WhatsApp, voice, and email channels, placing the platform within the marketing compliance perimeter. This document specifies the opt-in and opt-out architecture, the sender-ID and SMS marketing license framework, the message classification taxonomy, the time-of-day and frequency restrictions, the do-not-disturb registry interaction, and the SLIS-GMS controls binding tenant marketing activity to TIA-compliant practice.

## Table of Contents

- [1. Regulatory Foundation and the TIA Marketing Perimeter](#1-regulatory-foundation-and-the-tia-marketing-perimeter)
- [2. Opt-In and Opt-Out — The Consent Architecture](#2-opt-in-and-opt-out--the-consent-architecture)
- [3. SMS Marketing Licenses and Sender-ID Registration](#3-sms-marketing-licenses-and-sender-id-registration)
- [4. Message Classification and Time-of-Day Restrictions](#4-message-classification-and-time-of-day-restrictions)
- [5. SLIS-GMS Marketing Compliance Controls](#5-slis-gms-marketing-compliance-controls)
- [6. Practical Use Cases](#6-practical-use-cases)
- [7. Enforcement, Penalties, and Reputational Risk](#7-enforcement-penalties-and-reputational-risk)

## 1. Regulatory Foundation and the TIA Marketing Perimeter

### 1.1 Statutory Authority and Institutional Transition

The Communications and Information Technology Commission (CITC) was restructured into the Telecommunications and Information Technology Authority (TIA) under Royal Order A/13 dated 06/01/1445H, with the authority's expanded remit covering not only telecommunications licensing but also digital marketing regulation, content classification, and consumer protection in the digital channel. Pre-existing CITC regulations remain in force under TIA administration until expressly superseded.

The marketing communications framework derives statutory authority from the Telecommunications and Information Technology Act (Royal Decree M/106 dated 02/11/1443H), the Anti-Commercial Concealment Law (Royal Decree M/4 dated 23/01/1442H) as extended to digital deception, the Consumer Protection Law administered by the Ministry of Commerce, and the Personal Data Protection Law (Royal Decree M/19) governing the consent and data handling overlay.

### 1.2 The 2024 Anti-Spam and Marketing Communications Framework

The 2024 Framework substantially tightened the pre-existing 2019 framework. Key changes include: expansion of the opt-in requirement to cover all marketing channels (previously SMS-only, now including WhatsApp, voice, email, and any future digital channel), shortening of the opt-out processing window from 7 days to 24 hours, introduction of the National Do-Not-Disturb Registry (DND), mandatory sender-ID disclosure on every marketing message, and creation of the Marketing Communications Sandbox for emerging channels including in-app push and voice assistant integrations.

### 1.3 Scope: Marketing vs. Transactional Distinction

The framework applies to "marketing communications" defined as messages whose purpose is to promote products, services, or commercial offers, or to invite the recipient to engage with such promotion. Transactional messages — order confirmations, delivery notifications, OTP codes, appointment confirmations, service status updates — are outside the framework's scope provided they are limited to operational content and do not contain promotional inserts. The distinction is not merely formal; bundling a promotional insert with an operational message reclassifies the entire message as marketing and subjects it to the full opt-in requirement.

### 1.4 SalisAuto's Position

SalisAuto operates as both the platform owner and the orchestrator of customer-facing communications on behalf of dealership tenants. The TIA framework's compliance burden therefore falls on SalisAuto for platform-level controls (consent capture infrastructure, opt-out registry integration, classification engine, DND registry interaction) and on the dealership tenants for content-level decisions (campaign content, target audience, send timing within permitted windows). SLIS-GMS implements both layers and binds tenant marketing activity to platform-enforced compliance.

## 2. Opt-In and Opt-Out — The Consent Architecture

### 2.1 The Affirmative Opt-In Standard

The 2024 Framework requires affirmative opt-in for marketing communications. Affirmative opt-in is defined as an unambiguous indication by the data subject that they consent to receive marketing communications, given through an action specifically directed at consent (a checked checkbox, a signed paper consent, a voice consent in a recorded call, a Nafath-authenticated digital consent). Pre-checked boxes, bundled consents within terms-of-service, and silence-as-consent are all invalid.

### 2.2 Consent Granularity

Consent must be granular by channel and by category. A customer who consents to email marketing has not consented to SMS marketing. A customer who consents to vehicle service reminders has not consented to insurance product offers. The granular consent record is maintained per recipient and is presented on demand to TIA audit and to the recipient via the consumer access portal.

### 2.3 The Opt-Out Mechanism

Every marketing message must contain a clear opt-out mechanism. For SMS, the standard mechanism is the reply keyword "UNSUB" or the Arabic equivalent "إلغاء"; for WhatsApp, the opt-out is presented as a button in the message template; for email, the standard unsubscribe link is required. The opt-out must process within 24 hours of receipt. The 24-hour processing window is tight by international comparison (CAN-SPAM allows 10 business days) and requires automated processing rather than batch-mode handling.

### 2.4 The National Do-Not-Disturb Registry

The DND Registry, introduced in 2024, is a centralized registry operated by TIA into which Saudi residents can self-register to opt out of marketing communications across all licensed channels. Marketing campaign senders must query the DND Registry before each campaign dispatch and exclude registered numbers from the campaign target list. The DND status is more authoritative than individual marketer opt-out records; a number registered in DND is excluded even if the sender holds a prior opt-in from that number.

```
+--------------------------------------------------------------+
|            Marketing Consent Decision Flowchart              |
+--------------------------------------------------------------+
|                                                              |
|              [Marketing Campaign Initiation]                 |
|                          |                                   |
|                          v                                   |
|              [Target Audience Compilation]                   |
|                          |                                   |
|                          v                                   |
|              [DND Registry Filter]                           |
|                 Drop if DND-registered                       |
|                          |                                   |
|                          v                                   |
|              [Tenant Opt-Out List Filter]                    |
|                 Drop if individually opted-out               |
|                          |                                   |
|                          v                                   |
|              [Consent Validation]                            |
|                 Keep only with valid opt-in                  |
|                 for channel + category                       |
|                          |                                   |
|                          v                                   |
|              [Time-of-Day Filter]                            |
|                 Schedule within permitted window             |
|                          |                                   |
|                          v                                   |
|              [Sender-ID Routing]                             |
|                 Apply registered sender ID                   |
|                          |                                   |
|                          v                                   |
|              [Frequency Cap Check]                           |
|                 Enforce per-recipient cap                    |
|                          |                                   |
|                          v                                   |
|              [Dispatch]                                      |
|                                                              |
+--------------------------------------------------------------+
```

## 3. SMS Marketing Licenses and Sender-ID Registration

### 3.1 The Marketing SMS License

TIA requires that entities operating bulk SMS marketing hold a Marketing SMS License or operate under the license of a CITC/TIA-licensed aggregator that bears responsibility for the marketing flow. SalisAuto's dealership tenants typically do not hold individual licenses; the licensing posture is satisfied through the licensed aggregators on the SLIS-GMS routing path. The platform maintains aggregator agreements that explicitly cover marketing flow and that pass through the compliance obligations to the dealership tenants.

### 3.2 Sender-ID Registration for Marketing

Sender-ID registration for marketing has stricter requirements than transactional sender-ID registration. The marketing sender-ID must clearly identify the marketing entity (the dealership) and must be distinct from sender-IDs used for transactional messages. The TIA Sender-ID Registry validates that the registering entity has the legal right to use the proposed identifier, that the identifier does not infringe trademarks, and that the marketing flow has appropriate consent infrastructure. Registration takes 7-14 business days for marketing sender-IDs.

### 3.3 The Marketing Identifier Convention

Saudi mobile network operators apply a convention that marketing sender-IDs are prefixed with "AD-" or in Arabic "إعلان" to make the marketing nature visible at the recipient's lock screen. The convention is not yet formal regulation but is enforced at the network level by the major operators. SLIS-GMS marketing dispatch applies the prefix automatically when the message is classified as marketing.

### 3.4 The Channel Cost Profile

| Channel | Per-Message Cost (Approx.) | Compliance Overhead | Opt-Out Processing |
|---|---|---|---|
| SMS Transactional | SAR 0.08 | Low — transactional flag | N/A |
| SMS Marketing | SAR 0.15 | High — opt-in, DND, classification | Required, 24h |
| WhatsApp Transactional | SAR 0.12 | Medium — template approval | N/A |
| WhatsApp Marketing | SAR 0.45 | Very high — opt-in, template, frequency | Required, 24h |
| Voice Marketing | SAR 0.80 | Very high — recording, script approval | Required, 24h |
| Email Marketing | SAR 0.01 | Medium — unsubscribe link | Required, 24h |

## 4. Message Classification and Time-of-Day Restrictions

### 4.1 The Classification Taxonomy

Every dispatched message must carry a classification flag from the TIA-defined taxonomy: Transactional (operational, no opt-in required), Service (related to existing customer service, requires service consent), Promotional (general marketing, requires explicit marketing opt-in), Sensitive Promotional (high-value products requiring enhanced consent — typically not applicable to automotive but flagged for completeness), and Public Service (government and regulatory notices, exempt from consent requirements).

### 4.2 The Time-of-Day Window

Marketing communications may be dispatched only during permitted hours. The default permitted window is 09:00 to 21:00 local time Sunday through Thursday and 16:00 to 21:00 on Friday and Saturday (reflecting the Islamic weekend). Dispatch outside the window is a per-message violation regardless of consent status. The SLIS-GMS dispatch scheduler enforces the window automatically and rejects schedule requests that would result in out-of-window delivery.

### 4.3 Ramadan and Religious Holiday Adjustments

The permitted window is adjusted during Ramadan to reflect the modified daily rhythm. The TIA publishes annual adjustments which typically shift the morning start later and add a permitted window after Iftar. Marketing dispatch is prohibited entirely during the first day of Eid al-Fitr and Eid al-Adha. The Holy Days policy is encoded in the SLIS-GMS Calendar service which exposes the permitted-window function for use by the dispatch scheduler.

### 4.4 Frequency Caps

The 2024 Framework introduced per-recipient frequency caps. A single recipient may not receive more than 3 marketing messages per sender per 7-day window, regardless of consent status. The cap is intended to prevent consent-leveraged saturation. SLIS-GMS implements the cap at the platform level so that a single recipient who is a customer of multiple tenant dealerships is not over-messaged from any single tenant.

## 5. SLIS-GMS Marketing Compliance Controls

### 5.1 The Consent Capture Module

The Consent Capture module integrates with all SLIS-GMS customer touchpoints to record consent at the source. Touchpoints include the dealership tablet at vehicle purchase, the service-bay intake form, the online customer portal, and the post-service satisfaction survey. Each consent capture records the channel, the category, the timestamp, the legal basis (typically explicit consent), and the form of capture (signature, click, voice). The record is bound to the customer's verified identity and is the authoritative reference for all subsequent dispatch validation.

### 5.2 The DND Registry Sync

SLIS-GMS maintains a daily synchronization with the TIA DND Registry, refreshing the platform's DND status cache before any large-scale campaign dispatch. The synchronization is via TIA's authorized API with mTLS authentication and platform-level rate limiting. The cached DND status is also queried in real time before any individual dispatch where the campaign size is small enough to permit real-time querying without rate-limit pressure.

### 5.3 The Campaign Approval Workflow

Tenant dealerships compose marketing campaigns within the SLIS-GMS Campaign Composer which guides composition toward TIA-compliant content. The Composer validates message classification, sender-ID assignment, target audience composition against opt-in records, scheduling against permitted windows, and frequency-cap projections. Campaigns that fail validation cannot be sent; campaigns with marginal issues (e.g., projected frequency cap proximity) are flagged for human review.

### 5.4 The Audit Trail and Reporting

Every dispatched message generates an audit record covering the message ID, the recipient, the sender-ID, the classification, the consent reference, the dispatch timestamp, and the delivery confirmation. The audit trail supports TIA enforcement inquiries, customer-initiated investigation of received messages, and tenant-level performance reporting. Retention is 36 months for the dispatch record and 7 years for the consent reference.

## 6. Practical Use Cases

### Use Case 1: Dealership Pre-Owned Vehicle Promotion Campaign

A dealership tenant launches a pre-owned vehicle promotion targeting prior customers who purchased a vehicle 3-5 years ago and who consented to marketing at purchase. The SLIS-GMS Campaign Composer compiles the target audience from prior customer records, filters out DND-registered numbers (reducing the list by 11%), filters out individually opted-out recipients (further reducing by 4%), validates consent currency, applies the 9 AM Saturday dispatch schedule, and dispatches the SMS via the registered marketing sender-ID. Of the dispatched messages, 487 are delivered, 12 fail (out-of-service numbers), and 3 recipients opt out within the first 24 hours and are added to the tenant opt-out list automatically.

### Use Case 2: Service Reminder Campaign with Embedded Promotion

A dealership tenant attempts to compose a service reminder campaign with an embedded promotion ("Your vehicle is due for service. Book this week and receive 15% off accessories."). The Composer detects the embedded promotion and reclassifies the message from Service to Promotional, requiring explicit marketing opt-in from each target recipient. The reclassification reduces the eligible audience from 1,847 customers to 612 customers (those with explicit marketing consent in addition to service consent). The tenant is given the option to proceed with the reduced audience or to send a pure service message to the full audience. The tenant elects to send the pure service message to the full audience and a separate promotional message to the consented subset, doubling messaging volume but materially expanding reach.

### Use Case 3: Frequency Cap Enforcement Across Multi-Tenant Customer

A customer who has purchased vehicles from two SLIS-GMS dealership tenants and consented to marketing from both receives a promotional campaign from Tenant A on Monday and is targeted for a second promotional campaign from Tenant A on Friday of the same week. The frequency cap engine permits the Friday dispatch (only 2 messages in the 7-day window). Subsequently, Tenant B initiates a campaign targeting the same customer on Saturday. The frequency cap engine evaluates the Tenant B dispatch separately (per-sender cap) and permits the dispatch. The platform-wide cap (no more than 5 marketing messages per recipient per 7-day window across all tenants) is not breached and the dispatch proceeds.

## 7. Enforcement, Penalties, and Reputational Risk

### 7.1 The Complaint Handling Pathway

Recipients of non-compliant marketing communications may complain through three channels: the TIA consumer complaint portal, the National Cybersecurity Authority complaints channel for spam-classified abuse, or the originating mobile network operator's customer service. Complaints are aggregated by TIA and used as triggering signals for investigation. A pattern of complaints against a sender — even where individual complaints lack merit — triggers an investigative review.

### 7.2 The Penalty Structure

Penalties under the 2024 Framework are tiered by violation severity. Minor violations (sender-ID registration lapse, out-of-window dispatch with no consent issue) attract penalties of SAR 5,000 to SAR 50,000 per occurrence. Moderate violations (DND breach, opt-out processing failure) attract SAR 50,000 to SAR 500,000 per occurrence. Severe violations (mass spam dispatch, identity-spoofed sender-ID, persistent consent fraud) attract SAR 500,000 to SAR 5 million per occurrence with the possibility of sender suspension. Repeated severe violations may trigger criminal referral under the Anti-Commercial Concealment Law.

### 7.3 The Tenant Liability Allocation

The Master Services Agreement between SalisAuto and dealership tenants allocates marketing compliance liability to the tenant for content-level decisions (campaign content, audience selection within available audiences) and to SalisAuto for platform-level controls (consent capture infrastructure, DND sync, classification engine). The allocation reflects the operational reality that the tenant controls content and the platform controls infrastructure. Where a violation occurs through the interaction of both layers, the SLA defines the indemnification flow.

### 7.4 The Reputational Risk Profile

Beyond the formal penalty exposure, marketing communications non-compliance carries reputational risk through three channels: public TIA enforcement listings, customer-initiated social media coverage of unwanted marketing experiences, and mobile network operator reporting that affects sender-ID quality scoring. A degraded sender-ID quality score reduces deliverability to subscribers on the affected network and can effectively shut down a marketing channel for the affected sender. The reputational risk often exceeds the formal penalty risk in practical impact.

---

### Related Topics

- NCA Telecommunications Cybersecurity Controls (Theme 1, Document 16)
- Personal Data Protection Law (Theme 4, Document 02)
- Consumer Protection Bureau Complaint Handling (Theme 1, Document 20)
- WhatsApp Business Integration Architecture (Theme 5, Document 03)
- MoCI Anti-Commercial Concealment Law (Theme 1, Document 08)

### Sources

- Royal Decree M/106 dated 02/11/1443H — Telecommunications and Information Technology Act
- Royal Decree M/4 dated 23/01/1442H — Anti-Commercial Concealment Law
- Royal Decree M/19 dated 09/02/1443H — Personal Data Protection Law
- Royal Order A/13 dated 06/01/1445H — CITC to TIA Restructuring
- TIA Anti-Spam and Marketing Communications Framework 2024
- CITC/TIA Sender-ID Registration Framework
- TIA Do-Not-Disturb Registry Operational Procedures 2024
- Saudi Mobile Network Operators Sender-ID Quality Standards

### Audiences

- SalisAuto Marketing Compliance Office
- SLIS-GMS Campaign Composer Engineering Team
- Dealership Marketing Managers
- Tenant Onboarding and Customer Success
- Legal Counsel on Consumer Protection Matters
- External Marketing Agency Partners
