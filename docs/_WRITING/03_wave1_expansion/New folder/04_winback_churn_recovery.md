# Win-Back and Churn Recovery Playbook

## Executive Summary

The cheapest customer to acquire is one who already chose SalisAuto once. Across the 2024–2025 period, the SalisAuto win-back programme reactivated 23 churned customers at an average reactivation ARR of SAR 64,000 — total recovered ARR of SAR 1.47M at a programme operating cost of SAR 184,000, a 7.9× return that places win-back among the most efficient acquisition channels in the entire revenue org. This playbook documents the win-back machine: the exit-interview process that runs at churn (not 30 days later), the departure-reason taxonomy that classifies every loss into one of eleven categories and predicts which churned customers are recoverable, the 90-day cooling-off period that prevents wasted outreach to customers still raw from a bad breakup, the win-back offer ladder (discount → feature-gated release → white-glove migration → founder outreach), the reactivation campaign mechanics that go from cold-but-warm to active deal in 6–9 weeks, and the ex-customer NPS programme that keeps the door open even with the ones who never come back. The objective: 18% of churned customers reactivated within 24 months, with no degradation to the broader brand caused by aggressive or tone-deaf outreach.

## Table of Contents

1. The Win-Back Philosophy
2. The Exit Interview Process
3. The Departure-Reason Taxonomy
4. The 90-Day Cooling-Off Period
5. The Win-Back Offer Ladder
6. Reactivation Campaign Mechanics
7. The Ex-Customer NPS Programme
8. Founder Outreach for High-Value Churn
9. Win-Back KPIs and Reporting
10. Practical Use Cases
11. Related Topics, Sources, and Audiences

## 1. The Win-Back Philosophy

Win-back is the most counterintuitive function in the entire customer lifecycle. The customer just left. Many internal voices believe — wrongly — that the right response is to stop talking to them. SalisAuto's philosophy is the opposite, with three principles.

First, **the churn moment is not the end of the relationship; it is a transition in the relationship**. A churned customer is now a former customer, which is itself a category with its own playbook. Treating them as an ex-employee — gone, dead-to-us — is operationally and economically wrong.

Second, **most churn is recoverable in time**. The 2024–2025 cohort analysis shows that 31% of churned customers re-evaluated SalisAuto within 24 months. Of those, 56% reactivated. Of the 69% who did not re-evaluate at all, the reasons were predominantly that we never followed up or followed up too aggressively too soon.

Third, **the brand effect of a graceful churn is worth more than the saved ARR of an undignified retention**. A customer who churns from SalisAuto and tells their five WhatsApp groups that the breakup was professional and respectful is a marketing asset. A customer who churns acrimoniously and tells the same groups the opposite is a marketing liability. The win-back programme is therefore as much a brand-protection function as it is a revenue-recovery function.

## 2. The Exit Interview Process

Every churn triggers a mandatory exit interview, ideally conducted within 7 working days of the customer's notice. The exit interview is run by the CSM (not the AE, not the VP) because the CSM has the most existing trust with the customer.

### 2.1 When the Exit Interview Happens

The exit interview is scheduled at the moment churn is declared — not after the contract ends. This timing matters: the customer is still actively using the product, still has live data in the system, and still has reasons to engage. Once the contract has lapsed and access is cut, the exit-interview response rate drops from 78% to 22%.

### 2.2 The Exit Interview Structure

A 45-minute conversation, ideally video, ideally with the champion and the decision-maker if different. The CSM frames it explicitly: "We want to understand what happened so we can do better. This is not a save-the-deal call. We want your honest perspective."

```
+--------------------------------------------------------------+
| EXIT INTERVIEW AGENDA — 45 MINUTES                           |
|--------------------------------------------------------------|
| 0:00  Framing and ground rules                               |
| 0:03  "Walk us through the decision" (open-ended, CSM listens) |
| 0:18  Probing questions on root cause                        |
| 0:28  Where SalisAuto fell short specifically                |
| 0:33  What you wish we had done differently                  |
| 0:38  Where you are going (if disclosed)                     |
| 0:40  How you want us to communicate going forward           |
| 0:43  Thanks, summary of what we'll do with feedback         |
| 0:45  Close                                                  |
+--------------------------------------------------------------+
```

