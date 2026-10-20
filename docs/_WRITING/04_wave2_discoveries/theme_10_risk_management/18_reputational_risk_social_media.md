# Social-Media Reputational Risk — SalisAuto / SLIS-GMS

## Executive Summary
Reputational damage in the social-media era moves at the speed of one viral post. SalisAuto's brand carries trust built over years of disciplined workshop quality and dealer relationships; that capital can be eroded in hours by a poorly-handled customer complaint, a video of a workshop incident, an employee statement misinterpreted, or a fabricated narrative. This document defines our social-media reputational-risk model: monitoring stack, severity classification, response speed targets, escalation paths, and the human / governance overlay that prevents both over-reaction and under-reaction. We treat reputational risk as a measurable operational risk with quantifiable revenue exposure, not a soft topic owned by marketing. The goal: first-response within 60 minutes on critical events, a calibrated tone that protects trust, and post-incident learning that prevents repetition.

## Table of Contents
1. The Reputational Risk Landscape
2. Monitoring Stack and Detection
3. Severity Classification and Response Speed
4. Response Playbook and Tone
5. Crisis Comms Coordination
6. Governance, Metrics, and Recovery
7. Three Use Cases
8. Related Topics, Sources, Audiences

## 1. The Reputational Risk Landscape
SalisAuto's reputational surface includes:

- **Customer-facing.** Workshop quality complaints, billing disputes, sales-experience claims, accessibility, time-to-service.
- **Employee-facing.** Workplace culture posts, alleged discrimination or unsafe conditions, salary discussions, layoff coverage.
- **Operational events.** Workshop fires or accidents, fatal or serious injury, environmental spills, recalls.
- **Vendor and partner.** Sub-supplier scandals (forced labor allegations, environmental), brand association.
- **Regulatory and political.** Sanctions exposure, tax disputes, fines, public statements by executives.
- **Misinformation.** Fabricated screenshots, AI-generated voice/video, impersonation accounts.

Each carries a different propagation pattern. Customer complaints often grow on TikTok and X (Twitter). Employee stories on LinkedIn and X. Operational events on news sites with social amplification. Misinformation peaks earliest and hardest.

```
REPUTATIONAL RISK SURFACE — TYPICAL PROPAGATION

Source             Platform         Time-to-peak   Half-life
Customer complaint  X / TikTok        4-12h          2-3d
Employee story      LinkedIn / X      12-24h         5-7d
Operational event   News + social     2-6h           10-30d
Misinformation      X / WhatsApp      1-4h           3-7d
Influencer review   YouTube           1-3d           weeks-months
```

## 2. Monitoring Stack and Detection
Detection precedes response. The monitoring stack covers:

**Branded keyword tracking.**
- SalisAuto (English, Arabic transliteration, common misspellings)
- SLIS-GMS, key dealer-network brand names
- Executive names (CEO, MD, public-facing leaders)
- Workshop location names + brand
- Trademarked product / service names

**Sentiment and anomaly.**
- Daily sentiment score per platform (baseline vs delta)
- Volume anomaly detection (3 sigma above 30-day baseline)
- Engagement velocity (likes/shares per minute on a single post)

**Influence-weighting.**
- Account-follower threshold (engage faster on high-influence posts)
- Verified accounts, journalists, KSA influencer list
- Re-shares by influencer accounts

**Platforms monitored.**
- X (Twitter), TikTok, Instagram, YouTube, LinkedIn, Snapchat
- Reddit (English-language diaspora)
- Google reviews (workshops)
- Local news sites and aggregators
- WhatsApp Business inbound (where customers reach us directly)

**Tooling.** A commercial social-listening tool (e.g., Brandwatch, Talkwalker, Meltwater) with KSA-language NLP, plus a manual analyst rotation 7 days a week, plus weekend on-call.

```
MONITORING DETECTION FLOW

[Listening platform] → Anomaly / keyword hit
        ↓
[Analyst triage 24/7]
        ↓
[Severity classification rules + judgment]
        ↓
[Routing: Customer Care | Comms | Crisis Team | Legal]
        ↓
[Response within target SLA]
```

## 3. Severity Classification and Response Speed
Not every post is a crisis. Misclassification in either direction is costly.

| Severity | Criteria | First-response SLA | Owner |
|---|---|---|---|
| Critical | Operational event, executive named, > 100k impressions, regulatory or safety angle | 30 minutes | Crisis team |
| High | Customer / employee story going viral (>10k impressions, accelerating), influencer involved | 60 minutes | Comms lead + customer care |
| Medium | Negative post, moderate engagement, factual or reasonable claim | 4 hours | Customer care |
| Low | Standard complaint or comment, low engagement | 24 hours | Customer care |
| Noise | Spam, bot, irrelevant mention | — | Auto-handle |

**First-response is not the resolution.** It is the demonstration that we have noticed, are taking it seriously, and have a path forward. Resolution can take longer; silence cannot.

**Speed-vs-care trade-off.** Speed reduces narrative formation; care prevents errors. Pre-approved holding statements bridge the gap — they say something true, calm, and empathetic while we work the substance.

## 4. Response Playbook and Tone
The playbook is rule-based but humans decide.

**Holding statement template (first 60 min).**
"We've seen your post and we're sorry that you've had this experience. A member of our customer care team is looking into it right now and will be in touch within [X] hours. We take this seriously."

