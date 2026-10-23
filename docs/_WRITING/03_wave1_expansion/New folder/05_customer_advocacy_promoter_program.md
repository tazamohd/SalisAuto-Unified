# Customer Advocacy and Promoter Program

## Executive Summary

SalisAuto's Customer Advocacy Program is the operating mechanism for converting the +62 blended NPS — that is, the 38% of the customer base who scored 9 or 10 on the most recent relationship NPS pulse — into measurable acquisition revenue. The mechanism rests on three convictions: that an active advocate is worth on average SAR 47,000 in attributable pipeline annually, that the advocacy population overlaps materially but not identically with the loyalty-program upper tiers (Gold and Platinum from the four-tier scheme Bronze → Silver → Gold → Platinum), and that the right reward for an advocate is more often recognition than cash. The program runs three concentric circles: a broad Advocates community (any NPS promoter who has opted in), a focused Champions program (the top 80 advocates by influence and willingness), and a Customer Advisory Board (documented separately in `07_customer_advisory_board.md`). The reward structure is a ladder — points and credits at the entry level; speaking slots, executive networking, and beta access at the senior level — with the economics tuned so that a referral that closes for SAR 84,000 ARR costs the program SAR 4,200 in delivered incentive, a 20:1 payoff. This document covers the identification process, the activation playbook, the reward-ladder economics, the public-recognition mechanisms, the champions-only events, the overlap with the channel-partner program, and the metrics that drive monthly programme reporting to the CMO.

## Table of Contents

1. The Advocacy Operating Model
2. Identifying Promoters and Champions
3. The Three Concentric Circles
4. The Reward Ladder — Economics and Mechanics
5. Referral Bonus Economics — LTV vs. Incentive
6. Public Recognition and Social Proof
7. Champions-Only Events
8. Overlap With the Channel-Partner Program
9. Activation Playbook — From Promoter to Referrer
10. Program KPIs and Reporting
11. Practical Use Cases
12. Related Topics, Sources, and Audiences

## 1. The Advocacy Operating Model

The Advocacy program is a Marketing-owned function with operational support from CSMs. It is not a Sales function — the moment advocacy becomes quota-carrying it loses authenticity and effectiveness. The named program lead reports to the CMO and is the single accountable owner.

### 1.1 The Three Functions Within Advocacy

- **Identification** — finding the right customers to invite into the program, sustained pulse over time as the customer base grows.
- **Activation** — converting an identified promoter into an active referrer/reference/case study contributor.
- **Stewardship** — keeping the active advocate engaged over years, not weeks, with the right cadence of recognition, gratitude, and ask-frequency.

These three are sequenced in the customer journey: identification at month 6 onward; activation at month 9 onward; stewardship from activation until churn or program graduation.

### 1.2 The Advocacy Stack

The program runs on a defined toolkit:

- Influitive — the advocate community platform where champions earn points, take "challenges" (small acts of advocacy), and access exclusive content. ~340 active community members.
- HubSpot CRM — the source of truth for promoter identification, ask tracking, and attribution to closed-won deals.
- Pendo — in-product surfaces that prompt promoters with personalised invitations to provide reviews, refer, or speak.
- LinkedIn — the public channel for testimonials and recognition.
- A bespoke referral page at `/portal/refer` that integrates with the loyalty program's tier-up mechanic documented in `_TOPIC_FULL/21_customer_experience_features.md`.

## 2. Identifying Promoters and Champions

The identification process is data-driven, refined every month, with two stages.

### 2.1 NPS-Promoter Identification

Every NPS pulse that returns a 9 or 10 from a customer past Day 90 of onboarding writes a flag to the customer's HubSpot record (`nps_promoter_current = true`) and triggers a soft entry into the Advocates community. The customer receives an Influitive welcome email and an invitation to join — no obligation, easy opt-in.

The pool — as of Q1 2026 — sits at approximately 510 customers (38% of the active 1,340-customer base), of whom 340 have actively engaged with the Influitive community at least once in the trailing 90 days.

### 2.2 Champion Identification

Of the 510 NPS promoters, the program identifies a smaller pool of "Champions" — typically 80 customers — based on a composite score:

```
Champion Score = 0.3 × NPS persistence (% of pulses returning 9-10)
                + 0.2 × Loyalty tier (Bronze=0, Silver=33, Gold=67, Platinum=100)
                + 0.2 × Influitive engagement (challenges completed in 90 days)
                + 0.15 × Referral history (closed-won referrals attributed)
                + 0.15 × Reference and case study contributions
```

