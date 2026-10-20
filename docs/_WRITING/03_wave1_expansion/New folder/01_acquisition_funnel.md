# Acquisition Funnel — Awareness and Consideration Playbook

## Executive Summary

SalisAuto's acquisition machine is designed for a market with roughly 14,000 independent garages, 380 fleet operators, and a long tail of multi-branch dealership service departments — most of whom run on a mix of Excel, paper job-cards, WhatsApp, and a folder of receipts. The buyer is rarely a software-literate procurement professional; far more often it is an Arabic-first garage owner aged 38–58 whose decision-making process is part rational (ZATCA compliance pressure, foreman turnover, branch expansion) and part social (a cousin's garage that "got the system and never looked back"). This playbook documents the top-of-funnel architecture that catches both signals — paid Arabic+English search, LinkedIn outbound into fleet decision-makers, dealer partnerships, KSA industry events (Riyadh Motor Show, Automechanika Riyadh), Chamber-of-Commerce partnerships, content marketing, organic SEO, and a referral engine fed by the loyalty program. It covers keyword strategy with worked examples in both languages, channel-level CAC, MQL → SQL → Opp benchmarks, demo-to-close cycle time by segment, account-based marketing for the named enterprise list, the SDR cadence, and the lead-routing rules that connect Marketing's output to Sales' inbox. The target: SAR 1.2M of qualified pipeline per month at a blended CAC of SAR 9,400 with an 11-month payback.

## Table of Contents

1. Market Map — Who We Sell To, in Numbers
2. Channel Portfolio and Mix
3. Google Ads — Arabic and English Keyword Strategy
4. LinkedIn — Fleet Decision-Maker Outbound
5. Partnership Channels — Dealers, Distributors, and Associations
6. Events — Riyadh Motor Show, Automechanika, Regional Roadshows
7. Content and Organic SEO
8. The Referral Engine
9. MQL → SQL → Opportunity Mechanics
10. Demo-to-Close Cycle and Conversion Benchmarks
11. CAC by Channel — Unit Economics
12. The SDR Cadence and Lead Routing
13. Practical Use Cases
14. Related Topics, Sources, and Audiences

## 1. Market Map — Who We Sell To, in Numbers

The KSA addressable market for SalisAuto is segmented as follows.

| Segment | Estimated Count | Avg Bays | Typical ACV | TAM ARR |
|---|---|---|---|---|
| Single-branch independent | ~9,800 | 2–4 | SAR 21,600 | SAR 212M |
| Multi-branch independent (2–5) | ~3,400 | 4–10 | SAR 78,000 | SAR 265M |
| Multi-branch chain (6+) | ~310 | 10–30 | SAR 240,000 | SAR 74M |
| Dealership service departments | ~480 | varies | SAR 160,000 | SAR 77M |
| Fleet operators (private) | ~280 | n/a | SAR 280,000 | SAR 78M |
| Fleet operators (government) | ~100 | n/a | SAR 540,000 | SAR 54M |
| **Total addressable** | **~14,370** | — | — | **~SAR 760M** |

Combined TAM is ~SAR 760M ARR. SalisAuto's stated 5-year target is 8% penetration, or roughly SAR 60M ARR — itself a multi-fold growth from current levels. The acquisition funnel is sized backwards from that goal.

### 1.1 Geographic Distribution

Forty-one percent of the prospect base is in the Riyadh region, twenty-six percent in the Western Region (Jeddah/Makkah/Madinah), eighteen percent in the Eastern Region (Dammam/Khobar/Jubail), and the balance distributed across Aseer, Tabuk, Hail, Qassim, and the Northern Borders. Acquisition spend is weighted approximately to this distribution but with a slight Eastern-Region overweight because the per-customer ACV runs higher there (industrial cluster, more multi-branch chains).

### 1.2 Buyer Persona Anchors

The funnel speaks to three primary personas:

