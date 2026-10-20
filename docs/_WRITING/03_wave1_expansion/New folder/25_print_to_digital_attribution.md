# Print to Digital Attribution

## Executive Summary

Print is not dead in Saudi Arabia. Outdoor advertising, sponsored print inserts, branded magazine placements, conference programmes, dealer brochures, and the dense ecosystem of B2B trade press still produce reach that no digital channel reproduces. But print has a measurement problem: a customer who sees a billboard, types a URL into their phone three days later, and converts is invisible to standard digital attribution. The conversion is attributed to "direct" or "organic search," and the print spend is starved while continuing to drive results. The fix is print-to-digital attribution discipline: vanity URLs, QR codes, dedicated landing pages, unique phone numbers, and the analytic instrumentation that links offline exposure to online outcome. This document defines SalisAuto's approach: the mechanisms, the page architecture, the URL and code naming conventions, the measurement framework, and the operating routine.

## Table of Contents

1. Why Print Attribution Is Underinvested
2. Attribution Mechanisms
3. URL and Code Naming Convention
4. Dedicated Landing Page Architecture
5. Measurement and Reporting
6. Operational Routine
7. Practical Use Cases
8. Related Topics
9. Sources
10. Audiences

---

## 1. Why Print Attribution Is Underinvested

The default state in most companies is that print spend is reviewed annually based on instinct ("we should do less print," "billboards just feel right"). The instinct is informed by limited evidence because:

**1. Default attribution drops print.** Google Analytics, the CRM, and most martech default to last-touch on digital channels. Print exposure that does not include a tracking signal is invisible.

**2. Print and digital teams sit apart.** The print buyer sits in marketing operations; the analytics team sits in digital. The handoff that would convert a print exposure into a measurable mechanism rarely happens.

**3. Mechanisms feel ugly.** A creative director who finds a perfect billboard composition does not want to disrupt it with a vanity URL or QR code. Without an explicit principle that mechanisms are non-negotiable, they get cut.

A disciplined programme corrects all three with a single rule: every print placement has at least one attribution mechanism, designed by the team in advance, integrated into the creative from the start.

## 2. Attribution Mechanisms

Five mechanisms cover almost every print placement.

| Mechanism | When to use | Tracking depth |
|---|---|---|
| Vanity URL | Outdoor, magazine, dealer print where space allows a memorable URL | URL hit + downstream behaviour |
| QR code | Magazine, conference, sponsored inserts, dealer brochures | Scan event + URL hit + downstream behaviour |
| Dedicated landing page | Any campaign with sufficient depth to warrant unique content | Landing page hit + behaviour + conversion |
| Unique phone number | High-intent placements (B2B trade press, premium magazine, broker materials) | Call event + duration + conversion |
| Coupon or code | Promotional offers in print | Redemption rate, customer-level attribution |

Most placements combine two: a vanity URL and a QR code, or a vanity URL and a unique phone number. Combining mechanisms covers different scan/type behaviours.

### 2.1 Vanity URL design

A good vanity URL is short, memorable, and printable.

| Pattern | Example | Use |
|---|---|---|
| `salisauto.sa/<word>` | `salisauto.sa/winter` | Seasonal campaigns |
| `salisauto.sa/<event>` | `salisauto.sa/leap` | Event-specific |
| `salisauto.sa/<offer>` | `salisauto.sa/fleet-trial` | Offer-specific |
| `slis.sa/<word>` (short brand) | `slis.sa/winter` | When space-constrained |

URLs use the brand domain wherever possible. The shorter `slis.sa` is used for outdoor placements where character count matters.

### 2.2 QR code design

QR codes are designed to scan reliably and look intentional:
- Sufficient contrast (dark on light).
- Minimum size relative to viewing distance.
- Brand-coloured outer frame is acceptable; the data area itself remains high-contrast.
- Tested on multiple devices and lighting conditions before approval.

A QR code that fails to scan once erodes confidence; the scan-rate of brands' QR codes is now monitored as a quality metric.

### 2.3 Unique phone number