A Champion score above 70 triggers a manual review by the program lead — the goal is not to algorithmically promote into the Champions program but to use the score as a candidate list. Champions are personally invited by the CSM with a specific opportunity attached (a speaking slot, a case study, a CAB seat) — the offer is what creates the moment of commitment.

### 2.3 The Champions Roster Refresh

Every six months the Champions roster is reviewed. New entrants are added (typically 8–12 per refresh), and inactive members (those who declined the prior three asks or whose NPS has slipped below promoter status) are quietly graduated back into the broader Advocates community. The mechanic preserves the prestige of Champion status without making graduation feel punitive.

## 3. The Three Concentric Circles

The program is structured as three concentric circles, each with different commitments and different rewards.

```
+--------------------------------------------------------------+
|         CUSTOMER ADVISORY BOARD (8-12 customers)             |
|       +-----------------------------------------------+      |
|       |       CHAMPIONS (~80 customers)               |      |
|       |   +---------------------------------------+   |      |
|       |   |   ADVOCATES (~340 active community)   |   |      |
|       |   |                                       |   |      |
|       |   |   - All NPS promoters opted in        |   |      |
|       |   |   - Influitive participation          |   |      |
|       |   |   - Light asks (reviews, surveys)     |   |      |
|       |   +---------------------------------------+   |      |
|       |                                               |      |
|       |   - Top advocates by influence + willingness  |      |
|       |   - References, case studies, referrals       |      |
|       |   - Annual Champions Summit attendance        |      |
|       +-----------------------------------------------+      |
|                                                              |
|   - Strategic input on roadmap (see 07_cab document)         |
|   - Quarterly with annual onsite                             |
|   - 2-year terms                                             |
+--------------------------------------------------------------+
```

### 3.1 Circle 1 — Advocates Community

The broadest tier. Entry: opt in after NPS 9 or 10 plus light verification. Ask frequency: 2–3 per quarter. Asks are low-effort: leave a review on G2 or Capterra, complete a 5-question Influitive challenge, share a case study on LinkedIn. Rewards: Influitive points convertible to SalisAuto Academy seats, branded merchandise, charity donations, or Loyalty-tier upgrades.

### 3.2 Circle 2 — Champions Program

The focused tier. Entry: invitation only based on Champion score and CSM nomination. Ask frequency: 1 substantive ask per quarter (a reference call, a written case study, a webinar appearance). Rewards: speaking slots at SalisAuto events, executive networking, beta access, dedicated relationship with the Advocacy lead, annual in-person Champions Summit.

### 3.3 Circle 3 — Customer Advisory Board

Documented separately in `07_customer_advisory_board.md`. Most relevant to mention here: CAB members are also Champions but with an additional strategic-input role.

## 4. The Reward Ladder — Economics and Mechanics

The reward ladder is the program's economic engine. Every act of advocacy has a defined reward at a defined cost to SalisAuto.

### 4.1 The Ladder

| Act | Reward | Cost to SalisAuto | Frequency |
|---|---|---|---|
| Leave a review (G2, Capterra, Google) | 150 Influitive points + Influitive badge | ~SAR 80 (point redemption value) | Once per platform per year |
| Complete an Influitive challenge | 30-300 points | SAR 16-160 | Varies |
| Provide a reference call (30 min) | 500 points + LinkedIn recognition post | SAR 280 + production time | 1-2 per quarter |
| Star in a video case study (4-8 min) | SAR 3,500 in account credit + premium recognition | SAR 3,500 + production cost ~SAR 8,000 | 1 per year |
| Speak at a webinar or in-person event | Speaking honorarium SAR 2,000 + travel | SAR 2,000-6,000 | 1-2 per year |
| Refer a new customer (closed-won) | SAR 2,000 at invoice 1, +SAR 3,000 at Day 90 | SAR 5,000 per closed referral | Unlimited |
| Join the CAB | Quarterly meeting hosted, annual on-site retreat | SAR 18,000 per member per year | 2-year term |

### 4.2 Cost vs. Value

The blended program economics:

| Investment | Annualised Cost (SAR) |
|---|---|
| Referral incentives paid out | 460,000 |
| Influitive platform + community management | 280,000 |
| Reference and case study production | 340,000 |
| Champions Summit + chapter events | 380,000 |
| CAB program | 220,000 |
| Program lead and advocacy team comp | 720,000 |
| **Total program cost** | **2,400,000** |