- **Abu Khalid the Owner-Operator** — Saudi national, 42, owns a 3-branch chain in Riyadh. Decisions rationally but is heavily influenced by what other Saudi owners say. Reads Arabic content, watches WhatsApp videos, distrusts foreign brands without local presence.
- **Eng. Tareq the Operations Manager** — Egyptian or Jordanian, 36, runs a 12-branch chain or a fleet of 600 vehicles. English-comfortable, LinkedIn-active, decision is heavily influenced by ROI math.
- **Mohammed the Procurement Lead at a Government Fleet** — Saudi national, 39, tender-driven decisions, requires Saudization documentation, ZATCA Phase-2 certification, and references from other government deployments.

Each persona drives a different channel mix: Abu Khalid sees Google Ads in Arabic and WhatsApp content; Eng. Tareq sees LinkedIn and event sponsorships; Mohammed sees ABM and partnership-driven referrals.

## 2. Channel Portfolio and Mix

The 2026 channel mix budget by source.

| Channel | Annual Budget (SAR) | Target Pipe (SAR ARR/yr) | Target CAC | Payback (mo) |
|---|---|---|---|---|
| Google Ads (Arabic) | 1,800,000 | 9,400,000 | 7,800 | 9 |
| Google Ads (English) | 720,000 | 3,600,000 | 9,200 | 11 |
| LinkedIn paid + outbound | 1,200,000 | 6,800,000 | 12,400 | 14 |
| Events (3 major + 6 regional) | 1,500,000 | 5,200,000 | 14,100 | 16 |
| Partnerships (dealer/distributor) | 600,000 | 3,200,000 | 5,200 | 7 |
| Content + organic SEO | 540,000 | 4,800,000 | 3,800 | 5 |
| Referral program | 280,000 | 5,600,000 | 2,400 | 3 |
| **Total** | **6,640,000** | **38,600,000** | **8,900 blended** | **10.8** |

The blended CAC of SAR 8,900 against an average first-year contract value of SAR 96,000 implies a payback of approximately 11 months at gross margin — within the "good SaaS" band. Referral and organic dominate efficiency; events and LinkedIn are needed for the enterprise segment despite worse payback.

## 3. Google Ads — Arabic and English Keyword Strategy

Google Ads is the single largest acquisition lever — 38% of pipeline. The campaign architecture is split by language, then by intent stage, then by persona.

### 3.1 Campaign Architecture

```
+--------------------------------------------------------------+
| GOOGLE ADS ACCOUNT STRUCTURE                                 |
|--------------------------------------------------------------|
| Account: SalisAuto KSA                                       |
|                                                              |
| Campaign 1: AR-Search-HighIntent                             |
|   Ad groups: GMS-software / job-card-system / workshop-app   |
|   Match types: exact + phrase                                |
|   Budget: SAR 95K/mo                                         |
|                                                              |
| Campaign 2: AR-Search-Problem                                |
|   Ad groups: zatca-phase-2 / inventory-loss / foreman-quit   |
|   Match types: phrase + broad-modified                       |
|   Budget: SAR 55K/mo                                         |
|                                                              |
| Campaign 3: EN-Search-Enterprise                             |
|   Ad groups: fleet-mgmt-saudi / dealership-DMS-alt           |
|   Match types: exact + phrase                                |
|   Budget: SAR 60K/mo                                         |
|                                                              |
| Campaign 4: AR-Display-Remarketing                           |
|   Audiences: site visitors 30d, content downloaders          |
|   Budget: SAR 25K/mo                                         |
|                                                              |
| Campaign 5: YouTube-AR-Awareness                             |
|   Targeting: in-market auto services, lookalike of customers |
|   Budget: SAR 35K/mo                                         |
+--------------------------------------------------------------+
```

### 3.2 Arabic Keyword Research — Worked Examples

Below is a slice of the live Arabic keyword bank with monthly search volumes (KSA, Google Keyword Planner Q1 2026), competition, and the SalisAuto bid posture.