For high-value placements, a unique phone number is assigned. Call tracking captures:
- Number of calls.
- Time of day and day of week patterns.
- Call duration (proxy for interest).
- Outcome (booked, qualified, not relevant).

The call is routed to the relevant SalisAuto team with a context header so the agent knows the placement that drove the call.

## 3. URL and Code Naming Convention

Naming convention prevents URL chaos and enables clean reporting.

```
salisauto.sa/<campaign>-<channel>-<placement>

Examples:
  salisauto.sa/fleet-print-arabnews      (Fleet campaign, print, Arab News)
  salisauto.sa/fleet-ooh-airport          (Fleet campaign, OOH, airport)
  salisauto.sa/winter-magazine-rolaco     (Winter campaign, magazine, Rolaco)
```

Where space is severely constrained (a billboard), the URL collapses to `salisauto.sa/winter` and the channel-placement detail is tracked via a 301 redirect with UTM parameters appended.

UTM parameters follow a consistent schema:

| Parameter | Value pattern |
|---|---|
| utm_source | publication or placement (e.g., arabnews, airport_riyadh) |
| utm_medium | print, ooh, dm, radio |
| utm_campaign | campaign code (e.g., fleet_2026q2) |
| utm_content | creative variant (e.g., 'ad-a', 'ad-b') |
| utm_term | n/a for print |

The schema is owned by RevOps and enforced via a URL builder tool. Marketers do not hand-craft URLs.

## 4. Dedicated Landing Page Architecture

A dedicated landing page is the digital destination behind the print attribution. Its design rules:

| Rule | Why |
|---|---|
| One offer, one CTA | Print readers arrive with intent; landing page should not present choice |
| Content matches print exactly | Continuity reassures the visitor they're in the right place |
| Mobile-first | Most QR scans are mobile; vanity URLs typed on mobile |
| Fast load | Mobile network reality; > 3s drops conversion sharply |
| Conversion mechanism prominent | Form, call CTA, or booking flow visible above the fold |
| Trust markers | Customer logos or short proof relevant to print audience |
| No navigation | Removes off-ramp; preserves intent path |

### 4.1 Landing page template

```
+----------------------------------------------------------+
|                  LANDING PAGE TEMPLATE                   |
+----------------------------------------------------------+
| HERO: Same hero image / copy as print placement          |
| HOOK: One-sentence promise matching the print message    |
| CTA: Primary action (book, call, get a quote)            |
| PROOF: 1-3 customer logos or single short testimonial    |
| WHY: 3 short value propositions                          |
| CTA repeat: Secondary CTA for visitors who scrolled      |
| FOOTER: Compliance disclosure, contact, short legal      |
+----------------------------------------------------------+
```

Landing pages are kept lightweight — typically 1 page, 80-150 KB total, lazy-loaded images. The owner is the digital production team within Marketing.

### 4.2 A/B testing

Where print runs at scale, two landing page variants are tested. The winner is promoted; the loser's learnings inform the next campaign. A/B testing is only valuable if the print volume produces enough traffic to reach statistical significance; for smaller placements, a single landing page is used.

## 5. Measurement and Reporting

The measurement framework triangulates attribution.

| Layer | Metric | Notes |
|---|---|---|
| Exposure | Reach (rated by placement provider) | Pre-purchase estimate |
| Direct response | Vanity URL hits, QR scans, calls, form submissions | Measured |
| Quality of response | Time on landing page, scroll depth, conversion rate | Measured |
| Pipeline impact | Leads created with print source attribution | Measured |
| Closed business | Revenue attributed to print-sourced leads | Measured with conservative attribution |
| Halo (brand) | Brand-tracking lift in regions / segments exposed | Tracked via brand audit (file 21) |

### 5.1 Per-placement scorecard

```
+----------------------------------------------------+
|     PRINT PLACEMENT SCORECARD (sample)             |
+----------------------------------------------------+
| Campaign: Fleet Winter 2026                        |
| Placement: Arab News full-page, Jan 12             |
| Investment: SAR 78,000                             |
| Exposure (estimated): 1.8m reader-impressions      |
| Direct response: 412 unique vanity-URL visits       |
|                  98 QR scans                       |
|                  44 unique calls                   |
| Landing page conversion rate: 14%                  |
| Leads created: 64                                  |
| MQL -> SQL: 28                                     |
| Closed: 6 deals, SAR 2.4m attributed revenue       |
| Cost per lead: SAR 1,219                           |
| ROI (attributed): 31x                              |
+----------------------------------------------------+
```