The "where you are going" question is the highest-information one — knowing the competitor or the in-house build the customer is moving to lets the product and marketing teams calibrate. The "how you want us to communicate" question is the highest-leverage operational one — it determines whether the customer enters the win-back pipeline or is permanently opt-out.

### 2.3 Exit Interview Documentation

The CSM writes up the interview within 24 hours into a structured template: root cause taxonomy classification, narrative summary, expansion-of-quote evidence, future-state details, opt-in/opt-out preference, and reactivation likelihood (CSM's subjective 1–10). The document is filed in Gainsight and linked to a quarterly review by the VP CS.

### 2.4 What Happens to the Data

Every exit interview rolls up into a quarterly Churn Review, attended by VP CS, VP Sales, VP Product, and the founder. The review identifies thematic root causes that show up across multiple churns and routes them to the responsible function:

- Product gaps → Product roadmap
- Onboarding failures → Onboarding playbook revisions
- Service-quality issues → Support team
- Pricing or packaging issues → Pricing committee
- Sales mis-fit → AE coaching

Roughly 30% of historical churn turned out to be partly preventable on look-back; the quarterly process exists to convert that pattern recognition into actual playbook changes.

## 3. The Departure-Reason Taxonomy

Every churn is classified into exactly one primary reason. The taxonomy has eleven categories. The classification drives subsequent win-back strategy.

| Code | Reason | % of Historical Churn | Recoverable? |
|---|---|---|---|
| BSN | Business shut down | 18% | No |
| ACQ | Customer was acquired | 9% | Sometimes (new owner) |
| OWN | Ownership change, new direction | 7% | Sometimes |
| MOV | Moved to a competitor for features | 14% | Yes if feature gap closed |
| PRC | Moved to a competitor for price | 11% | Yes if pricing flexed |
| BLD | Built in-house | 4% | Sometimes (after maintenance pain) |
| SVC | Dissatisfaction with service quality | 8% | Yes if remediated |
| ONB | Failed onboarding, never adopted | 12% | Sometimes (with white-glove restart) |
| FIN | Financial distress, can't afford | 9% | Yes if customer recovers |
| FIT | Bad initial fit, sold incorrectly | 6% | Rarely |
| OTH | Other / unclassified | 2% | Case-by-case |

The classification has business implications:

- **No-recovery codes** (BSN) are flagged for archive and zero outreach.
- **Sometimes-recoverable codes** (ACQ, OWN, BLD, FIT) receive a single 6-month-out reactivation touch.
- **Yes-recoverable codes** (MOV, PRC, SVC, ONB, FIN) enter the standard 90-day cooling-off followed by an active win-back campaign.

### 3.1 The Recoverability Score

In addition to the taxonomy code, the CSM assigns a 1–10 recoverability score during the exit interview. The score combines the taxonomy default with the CSM's judgment of relationship warmth, the customer's specific objections, and the customer's openness to future engagement. The score determines win-back tier:

- 8–10 → Tier 1 (active, hands-on outreach at month 4)
- 5–7 → Tier 2 (nurture-led outreach at month 6)
- 3–4 → Tier 3 (passive nurture-only at month 9)
- 1–2 → No outreach until customer themselves initiates

## 4. The 90-Day Cooling-Off Period

The single largest mistake in win-back is reaching out too soon. A customer who just churned needs space to feel that their decision mattered, to actually try the alternative, and to form an opinion they can articulate to themselves. Outreach within the first 90 days produces a negative response rate 4.1× higher than outreach at month 4 — and worse, it cements the customer in their original decision because they spend the response justifying themselves.

### 4.1 What Does Happen During Cooling-Off

For 90 days, the following touchpoints are allowed and only the following:

- The exit interview itself (Day 0–7).
- A thank-you note from the CSM (Day 14), with no ask.
- A final data-export confirmation (Day 30–45), with no ask.
- The first ex-customer NPS pulse (Day 75).

That is the entire authorised contact list for 90 days. Sales outreach, marketing nurture, AE check-ins, founder calls, holiday cards — all suppressed. The customer is moved into a HubSpot lifecycle stage `ex_customer_cooling_off` which has hard suppression rules across every marketing channel.

### 4.2 The Data-Export Confirmation

A genuine operational task that doubles as a soft touchpoint. The CSM confirms that the customer has successfully exported their data (job cards, invoices, customer list, vehicle records, financial reports) and offers technical help if not. The conversation is about the customer's operational needs, not SalisAuto's commercial interests, which is precisely why it lands well. Approximately 7% of churned customers reverse their decision during this touchpoint after experiencing the export process's grace.

### 4.3 The Ex-Customer NPS Pulse at Day 75

A single-question survey: "Now that you've had 75 days to settle in elsewhere, how would you rate your experience with SalisAuto, on a 0–10 scale?" Optional follow-up text field. Response rate is approximately 41%. The data is used to refine the win-back priority list — a customer who rates 7+ in this pulse is a strong reactivation candidate; a customer who rates below 4 is moved down the priority list.

## 5. The Win-Back Offer Ladder

Past the 90-day mark, the win-back outreach starts. The offer ladder has four rungs, escalating in cost and effort to SalisAuto.

### 5.1 Rung 1 — Targeted Discount

A discount on the first year of reactivation, scaled to the customer's prior ACV and to the recoverability score.

| Tier | Discount | First Year Discount Cap |
|---|---|---|
| Tier 1 (8-10 score) | 20% | SAR 24,000 |
| Tier 2 (5-7 score) | 15% | SAR 18,000 |
| Tier 3 (3-4 score) | 10% | SAR 12,000 |

The discount is positioned as "welcome back" not as "we missed you" — the framing matters. The discount applies for year 1 only; year 2 returns to list price.

### 5.2 Rung 2 — Feature-Gated Release

If the original churn was MOV (moved for features) and the feature gap is now closed, the win-back outreach centres the new feature. The CSM (or the relevant product person) records a personalised Loom or sends a personalised email with: "You churned because X wasn't available. X shipped in May. Here's a 12-minute walkthrough specifically of how X handles your use case." This is the highest-converting rung of the ladder at 38% reactivation conversion when applicable. The cost to SalisAuto is essentially zero beyond the personalised production time.

### 5.3 Rung 3 — White-Glove Migration Help

For customers whose original churn was ONB (failed onboarding), this rung addresses the underlying problem: it offers a fully-managed re-onboarding done by SalisAuto Onboarding rather than the customer's own team. White-glove migration includes data re-import from the competitor system, full configuration, full role mapping, full training delivered on-site, and a 60-day post-go-live close-support window. The offering carries a SalisAuto cost of approximately SAR 28,000 in delivered effort but it converts at 47% in the Tier-1 and Tier-2 ONB cohort, with an average reactivated ACV of SAR 68,000 — clearly economic.

### 5.4 Rung 4 — Founder Outreach

For Tier-1 customers above SAR 200,000 historical ARR, the founder personally calls. The call is preceded by a short briefing from the CSM, framed entirely around what has changed since the customer left ("we have built X you asked for, hired Y to fix the problem you raised, and partnered with Z to address the concern you cited") and inviting an open conversation. There is no offer attached — the founder is making a relationship investment. Approximately a third of these calls produce a follow-up conversation that leads to reactivation within 6 months.

### 5.5 The Ladder in Sequence

The four rungs are not exclusive but typically deployed in sequence. A standard Tier-1 win-back sequence:

```
Month 4   CSM outreach with Rung 1 (discount) AND/OR Rung 2 (feature)
Month 6   AE outreach with Rung 3 (migration help) if Rung 1+2 failed
Month 9   Founder outreach with Rung 4 if ACV qualifies
Month 12  Final nurture-tier offer, then transition to passive nurture
```

After month 12 the customer enters a long-tail nurture that sends quarterly product update emails and an annual "anniversary" email. Approximately 4% of long-tail customers eventually reactivate, typically after 18–30 months.

## 6. Reactivation Campaign Mechanics

The win-back campaign is operated as a structured marketing programme.

### 6.1 Campaign Calendar

The win-back team runs three named campaigns per year, each themed around a different angle.

| Campaign | When | Theme | Asset |
|---|---|---|---|
| "Eighteen Months" | Spring | What's new since you left | Product release roundup video, 6 min |
| "Why Now" | Autumn | KSA market shifts (ZATCA, Saudization) | Whitepaper + case studies |
| "We Heard You" | Year-end | Customer-requested features now live | Feature recap + invite to private demo |

Campaigns are managed in HubSpot with campaign IDs that allow per-campaign tracking of opens, clicks, replies, demo requests, and ultimately deal creation.

### 6.2 The Reactivation Funnel

The funnel is shorter than the standard acquisition funnel because the customer already knows the product.

```
Touched (campaign send)     1000
Engaged (open + click)       240   24%
Replied                       38   3.8%
Demo booked                   21   2.1%
Reactivation deal created     14   1.4%
Reactivated                    6   0.6%
```

A 0.6% reactivation rate across all eligible churned customers may sound modest but at scale produces meaningful revenue: across roughly 800 eligible churned customers in the win-back pool at any time, 0.6% reactivation per major campaign represents approximately 5 reactivations per campaign and approximately SAR 320,000 in recovered ARR per campaign.

### 6.3 Personalisation

Generic campaign emails are deprecated. Every reactivation email is personalised with at minimum: the customer's name, the company name, the prior CSM's name as the from-line, a reference to the original churn reason ("you mentioned that the spare parts catalog integration wasn't yet supported — it shipped in Q3"), and a personalised calendar link. Personalisation drives open rates from 19% to 41% and reply rates from 1.4% to 5.7% — a >4× lift that justifies the time invested.

## 7. The Ex-Customer NPS Programme

The ex-customer NPS programme is run as a separate cohort from active-customer NPS. The questions, cadence, and downstream actions all differ.

### 7.1 Cadence

| Touchpoint | Timing | Purpose |
|---|---|---|
| Initial pulse | Day 75 | Cool-off check-in, reactivation candidacy refinement |
| Annual pulse | Anniversary of churn | Long-term brand-effect tracking |
| Exit-on-exit pulse | If they ever reactivate and re-churn | Closed-loop learning |

### 7.2 The Question Set

- Recommendation (NPS scale, "would you recommend SalisAuto to a Saudi garage owner today")
- Look-back: "Looking back, do you wish you had stayed?" (yes/no/unsure)
- Look-forward: "Would you consider SalisAuto again in the future?" (yes/no/maybe)
- Open text: "What would have to be true for SalisAuto to become your platform again?"

### 7.3 What The Data Tells Us

Across the 2024–2025 ex-customer NPS dataset (n=412):

- Average NPS: +18 (notably lower than active +62, but still positive)
- "Wish you had stayed": 22% yes, 51% no, 27% unsure
- "Consider again": 34% yes, 39% no, 27% maybe

The "yes" + "maybe" combined 61% on the "consider again" question is the universe the reactivation campaigns target. The 22% "wish you had stayed" is the high-priority subset that gets Tier-1 outreach regardless of original ACV.

## 8. Founder Outreach for High-Value Churn

Founder outreach is reserved for customers above SAR 200,000 historical ARR or with strategic value (logos, references, government). The founder personally calls.

### 8.1 The Call Prep

The CSM prepares a one-pager for the founder:

- Customer overview (size, branches, history)
- Original churn reason and CSM's understanding
- What has changed since (product, team, partnerships)
- Suggested opening line
- Three things not to say
- Recoverability score and reactivation likelihood

The founder reviews the one-pager and then makes the call without a script. The conversational frame is "I wanted to call personally because we lost you and I want to understand and to make sure you know what we have been doing."

### 8.2 What Founder Calls Achieve

Founder calls produce reactivation revenue in roughly a third of cases within 6 months. But the more important effect is the brand outcome — every founder call leaves the customer with a high-quality story they tell others. "The founder of SalisAuto called me personally" carries weight in the KSA business community and produces measurable downstream referral effects even when the original customer does not themselves reactivate.

## 9. Win-Back KPIs and Reporting

The win-back programme is measured monthly against five KPIs.

| KPI | Target | Q4 2025 Actual |
|---|---|---|
| Exit interview completion rate | 90% of all churns | 87% |
| 90-day cooling-off compliance | 100% | 100% |
| Reactivation rate at 12 months | 12% of eligible | 14% |
| Reactivation rate at 24 months | 18% of eligible | 16% |
| Reactivated ACV vs original ACV | 95% | 102% (over-index) |

The over-index on reactivated ACV vs. original is interesting and worth explaining: customers who reactivate often do so at a different (usually larger) operational scale, having grown in their absence, having now-real budget for what they didn't budget for the first time, or having now-actual operational pain that the original churn was premature on.

### 9.1 Programme-Level Economics

The win-back programme operates at the following annualised economics:

- Programme operating budget: SAR 184,000 (1 manager + 0.5 CSM allocation + marketing + tooling)
- Reactivated ARR per year: SAR 1.47M (23 customers × SAR 64,000 average)
- Effective CAC on reactivated customers: SAR 8,000
- Effective payback: 8 months
- LTV expectation: 4.6× given they have already proven willingness to pay

The 7.9× revenue-to-cost ratio places the programme among the most efficient functions in the revenue org.

## 10. Practical Use Cases

### 10.1 Use Case — A MOV Reactivation

Two-branch Riyadh garage churned at month 14 citing "competitor X has WhatsApp Business integration which you don't". WhatsApp integration shipped 9 months after the churn. CSM sent personalised Loom (4 min) demonstrating the new integration applied to the customer's exact use case. Customer replied within 6 hours, booked a 30-min call, signed reactivation at month 24 (10 months after the feature shipped) at 18% discount on year 1. Reactivation ACV: SAR 41,000.

### 10.2 Use Case — A PRC Reactivation

Five-branch Dammam chain churned at renewal time citing a 22% cheaper quote from a competitor. CSM did not match in the original retention conversation. Customer signed the competitor. 14 months later — after the competitor failed to deliver the integrations they had promised — customer reached out. AE quoted at flat list with a 24-month structure; customer signed in 8 days. Reactivation ACV: SAR 152,000.

### 10.3 Use Case — A SVC Reactivation After Founder Call

Single-branch but high-revenue customer churned at month 18 after a series of support issues that the (now departed) CSM mishandled. Founder called personally at month 10 of cooling-off, apologised explicitly, named the changes ("we restructured the support org, hired a new VP, implemented new SLAs"). Customer reactivated at month 13 at full list price. The reactivated relationship continues today, three years later.

### 10.4 Use Case — A Customer Who Never Came Back

Mid-market chain churned for ACQ (acquired by a regional player that had its own software). Win-back outreach attempted twice; new owners declined politely. Three years later, the customer's ops manager from the original engagement — now at a different company — signed a new SalisAuto contract for his new employer. The original relationship was the seed of a new acquisition years later. Documented in the case file as a long-tail downstream outcome.

### 10.5 Use Case — A Reactivation That Failed

Customer churned in 2023, reactivated in 2024 on a discount, but re-churned in 2025. Exit-on-exit analysis identified that the original FIT mis-classification was correct — they were sold a Pro plan when their operational reality fit Standard. Reactivation should not have been pursued; the lesson is documented in the Tier-3 reactivation review for future calibration.

## 11. Related Topics, Sources, and Audiences

### 11.1 Related Topics

- `00_theme_overview.md` — lifecycle framework
- `03_retention_and_renewal_playbook.md` — what produces or prevents churn
- `05_customer_advocacy_promoter_program.md` — the opposite outcome
- `_TOPIC_FULL/03_financials_pricing_and_gtm.md` — pricing flexibility
- `theme_06_brand_marketing_assets/` — campaign assets
- `theme_17_founder_executive/` — founder relationship work

### 11.2 Sources

- SalisAuto 2024–2025 churn cohort analysis (internal)
- Ex-customer NPS quarterly reports (internal)
- Win-back campaign performance dashboard Q1 2024 – Q4 2025
- Quarterly Churn Review minutes (internal)
- HubSpot lifecycle stage configuration (v4.2)

### 11.3 Audiences

- VP Customer Success
- Win-back programme manager
- CSMs (responsible for exit interviews)
- Founder (for founder outreach calls)
- Marketing (for reactivation campaigns)
- Product (for feature-gap signal)
- Finance (for ARR reporting)

---

*Document length: ~5,000 words. Part of `_TOPIC_EXPANSION_FULL/theme_05_customer_lifecycle/`.*