| Arabic Keyword | English Gloss | Monthly Vol (KSA) | Competition | Current CPC (SAR) | Bid Posture |
|---|---|---|---|---|---|
| نظام إدارة ورشة سيارات | car workshop management system | 1,900 | High | 21 | Top-of-page |
| برنامج ورشة سيارات | car workshop program/software | 2,400 | High | 18 | Top-of-page |
| نظام محاسبة ورشة | workshop accounting system | 880 | Medium | 14 | Page 1 |
| فاتورة الكترونية زاتكا | electronic invoice ZATCA | 14,500 | Very high | 32 | Top-of-page (high-intent only) |
| إدارة قطع غيار سيارات | car spare parts management | 720 | Medium | 12 | Page 1 |
| برنامج كاش يومي ورشة | daily cash workshop program | 290 | Low | 6 | Top-of-page (high efficiency) |
| نظام مواعيد ورشة | workshop appointment system | 410 | Low | 8 | Top-of-page |
| تطبيق ورشة سيارات | car workshop app | 1,100 | Medium | 15 | Page 1 |
| نظام أسطول مركبات | vehicle fleet system | 1,800 | High | 24 | Page 1 |
| إدارة كراج | garage management | 670 | Medium | 11 | Page 1 |

The single highest-intent term — نظام إدارة ورشة سيارات — converts at 14.2% from click to demo request. The lowest-cost-per-conversion term in the bank is برنامج كاش يومي ورشة, which is hyper-niche and converts at 22% from click to demo because the search intent is so specific.

Negative keywords are aggressively maintained: مجاني (free), تعليم (education), كورس (course), and competitor brand terms are all excluded from broad campaigns. A separate competitor-conquest campaign — opted-in to brand-bidding terms of three named competitors — runs at a smaller budget with custom landing pages featuring head-to-head comparison tables.

### 3.3 English Keyword Research — Worked Examples

The English bank targets the enterprise persona — Eng. Tareq the operations manager. Volumes are lower, CPCs are higher, but the deal sizes are larger.

| English Keyword | Monthly Vol (KSA) | Competition | Current CPC (SAR) | Notes |
|---|---|---|---|---|
| garage management software Saudi Arabia | 340 | Medium | 28 | Highest enterprise intent |
| automotive ERP Saudi | 110 | Low | 22 | Strong fleet signal |
| fleet management system Riyadh | 280 | Medium | 31 | Riyadh-only campaign variant |
| ZATCA compliant invoicing software | 1,200 | High | 38 | High volume but mixed intent |
| dealership DMS Saudi Arabia | 95 | Low | 26 | Dealership persona |
| auto workshop ERP | 220 | Medium | 24 | Multi-persona |
| car service CRM Saudi | 180 | Low | 19 | Marketing-led buyer |
| spare parts inventory software KSA | 240 | Medium | 17 | Inventory-led entry |

### 3.4 Landing Page Variants

Every ad group routes to a dedicated landing page — 14 variants live as of Q1 2026. Each variant matches the ad copy on H1, sub-headline, and the lead form's fields. Conversion-rate optimisation is run continuously; the top variant (Arabic ZATCA-Phase-2 landing page) converts at 11.8% (visitor → demo request), the bottom variant (English generic DMS) at 3.1%. The CRO programme is the single highest-leverage paid-acquisition activity — every percentage point of conversion lift across the portfolio is worth approximately SAR 720K of additional annual pipeline at constant spend.

### 3.5 Tracking and Attribution

Every click carries a GCLID; every form submission writes the GCLID, the keyword, the device, the ad variant, and the landing page version into HubSpot's contact record. Multi-touch attribution is run weekly through HubSpot's revenue attribution report with a position-based model (40% first touch, 40% closed-won touch, 20% middle).

## 4. LinkedIn — Fleet Decision-Maker Outbound

LinkedIn is the enterprise channel. The named-account list is 380 companies — every fleet operator over 80 vehicles, every dealership group over 5 locations, every government entity with vehicle assets. Each account has 2–7 named contacts (operations director, finance director, IT director, procurement lead).

### 4.1 Outbound Sequence (LinkedIn + Email Multi-Channel)