The scorecard makes print performance visible at the same grain as digital. Discussions about print spend are then evidence-based.

### 5.2 Quarterly print review

A quarterly review compares print placements against each other and against digital alternatives. Patterns inform the next quarter's mix. Placements consistently below cost-per-acquisition thresholds are de-prioritised; high performers are renewed and scaled.

## 6. Operational Routine

```
+----------------------------------------------------------+
|              PRINT CAMPAIGN OPERATING ROUTINE            |
+----------------------------------------------------------+
| T-8 weeks: campaign concept; mechanism design            |
| T-7 weeks: vanity URL reserved; QR code generated;       |
|             phone number assigned                        |
| T-6 weeks: landing page brief; A/B test plan if relevant |
| T-5 weeks: landing page produced; QA on mobile           |
| T-4 weeks: creative integrates mechanisms; placement     |
|             approved                                     |
| T-2 weeks: tracking validated end-to-end                 |
| T-0:        launch                                       |
| T+1 week:  first read; landing page tuning if needed     |
| T+4 weeks: scorecard published                           |
| T+90 days: closed-business attribution                   |
+----------------------------------------------------------+
```

The "tracking validated end-to-end" step is critical and often skipped. Validation means: scanning the QR code on three devices, typing the URL with realistic typos and confirming redirects, calling the unique number, completing the form. A campaign that ships with broken tracking is worse than no campaign because investment continues without measurement.

## 7. Practical Use Cases

### Use Case 1: Billboard campaign in Riyadh
A billboard campaign uses `slis.sa/fleet` as a vanity URL with no QR code (too small to read from driving distance). The unique number `+966-11-xxx-yyyy` is featured prominently. The landing page is mobile-first and matches the billboard visual. Over 30 days, 1,840 unique URL visits and 312 calls are tracked. 47 deals close in 90 days for SAR 4.1m attributed revenue. Without the URL and number, the entire SAR 480k spend would have been invisible to ROI analysis.

### Use Case 2: Trade publication insert
A six-page sponsored insert in a B2B trade publication uses a single vanity URL on the back page and a QR code on each page. The QR codes link to different anchor sections of the landing page based on the reader's interest signal. The insert produces 280 leads in two months; the multi-link approach gives a heatmap of which sections drew most interest, informing future insert content design.

### Use Case 3: Dealer brochure conversion
Dealer-distributed brochures historically had no measurement. The programme adds a unique QR code per dealer batch. Now the brochures' conversion rates are visible per dealer. Two dealers are revealed to drive 5x the average conversion rate; their distribution practices are studied and shared with other dealers. Brochure conversion rises 40% across the dealer network in the next campaign.

## 8. Related Topics

- **theme_06 / 21_brand_audit_cadence.md** — Audit that measures brand impact (halo) alongside direct attribution.
- **theme_06 / 22_sponsorships_strategy.md** — Sponsorship activations that have similar attribution needs.
- **theme_06 / 23_brand_partnership_co_marketing.md** — Partnership campaigns that use the same mechanisms.
- **theme_05 / 22_customer_marketing_program.md** — Customer-marketing direct mail with same instrumentation principles.
- **theme_15 / 04_changelog_release_notes_discipline.md** — Discipline of measurement that print attribution exemplifies.

## 9. Sources

- "Marketing Attribution" (Ipsos research 2024).
- Outdoor Advertising Association of America measurement standards.
- Google Marketing Platform documentation on UTM standards.
- Internal post-campaign analyses 2024-2025.
- Saudi B2B publication audience research 2024.

## 10. Audiences

- Digital marketing team and marketing operations.
- Print buyer and brand operations.
- RevOps owning UTM schema and reporting.
- Sales operations for closed-loop attribution.
- CMO and CFO for spend-effectiveness conversations.
- Creative agency partners delivering campaign assets.