| Return | Annualised (SAR) |
|---|---|
| Closed-won deals with referral touch | 12,200,000 ARR |
| Closed-won deals with reference touch | 7,800,000 ARR (over-counted with referrals) |
| Case-study-influenced deals | 4,200,000 ARR (over-counted) |
| Net attributable program impact | ~14,500,000 ARR (de-duplicated) |

A 6:1 attributed revenue-to-cost ratio is conservative because brand-effect spillover is not measurable. Industry comparables put a healthy advocacy program at 4:1 to 8:1; SalisAuto sits comfortably in band.

### 4.3 Cash vs. Non-Cash Calibration

The program's design philosophy is that non-cash rewards outperform cash for the same total cost. Among the Champion cohort, when surveyed in 2025, 71% rated public recognition as the most valued reward, 18% rated executive access, 7% rated cash, 4% other. The cash referral incentive remains in the ladder because it makes the program credible to the new-customer Marketing org, but the ladder is intentionally weighted toward recognition-style rewards.

## 5. Referral Bonus Economics — LTV vs. Incentive

The referral bonus is the single component most subject to "should we increase it?" pressure from Sales. The answer is no — and here is the math.

### 5.1 Current Referral Economics

| Component | Value |
|---|---|
| Average closed-won referral ACV | SAR 84,000 |
| Average referral LTV (NDR-adjusted, 6-year retention) | SAR 372,000 |
| Current referral incentive | SAR 5,000 ($2K + $3K split) |
| Incentive as % of ACV | 6.0% |
| Incentive as % of LTV | 1.3% |
| Effective CAC on referral channel | SAR 2,400 (blended) |
| LTV : CAC | 155 : 1 |

### 5.2 The "Increase the Incentive" Counterfactual

If SalisAuto doubled the referral incentive to SAR 10,000, would referral volume double? The 2024 experiment (a 90-day A/B with a doubled incentive shown to half the active advocate base) returned a 17% lift in referral volume, not 100%. Referral volume is gated by the advocate's social capital and willingness to vouch, not by the incentive size. The doubled-incentive experiment was discontinued after 90 days because the math did not work.

### 5.3 The "Recognition Beats Cash" Experiment

In a parallel 2024 experiment, half the advocate base received an alternative offer: a SalisAuto-branded leather laptop bag and a LinkedIn post from the founder thanking them by name, vs. the SAR 5,000 cash equivalent. The bag-plus-recognition group produced 23% more referrals over the experiment window. The finding is not "remove cash" — Tier-1 advocates still respond to cash and the cash incentive maintains program credibility — but "lead with recognition, allow cash as the fallback".

## 6. Public Recognition and Social Proof

Public recognition is the program's most cost-effective lever. It is the difference between an advocate who refers once and an advocate who refers six times.

### 6.1 The Recognition Surfaces

| Surface | Audience | Frequency | Who Owns |
|---|---|---|---|
| LinkedIn — SalisAuto company page | KSA B2B network | Per case | Marketing |
| LinkedIn — Founder personal post | Founder's network (15K) | Monthly highlight | Founder + Advocacy lead |
| Twitter / X | Arabic SaaS community | Per case | Marketing |
| salisauto.net Customer Spotlight | Prospects, customers | Quarterly refresh | Marketing |
| SalisAuto Academy "Champions Wall" | Logged-in users | Always-on | Advocacy lead |
| Champions Summit live recognition | Champion cohort | Annual | Advocacy lead |
| Customer Newsletter feature | All customers | Monthly | Marketing |
| CSM-to-customer personal thank-you note | The customer themselves | Per case | CSM |

### 6.2 The Recognition Playbook

For every substantive act of advocacy, the program lead is required to drive a recognition response within 7 working days. The response includes at minimum: a personal email or note from the program lead, a LinkedIn post tagging the customer if they have a personal LinkedIn presence, and a peer-visible Influitive badge. The cost is approximately 25 minutes per response; the relational return is measurable in subsequent ask-acceptance rates.

### 6.3 The Founder Recognition Pattern

The founder personally posts on LinkedIn once a month featuring a named customer who has done something the founder genuinely admires (opened a new branch, won a tender, hit a milestone). The post is not transactional — there is no advocacy ask attached. The customer reciprocates approximately 80% of the time with their own post tagging SalisAuto. The downstream impressions on these posts run in the hundreds of thousands per year and produce a measurable inbound demo-request lift in the 48 hours after each post.