**Tone rules.**
- Empathy first, defense never first.
- Specific, not generic. Reference the customer's actual issue.
- Move to private channel after the first public acknowledgement.
- Never argue facts in public threads.
- Never sue customers for posts. Defamation litigation against ordinary customers destroys reputation regardless of merit.
- Apologize for the experience even when the underlying complaint is wrong.

**What we do not do.**
- Delete legitimate critical posts on our own pages (looks like censorship; backfires).
- Mass-block.
- Use bots to flood positive replies (detected and amplifies the backlash).
- Engage in side debates with non-aggrieved commenters.

**Escalation paths.**
- Customer Care: handles Low / Medium with empathy script
- Comms Lead: drafts High response, coordinates with Customer Care
- Crisis Team: convened for Critical; CEO + CRO + Comms + Legal + relevant functional head
- Legal: consulted on accuracy, defamation, regulatory exposure — not as veto over speed

**Apology architecture.** Calibrated apology has three parts: acknowledgement of impact ("We hear that this caused frustration"), ownership where warranted ("We made a mistake in X"), and action ("We have done Y; we are doing Z"). Avoid the non-apology ("We're sorry you feel that way").

## 5. Crisis Comms Coordination
Critical events require multi-channel orchestration.

**War-room composition.**
- CEO or designated principal
- CRO (operating discipline)
- Communications Director (channel strategy)
- General Counsel (regulatory, legal exposure)
- Customer Care Lead (frontline)
- Function head most relevant (e.g., Workshop Director if operational event)
- IT / Security (if cyber-related)
- HR (if employee-related)

**Communication channels coordinated.**
- Public statement on owned channels (corporate site, social profiles)
- Customer email cascade (segmented if needed)
- Employee internal note (within 30 min — internal trust matters)
- Media relations (proactive outreach to credible journalists)
- Investor / parent group brief
- Regulator notification (if scope warrants)

**Sequencing.** Employees first or close to first; customers second; media third; regulators per legal advice. Employee leak prevention requires that employees hear from us before they hear from social media.

**Decision logging.** All war-room decisions logged with timestamp and rationale. Useful for after-action review and for any future regulatory or litigation context.

```
CRISIS RESPONSE TIMELINE — CRITICAL EVENT (target)

T+0min   Detection (monitoring or escalation)
T+15min  Severity confirmed Critical; war-room convened
T+30min  Initial holding statement on owned channels
T+45min  Internal employee note
T+60min  Direct outreach to affected parties
T+2h     Update statement with facts as known
T+4h     Media briefing if warranted
T+24h    First post-mortem; communication plan iterated
T+72h    Substantive resolution communication
T+2wk    Post-incident review; lessons documented
```

## 6. Governance, Metrics, and Recovery
Reputational risk reports into the CRO and is reviewed at Risk Committee.

**Operating metrics.**
- Mentions volume per week, by sentiment, by platform
- Median first-response time by severity tier
- Rate of escalation from Medium to High (process leak indicator)
- Net-sentiment trend on brand
- Influence-weighted sentiment (heavier weight on high-follower accounts)
- Resolution rate of complaints arriving via social channels

**Health indicators.**
- Negative-event frequency
- Recurrent issue clusters (same complaint repeating)
- Time-to-recovery of sentiment baseline after crisis
- Glassdoor / Indeed / similar reviews (employee voice)

**Recovery measurement.** After a crisis, we track sentiment baseline recovery for 90 days. Full recovery is rare; the question is which baseline we settle into.

**Annual reputational-risk review.** Comms team produces an annual report — what happened, what we learned, what changed.

## 7. Three Use Cases

**Use Case 1: Customer Workshop Complaint, Viral Within 6 Hours.**
A customer posts a video of damage allegedly caused at a workshop. The post hits 200k views in 4 hours. Monitoring catches it at hour 1; severity confirmed High at hour 1.5; war-room convened. Public holding statement at 90 min. Direct contact with customer at hour 2 via WhatsApp. Internal video review confirms partial fault on a specific technician. Compensation offered; public acknowledgement of the issue and corrective process at hour 8. Post sentiment turns supportive within 24 hours.

**Use Case 2: Impersonation Account Spreading False Promotion.**
A fake account using SalisAuto branding posts a fraudulent "win a car" promotion harvesting personal data from respondents. Monitoring catches within 2 hours. Comms posts authoritative debunk on owned channels and reports the account on all platforms; platform takedown achieved within 8 hours. Customer Care answers individual queries. Internal lesson: register defensive handles on all major platforms.

**Use Case 3: Operational Event — Workshop Fire.**
A workshop fire late at night, no injuries, partial property damage. Internal incident response correct. Local news picks up by morning. Crisis team convenes at 5am. Statement issued by 6am acknowledging event, confirming no injuries, thanking Civil Defense, outlining customer continuity (vehicles being moved to sister workshop, claims process). Customers contacted directly through the day. Reputation impact contained because the response was fast, accurate, and human.

## Related Topics
- Theme 12 — Crisis simulation and full crisis exercise
- Theme 10 — Customer-side risk
- Comms — Annual reputational-risk review
- HR — Employee voice / Glassdoor monitoring

## Sources
- IRM Reputational Risk Guidance
- Industry incident post-mortems
- Internal: Crisis comms manual, social listening reports

## Audiences
- Primary: Comms Director, CRO, CEO, General Counsel
- Secondary: Customer Care, HR, Workshop directors
- Tertiary: Board (Reputational-Risk dashboard)