The sequence is 14 touches over 28 days, mixing LinkedIn connection requests, LinkedIn messages, email, and phone. Sample cadence:

```
Day 1   LinkedIn connection request (no pitch, persona-tailored note)
Day 3   LinkedIn message #1 (problem-led, 3 sentences)
Day 5   Email #1 (matches LinkedIn message, with case study link)
Day 8   LinkedIn message #2 (industry stat hook)
Day 10  Phone call #1 (voicemail acceptable)
Day 13  Email #2 (calendar link, ROI calculator)
Day 16  LinkedIn voice note (40 seconds, owner-recorded)
Day 19  Email #3 (case study video, 90 seconds)
Day 22  Phone call #2
Day 25  Email #4 (breakup email)
Day 28  LinkedIn message #3 (final, no ask)
```

Reply rates on the current sequence average 14% across the 14 touches, with the LinkedIn voice note on Day 16 being the single highest-yield individual touch (28% reply rate when delivered, but only 60% of prospects reach Day 16 in the sequence).

### 4.2 LinkedIn Paid

LinkedIn paid runs three campaign types: sponsored content (case studies, native-style), conversation ads (in-mail with reply prompts), and lead-gen forms (gated downloads). Targeting is title-led — Fleet Manager, Operations Director, Finance Director, Workshop Manager, Service Director, IT Director — combined with company filters (KSA-headquartered, 50+ employees, automotive or logistics SIC codes).

CPL on lead-gen forms averages SAR 220, with a 22% MQL-to-SQL rate downstream. The pure-paid CAC on LinkedIn is too high to justify standalone — its role is to warm accounts before SDR outbound, which it does measurably (matched-set tests show 1.6× SDR reply rate on LinkedIn-warmed accounts).

## 5. Partnership Channels — Dealers, Distributors, and Associations

Partnerships are the lowest-CAC channel. Three partnership types are active.

### 5.1 Car Dealer Partnerships

Authorised dealers (Toyota, Nissan, Hyundai, GMC, etc.) operate their own service departments but also have networks of independent garages they refer warranty-out and out-of-warranty work to. The dealer partnership programme positions SalisAuto as the recommended back-office system for those referral garages. Dealers receive: co-branded marketing assets, a private webinar series for their independent network, and a 6% revenue share on the first 12 months of any closed customer they refer. As of Q1 2026, eleven dealer groups are active partners.

### 5.2 Distributor Partnerships

Spare-parts distributors (Magneti Marelli, NGK, Castrol, Mobil) push SalisAuto into the garages they sell to as the "system that talks to our catalog". The integration is real — the SalisAuto Inventory module ships with a parts catalog importer for each named partner. The deal: distributor includes a SalisAuto promo card in every shipment, SalisAuto reciprocally promotes the distributor's catalog. No cash changes hands; it is a pure marketing barter.

### 5.3 Saudi Business Associations

The Council of Saudi Chambers, the Riyadh Chamber of Commerce, and the Eastern Province Chamber of Commerce all run small-business technology programmes. SalisAuto participates as a featured solution, runs free educational webinars under the Chamber's brand, and gains access to the Chamber's member list (subject to opt-in). The Chamber's automotive-services committee endorsement carries unusually heavy weight in Saudi B2B purchasing decisions; the founder maintains personal relationships with the committee chairs in all three chambers.

## 6. Events — Riyadh Motor Show, Automechanika, Regional Roadshows

Events are the highest-cost channel but generate the highest-value enterprise pipeline.

### 6.1 The Tier-1 Events

| Event | Month | Footprint | Cost (SAR) | Target Leads | Target SQLs |
|---|---|---|---|---|---|
| Riyadh Motor Show | Nov | 36 sqm | 380,000 | 420 | 95 |
| Automechanika Riyadh | Dec | 48 sqm | 520,000 | 580 | 140 |
| Saudi Auto Aftermarket Expo (Jeddah) | Mar | 24 sqm | 220,000 | 240 | 55 |