## 7. Champions-Only Events

The Champions Summit is the program's marquee event — an annual two-day in-person gathering of approximately 80 Champions.

### 7.1 The Summit

Held in November in Riyadh. Two days. Format:

```
Day 1
  Morning   Founder keynote (state of the company)
  Mid-AM    Product roadmap deep-dive (VP Product)
  Lunch     Customer-led "what worked, what didn't" panel
  Afternoon Workshop tracks (3 parallel — by persona)
  Evening   Champions dinner + recognition ceremony

Day 2
  Morning   "Ask the founders" interactive panel
  Mid-AM    Customer presentation slots (peer learning)
  Lunch     Networking and one-on-ones
  Afternoon Optional deep-dives, custom 1:1s
  Departure
```

Total cost per Champion attendee: approximately SAR 4,800 all-in. Total Summit cost: approximately SAR 380,000. Attendance is by invitation; Champions cover their own travel if they are based in KSA (most are) and SalisAuto covers travel for the small number of international attendees.

### 7.2 Regional Chapter Events

Four regional chapter events per year — Riyadh, Jeddah, Dammam, and a rotating fourth city. Smaller (15–20 Champions each), evening dinner format, lighter agenda. Cost per event: approximately SAR 28,000. Total annual chapter program: approximately SAR 110,000.

### 7.3 The Beta Access Surface

Champions get early access to features 30–60 days before general availability. The access is operational (real product, real customers, real data) and is the source of the most actionable product feedback the org receives. Champions in turn feel ownership of the features they shaped — a 9-month-out post-launch survey shows Champion-shaped features have a 22% higher NPS than non-Champion-shaped features at the same customer cohort.

## 8. Overlap With the Channel-Partner Program

The Advocacy program and the Channel-Partner program (documented in `theme_07_partner_channel/`) overlap intentionally.

### 8.1 The Two Programs Differ In…

| Dimension | Advocacy | Channel-Partner |
|---|---|---|
| Participant | An existing SalisAuto customer | An external company (dealer, distributor) |
| Motivation | Belief in the product + relationship | Commercial revenue share |
| Reward type | Recognition, access, points | Revenue share (typically 6%) |
| Ownership | Marketing | Sales / Partnerships |
| Volume scale | Hundreds | Tens |

### 8.2 Intentional Overlap

A small number of customers operate as both — they are SalisAuto customers themselves (running their own garages) and also operate as partners selling SalisAuto to other garages. This subset (currently 7 customer-partners) is jointly managed by the Advocacy lead and the Partnerships lead, with a coordinated playbook that does not double-pay them for the same activity. They receive Champion status for their advocacy work and revenue share for their sales work, kept commercially separate but operationally coordinated.

## 9. Activation Playbook — From Promoter to Referrer

Identifying a promoter is necessary but not sufficient. Most promoters do not refer unless prompted with a specific opportunity. The Activation Playbook documents the sequence.

### 9.1 The First-Ask Sequence

After a customer is identified as an NPS promoter past Day 90:

```
Week 1   Welcome email to Advocates community
Week 2   Pendo prompt to "share your story" (review ask)
Week 4   If review completed: thank-you note + first refer ask
Week 8   If no engagement: lighter ask (15-question survey)
Week 12  CSM personally asks during a check-in call
Month 6  Champion-track invitation if Champion score qualifies
```

### 9.2 The Ask Mechanics

Every ask follows a documented template: short (under 80 words), personal (CSM's name in from-line), specific (a particular customer to refer to, a particular publication to review on), low-effort (clear five-minute action), and grateful (recognition of the customer's prior engagement). Asks that violate these principles convert at roughly half the rate of asks that follow them.

### 9.3 Ask-Frequency Discipline

Advocates are explicitly capped at one substantive ask per quarter, with light asks (an Influitive challenge, a one-question survey) allowed in between. CSMs who breach the cap are coached because over-asking is the single fastest way to burn out an advocate base.

## 10. Program KPIs and Reporting

The program reports monthly to the CMO and quarterly to the executive team.

### 10.1 KPI Dashboard