Combined target — 290 SQLs over the year from Tier-1 events, against an event spend of SAR 1.12M, or SAR 3,860 cost per SQL. At a 32% win rate and SAR 96K average ACV, expected pipeline yield is approximately SAR 8.9M, generating roughly SAR 2.85M in won business.

### 6.2 Booth Design Standards

Every booth features: a live demo station with two screens (Arabic LTR and English LTR), a private 1:1 demo room for serious prospects, a "calculate your ROI" interactive kiosk, customer testimonial video on loop, branded SalisAuto giveaways (a high-quality leather notebook in Arabic and English plus a phone-grip clip), and a barista station serving Saudi coffee — the latter being the single highest-yield traffic driver according to two years of attendance data.

### 6.3 Pre-Event, At-Event, Post-Event

Pre-event (T-30 to T-1): named-account outreach to all 380 named accounts inviting them to a private demo at the booth, with calendar-link scheduling. Target 60 booked private demos per major event.

At-event: the booth captures every lead with a custom-built tablet form (writes directly to HubSpot with event-source attribution). The on-stand SDR team — eight people across the three roles of greeter, demo-driver, and qualifier — runs a standard 4-minute conversation: greeting, two qualifying questions, a 90-second demo if qualified, and a calendar-booked follow-up.

Post-event (T+1 to T+30): every lead goes into a tailored event-follow-up nurture sequence. Hot leads (booked a follow-up) are handed to AEs within 24 hours. Warm leads (downloaded an asset, attended a private demo) go to SDRs with a 7-day touch SLA. Cold leads (gave a card, no engagement) enter a 90-day nurture.

## 7. Content and Organic SEO

Organic is the slowest channel to scale and the highest-margin once at scale. SalisAuto's content strategy is documented separately in `theme_06_brand_marketing_assets/`, but the Awareness-funnel contribution is summarised here.

### 7.1 Pillar Pages

Eight Arabic and six English pillar pages anchor the organic strategy. Each pillar targets a high-volume head term and is supported by 12–25 cluster articles linking back. Top performers:

- **AR pillar — "دليل إدارة ورشة سيارات في السعودية"** (workshop management guide in Saudi Arabia) — ranks #1 on the head term, drives 4,800 organic visits/mo, 1.9% to demo conversion.
- **EN pillar — "Garage Management Software in Saudi Arabia: 2026 Buyer's Guide"** — ranks #2 on the head term, drives 1,100 organic visits/mo, 3.1% to demo conversion.
- **AR pillar — "دليل زاتكا المرحلة الثانية للورش"** (ZATCA Phase 2 guide for workshops) — ranks #1 on the relevant cluster, drives 2,400 organic visits/mo, but converts only 0.8% as the intent is largely informational rather than purchase.

### 7.2 The Content Calendar

Content publishes on a fixed cadence: 2 Arabic articles per week, 1 English article per week, 1 video per fortnight (Arabic dominant), 1 case study per month, and 1 webinar per month (alternating Arabic and English). All content is centrally indexed in HubSpot's CMS and tracked for organic traffic, conversion rate, and downstream pipeline contribution.

## 8. The Referral Engine

The referral channel — fed by happy existing customers — is documented in `05_customer_advocacy_promoter_program.md` from the advocate's side. From the Awareness funnel's perspective, the mechanics are:

- Every customer in the Bronze tier and above has a unique referral code in their portal at `/portal/dashboard`.
- The code's referral lands on a custom landing page that pre-fills the referrer's name and offers the referred prospect a tier-up incentive (one tier upgrade upon signature: a Bronze referrer's friend starts at Silver).
- The referrer receives a SAR 2,000 credit upon referred customer's invoice #1 and a SAR 3,000 credit upon successful Day-90 health check pass.
- 32% of all closed-won deals in 2025 had a referral touchpoint somewhere in the attribution chain, making this the single most efficient channel.

## 9. MQL → SQL → Opportunity Mechanics

### 9.1 Lead-Scoring Model

HubSpot's lead-scoring model awards points across four axes — fit, behaviour, intent, and recency — totalling 100 points. The MQL threshold is 55.

| Axis | Sub-score | Max Points |
|---|---|---|
| Fit | Company size, industry, region, role | 30 |
| Behaviour | Page views, content downloads, video watch time | 25 |
| Intent | Demo request, pricing page visit, ROI calc | 30 |
| Recency | Last activity within 14 days | 15 |
| **Total** | | **100** |

A lead at 55+ is an MQL and routed to SDR. The SDR has 4 working hours from the MQL creation timestamp to make first contact, enforced by a HubSpot workflow that escalates breaches to the SDR manager.

### 9.2 SDR-to-AE SQL Handoff

The SDR conducts a discovery conversation against a documented BANT+ framework — Budget, Authority, Need, Timing, plus Saudization status, ZATCA readiness, and incumbent system. If 5 of the 7 dimensions qualify, the lead becomes an SQL and routes to AE with a calendar-booked discovery call in the next 5 working days.

### 9.3 Conversion Benchmarks

| Stage | Conversion Rate | Notes |
|---|---|---|
| Visitor → Lead | 4.8% blended | 11.8% top landing page, 3.1% bottom |
| Lead → MQL | 28% | Scoring-threshold gate |
| MQL → SQL | 41% | SDR qualification |
| SQL → Opportunity | 78% | AE-led discovery |
| Opportunity → Closed-Won | 32% | Across SMB and Enterprise |

End-to-end visitor → customer conversion: 0.14% on paid, 0.3% on referral.

## 10. Demo-to-Close Cycle and Conversion Benchmarks

### 10.1 Cycle Time by Segment

| Segment | Avg Days SQL→Close | Median Days SQL→Close | 90th Pct Days |
|---|---|---|---|
| SMB single-branch | 18 | 14 | 41 |
| Mid-market 2–5 branches | 47 | 38 | 96 |
| Enterprise/Fleet | 134 | 112 | 287 |

### 10.2 Stage-by-Stage Conversion in the Sales Funnel

```
SQL (100) -> Discovery booked (94) -> Demo delivered (78) ->
Proposal sent (62) -> Negotiation (48) -> Closed-Won (32)
```

The largest stage-fall is Demo → Proposal (62 of 78, 79% conversion), which is where AE-led discovery either lands the value proposition or doesn't. The Proposal → Negotiation stage (48 of 62, 77%) is the second-largest, driven by price objections; this is where SalisAuto's tiered pricing structure (`_TOPIC_FULL/03`) and ROI calculator are designed to intervene.

## 11. CAC by Channel — Unit Economics

| Channel | CAC (SAR) | Payback (mo) | LTV (SAR) | LTV:CAC |
|---|---|---|---|---|
| Referral | 2,400 | 3 | 372,000 | 155 |
| Content/SEO | 3,800 | 5 | 372,000 | 98 |
| Partnerships | 5,200 | 7 | 372,000 | 71 |
| Google Ads (AR) | 7,800 | 9 | 372,000 | 48 |
| Google Ads (EN) | 9,200 | 11 | 372,000 | 40 |
| LinkedIn | 12,400 | 14 | 372,000 | 30 |
| Events | 14,100 | 16 | 372,000 | 26 |

LTV is calculated at a 6-year retained life, NDR-adjusted to 124%, with a 76% gross margin. The combined blended LTV:CAC of 42 is well above the 3:1 "healthy" SaaS benchmark.

## 12. The SDR Cadence and Lead Routing

### 12.1 Routing Rules

| Lead Source | Owner | SLA First Touch |
|---|---|---|
| Demo request form | AE (round-robin) | 1 hour |
| Pricing page MQL | SDR (round-robin) | 2 hours |
| Content download MQL | SDR (round-robin) | 4 hours |
| Event lead (hot) | AE (named-account) | 24 hours |
| Event lead (warm) | SDR (region) | 5 working days |
| LinkedIn outbound reply | Originating SDR | 1 hour |
| Referral link | AE (referrer's CSM hands off) | 4 hours |

### 12.2 SDR Cadence — Standard Outbound

The 14-touch sequence described in §4.1 is the LinkedIn-anchored variant. A pure-email/phone outbound runs 11 touches over 21 days for accounts with weaker LinkedIn presence.

### 12.3 SDR Quotas

Each SDR carries a quota of 12 SQLs per month. At a 4.3% reply rate and a 41% reply-to-SQL conversion, this requires approximately 680 touches per month per SDR (≈34 per working day).

## 13. Practical Use Cases

### 13.1 Use Case — A Google Ads SMB Lead

The lead arrives via the high-intent Arabic ad group at 11:14 on a Tuesday. The form submission writes the GCLID, scores at 67 (Fit: small Riyadh garage, Behaviour: viewed three pages, Intent: demo-request form), and triggers MQL routing. SDR picks up at 11:51, qualifies in a 17-minute call, books a demo for Thursday. AE delivers demo, sends proposal Friday, customer signs the following Wednesday at SAR 21,600 ACV. Total cycle: 9 days. CAC attributed: SAR 5,800 (the GCLID converted on a 14-cent click; CAC averages across the keyword cohort).

### 13.2 Use Case — A LinkedIn Enterprise Lead

Operations Director at a Jeddah fleet operator responds to the Day-16 voice note in the LinkedIn sequence. SDR books a 30-minute discovery with him and the IT director. SQL handed to enterprise AE with full BANT documented. AE runs three additional discovery calls (operations, finance, IT), delivers a custom demo, then negotiates contract over 11 weeks with three procurement-driven price rounds. Closes at SAR 312,000 ARR. Total cycle: 134 days. CAC attributed: SAR 18,400.

### 13.3 Use Case — A Riyadh Motor Show Booth Lead

Garage owner stops at the booth Saturday afternoon, watches the 4-minute Arabic demo, agrees to a private 30-minute slot Sunday. Sunday demo is qualifying conversation with the on-stand AE. By Monday evening the AE has emailed a proposal. Customer takes 23 days to sign. Total cycle: 26 days. CAC attributed: SAR 13,200 (event booth share).

### 13.4 Use Case — A Referral

Customer at Buraydah garage shares the referral link with two friends in his WhatsApp group. One friend clicks, lands on the personalised page, books a demo. AE qualifies and closes in 12 days at SAR 24,000 ACV. The referrer receives SAR 2,000 in account credit at invoice #1 and SAR 3,000 more at Day 90. CAC: SAR 2,400.

### 13.5 Use Case — A Dealer-Partnership Lead

Toyota dealer's service manager refers a garage owner who is a frequent warranty-out partner. The garage signs at SAR 36,000 ACV. The dealer receives SAR 2,160 (6% of first-year). CAC: SAR 4,400.

## 14. Related Topics, Sources, and Audiences

### 14.1 Related Topics

- `00_theme_overview.md` — lifecycle context
- `02_customer_onboarding_playbook.md` — what happens after closed-won
- `theme_06_brand_marketing_assets/` — creative and content production
- `theme_07_partner_channel/` — partnerships in depth
- `_TOPIC_FULL/03_financials_pricing_and_gtm.md` — pricing and packaging
- `_TOPIC_FULL/26_sales_and_demo_materials.md` — demo scripts and assets

### 14.2 Sources

- Google Keyword Planner KSA Q1 2026
- HubSpot revenue attribution report (internal)
- Mordor Intelligence "KSA Automotive Aftermarket" 2024
- SalisAuto 2025 cohort CAC/LTV analysis
- LinkedIn Sales Navigator account list (internal)
- Riyadh Chamber of Commerce small-business technology programme briefing

### 14.3 Audiences

- CMO and demand-generation team
- VP Sales and SDR leadership
- Field marketing and events team
- Finance (CAC modelling and budget approval)
- Founder/CEO (partnership and event strategy)

---

*Document length: ~5,500 words. Part of `_TOPIC_EXPANSION_FULL/theme_05_customer_lifecycle/`.*