| KPI | Target | Q4 2025 |
|---|---|---|
| Active advocates (Influitive 90d engagement) | 320 | 340 |
| Active Champions | 80 | 78 |
| Referral-touched closed-won deals / quarter | 22 | 26 |
| Reference call requests fulfilled | 95% | 92% |
| Case studies published / quarter | 4 | 5 |
| Public reviews published / quarter | 25 | 31 |
| NPS of advocate base | +75 | +78 |
| Advocate churn (advocates who leave program) | <5% | 4% |
| Program ROI (attributed ARR / program cost) | 5:1 | 6:1 |

### 10.2 Quarterly Review

The advocacy lead presents a 25-slide deck quarterly to the executive team covering: state of the cohorts (advocates, champions, CAB), top referrals and references, case-study and content output, program-attributable deals, advocate sentiment trends, and the forward quarter's program roadmap.

## 11. Practical Use Cases

### 11.1 Use Case — A Promoter Becomes a Referrer

Mid-market 3-branch chain in Riyadh. NPS pulse at month 6 returned 10. Owner opted into the Advocates community Week 1 after the prompt. Completed first Influitive challenge (a 7-question product feedback survey) Week 3, earning 80 points. CSM personally thanked him by name in a Loom video on Week 5. At month 9 the CSM asked him to refer a specific Riyadh garage owner whose name had come up in a prior conversation. He made the introduction by WhatsApp, the referred prospect booked a demo within a week, and the deal closed 38 days later for SAR 64,000 ARR. The referrer received SAR 5,000 in account credit and a LinkedIn shoutout from the founder.

### 11.2 Use Case — A Champion's Year

7-branch chain in Jeddah. Enters the Champions program at month 14. Year 1 as Champion: 3 reference calls delivered, 1 case study filmed (a 4-minute video used as homepage hero), 2 webinar appearances (one Arabic, one English), 4 referrals introduced (2 closed-won, combined ACV SAR 168,000), 1 CAB meeting attended as guest. Rewards collected: SAR 14,000 in referral credit, speaking honoraria of SAR 6,000, public recognition across 11 channels, beta access to 3 features. Champion is now a CAB member.

### 11.3 Use Case — Recognition Beats Cash

Single-branch garage owner in Buraydah. Joined the Advocates community in Year 2. When offered the standard cash referral incentive he declined: "I'm not comfortable taking money for recommending you." Program lead pivoted: same activity, the recognition path instead — a LinkedIn post from the founder, a Champion-Wall placement, a free Academy seat for the customer's son. Customer accepted enthusiastically and went on to refer 6 garages over 18 months, four of which closed.

### 11.4 Use Case — An Advocate Who Burned Out

Mid-market customer aggressively pursued by the CSM for references — 9 reference calls in a 14-month period. NPS slipped from 10 to 6, then to 3. Exit interview revealed reference fatigue as the primary cause. Customer remained on the platform but withdrew from Advocates community. Lesson formally documented and the one-ask-per-quarter rule rewritten to be enforced by Influitive's quota system.

### 11.5 Use Case — A Customer-Partner Dual Role

Customer in Eastern Region runs his own garage on SalisAuto and is also a Channel Partner reselling SalisAuto to ~20 other garages in his network. As Champion he receives recognition; as Partner he receives 6% revenue share. His combined activity in 2025 produced SAR 480,000 in attributed ARR. He is the single most economically productive participant in either program.

## 12. Related Topics, Sources, and Audiences

### 12.1 Related Topics

- `00_theme_overview.md` — lifecycle framework
- `03_retention_and_renewal_playbook.md` — what produces promoters
- `06_reference_program.md` — the reference subset of advocacy
- `07_customer_advisory_board.md` — the most senior advocates
- `theme_07_partner_channel/` — the channel-partner program
- `theme_06_brand_marketing_assets/` — content production
- `_TOPIC_FULL/21_customer_experience_features.md` — loyalty program

### 12.2 Sources

- Influitive community analytics Q1 2024 – Q4 2025
- HubSpot referral-attribution report (internal)
- 2024 referral-incentive A/B experiment results
- Advocate quarterly NPS surveys (internal)
- Champions Summit 2024 + 2025 post-event reports

### 12.3 Audiences

- CMO and Marketing leadership
- Advocacy program lead and team
- VP Customer Success (CSM coordination)
- Founder (recognition posts and CAB)
- Sales (referral attribution and AE coordination)
- Product (Champion feedback intake)

---

*Document length: ~5,000 words. Part of `_TOPIC_EXPANSION_FULL/theme_05_customer_lifecycle/`.*
