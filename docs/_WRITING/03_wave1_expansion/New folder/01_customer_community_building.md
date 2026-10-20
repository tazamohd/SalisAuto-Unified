# Customer Community Building — The SalisAuto Garage Owner Network

## Executive Summary

SalisAuto's customer community is the single highest-leverage retention and advocacy asset the company owns outside the product itself. A garage owner who participates in the community at least once a month renews at 96% versus the platform-wide 89% baseline, refers 2.7 new prospects per year versus 0.4 for non-participants, and submits product feedback rated useful by Product at 4.3× the rate of silent customers. This document specifies the SalisAuto community programme end-to-end: the platform decision (Discourse for forums plus Circle for premium cohorts), the segmentation into General Owner Forum, Service Advisor Circle, Technician Workshop, and Platinum Council, the moderation operating model, the online event calendar (monthly office hours, quarterly virtual majlis, annual SalisAuto Connect), the recognition system tied to Bronze→Platinum loyalty tiers, the content seeding programme, the moderator handbook, and the KPI dashboard the Community Manager owns. Designed as the operating manual for the Community Manager, the CSM team, and Marketing's community-marketing function.

## Table of Contents

1. Why Community Matters for SalisAuto
2. The Four-Tier Community Architecture
3. Platform Selection — Discourse and Circle
4. The Saudi Garage Owner Context
5. Online Events Programme
6. Recognition, Reputation, and Loyalty Tier Integration
7. Moderation, Governance, and Community Health
8. Content Seeding and Curation
9. KPIs and the Community Health Dashboard
10. Practical Use Cases
11. Related Topics, Sources, and Audiences

## 1. Why Community Matters for SalisAuto

SalisAuto sells into an industry where peer trust outweighs vendor marketing by an order of magnitude. A Saudi garage owner considering switching DMS platforms will consult a respected fellow owner before a single SalisAuto AE call. The community is therefore not a marketing nicety — it is part of the acquisition funnel, part of the retention engine, and part of the product-feedback loop.

### 1.1 The Three Strategic Roles

The community plays three roles simultaneously, each measured differently.

**Acquisition role.** Public-readable threads on the General Owner Forum rank in Google for Arabic and English long-tail queries like "ZATCA Phase-2 garage software" or "best DMS for 8-bay workshop Riyadh." 14% of self-service inbound leads in 2025 traced their first SalisAuto exposure to a forum thread. The community is, in effect, the company's largest organic search asset.

**Retention role.** Members who post at least once a quarter renew at 96%. Members who reply to another member's question at least once a quarter renew at 98%. Posting and replying both signal active investment in the platform; that investment is itself a switching cost.

**Product role.** The Tech Workshop subforum surfaces real workflow problems faster than any internal QA process. Product runs a weekly "community signals" review where the PM scans the past 7 days of feature-request threads, votes, and complaint patterns. 22% of features shipped in 2025 had their origin or sharpening in a community thread.

### 1.2 Network Effects

A community is not linear. Each new active member raises the value of the community for every other member, which raises the renewal rate and engagement rate, which raises the rate at which existing members invite new members. SalisAuto's community has crossed the activation threshold (roughly 400 monthly active posters) where this flywheel runs on its own.

## 2. The Four-Tier Community Architecture

The community is segmented into four tiers with different access criteria, content focus, and engagement cadences.

### 2.1 Tier Overview

| Tier | Audience | Platform | Access | Primary Content |
|---|---|---|---|---|
| General Owner Forum | All customers + prospects | Discourse (public-read, login-write) | Free, any owner_admin role | Operational questions, peer Q&A, announcements |
| Service Advisor Circle | Service advisors at customer garages | Discourse private category | Invitation, `service_advisor` role | Workflow tips, customer-handling, WhatsApp templates |
| Technician Workshop | Technicians | Discourse private category | Invitation, `technician` role | OBD-II tricks, repair patterns, parts sourcing |
| Platinum Council | Platinum-tier customers only | Circle | Auto-enrolled at Platinum | Roadmap previews, executive briefings, peer-to-peer at owner level |

### 2.2 Why Four Tiers and Not One

A single mega-community fails for two reasons. First, the technician asking how to clear an ECU fault code does not want to wade through threads about ZATCA Phase-2 reporting. Second, the Platinum-tier owner negotiating a SAR 500,000 expansion will not share competitive concerns in a public forum. Segmentation matches content to audience need and preserves the candor that makes community valuable.

### 2.3 Cross-Tier Flow

A thread that begins in the Service Advisor Circle can be promoted to the General Owner Forum if the moderator judges it useful to a wider audience (with the original author's consent). This explicit "promote" workflow turns the private tiers into incubators for content that earns broader visibility.

## 3. Platform Selection — Discourse and Circle

The platform decision was made in 2024 after a 3-month evaluation. The criteria and outcome are documented here so future re-evaluations have a baseline.

### 3.1 Why Discourse for the Open Forum

Discourse won the public forum decision on six dimensions: bilingual RTL/LTR support is excellent (critical for Arabic), the Trust Level system is mature (gives us the reputation primitive), the API is comprehensive (lets us mirror Discourse profile data into Gainsight), self-hosting on AWS Riyadh region keeps Saudi data residency compliance straightforward, the threaded reply model fits long-form technical Q&A, and total cost of ownership at our scale is ~SAR 84,000/year versus ~SAR 220,000 for the closest commercial alternative.

### 3.2 Why Circle for the Platinum Council

Circle was chosen for the Platinum Council because the experience design matters more than the price at that tier. Circle's cohort-based event flows, the high-quality video-call integration, and the polished mobile experience reflect the Platinum positioning. The Platinum Council has only ~40 members today; per-seat economics are not the deciding factor.

### 3.3 Integration Architecture

```
+-----------------+        +----------------+        +----------------+
| Discourse       | -----> | Community Sync | -----> | Gainsight      |
| (Open + Adv +   |        | Service        |        | (member health |
|  Tech tiers)    | <----- | (Node, hourly) | <----- |  signals)      |
+-----------------+        +----------------+        +----------------+
        |                          |                         |
        v                          v                         v
+-----------------+        +----------------+        +----------------+
| HubSpot         |        | Snowflake      |        | SalisAuto      |
| (lead capture   |        | (analytics     |        | product (deep  |
|  from forum)    |        |  warehouse)    |        |  links to nav) |
+-----------------+        +----------------+        +----------------+
```

Discourse user profile fields are extended with `salisauto_customer_id`, `loyalty_tier`, `lifecycle_stage`, and `csm_owner`. Circle posts and events sync into the same warehouse. Every community signal is therefore queryable alongside product usage and revenue data.

## 4. The Saudi Garage Owner Context

A copy-pasted "best practices" community programme designed for SaaS communities in the US will not work for SalisAuto. The Saudi garage owner audience has specific norms that the programme must respect.

### 4.1 Cultural Norms That Shape the Programme

**Relationship before transaction.** A new owner joining the forum will not jump straight into asking a technical question. They will introduce themselves, sometimes mention their region or family business name, and wait for an acknowledgment from senior members. The onboarding flow encourages this with a structured "Introduce yourself" template.

**WhatsApp is the real channel.** The forum is for archived, searchable, long-form discussion. The WhatsApp groups (separate per region, moderated by SalisAuto field staff) carry real-time peer chatter. SalisAuto runs both deliberately; the forum is the system of record, WhatsApp is the system of conversation.

**Arabic-first, English-tolerant.** 78% of posts on the General Owner Forum are in Arabic. The Tech Workshop subforum runs about 60/40 Arabic/English because parts catalogues and ECU documentation are often in English. Auto-translation by a fine-tuned LLM is offered as an opt-in toggle per user.

**Respect for elders and reputation.** Senior owners (those running 10+ year businesses) are afforded deference. The reputation system needs to reflect this, not flatten it. The "Master Owner" badge requires 5+ years of business operations evidenced in onboarding, not just forum activity.

### 4.2 Regional Sub-Communities

Within the General Owner Forum, regional tags (Riyadh, Eastern Province, Western Province, Northern Borders, Southern) let owners filter to their geography. Regional WhatsApp groups parallel these tags. Annual SalisAuto Connect events rotate the host region — Riyadh in 2024, Jeddah in 2025, Dammam planned 2026.

### 4.3 Language and Tone

The Community Manager and all moderators are bilingual native Arabic speakers. Replies from the SalisAuto team use the formal "حضرتك" (your honour) form when addressing senior members, casual forms with newer members who have established familiarity. Tone is documented in the Moderator Handbook §3.

## 5. Online Events Programme

Events convert lurkers into participants and participants into advocates. The events calendar is fixed and predictable so members can plan attendance.

### 5.1 The Standard Cadence

| Event | Frequency | Audience | Format | Avg Attendance |
|---|---|---|---|---|
| Office Hours with a SalisAuto Engineer | Monthly | General Forum | 60 min Zoom, Q&A | 80 |
| Virtual Majlis | Quarterly | General Forum | 90 min, owner-to-owner panel | 140 |
| Service Advisor Roundtable | Monthly | Service Advisor Circle | 45 min focused topic | 35 |
| Tech Tuesday | Bi-weekly | Technician Workshop | 30 min repair pattern demo | 50 |
| Platinum Roadmap Briefing | Quarterly | Platinum Council | 60 min with VP Product | 28 |
| SalisAuto Connect | Annual | All | In-person 2-day conference, 1 day virtual | 600 (in-person) + 1,400 (virtual) |
| New Feature Webinars | Per feature | All | 30 min, recorded | 200–400 |
| Onboarding Cohort Welcome | Weekly | New customers | 30 min group orientation | 12 |

### 5.2 The Virtual Majlis

The Virtual Majlis is the flagship community event. The format is deliberate: three garage-owner panelists discuss a single operational topic ("How we cut warranty claim friction by 60%", "Going paperless: lessons from 18 months"), moderated by the Community Manager, with audience Q&A in the second half. No SalisAuto product pitch. The owners do the talking; SalisAuto holds the microphone.

Each Majlis is recorded, transcribed in both languages, and turned into a 1,500-word blog post within 7 days. The blog posts have become some of the highest-trafficked organic content on the SalisAuto site — peer-told stories outperform vendor-told stories.

### 5.3 SalisAuto Connect — The Annual Conference

Two days in-person plus one day virtual. Day 1: keynotes (founder, VP Product, two customer keynotes), product roadmap, awards ceremony. Day 2: workshops, peer roundtables, vendor village (parts suppliers, insurance, ZATCA service providers). Day 3 (virtual): replays plus an Ask-Me-Anything with the founder. Catered, no charge for Platinum customers, SAR 750 for Gold, SAR 1,500 for Silver and Bronze. Tiered pricing makes the event a Platinum perk worth roughly SAR 4,000 perceived value per attendee.

## 6. Recognition, Reputation, and Loyalty Tier Integration

Recognition systems work when they are real, visible, and tied to status that matters. SalisAuto layers community reputation onto the existing loyalty tier (Bronze → Silver → Gold → Platinum) rather than inventing a parallel scheme.

### 6.1 Reputation Primitives

Discourse's Trust Levels (TL0 → TL4) are the underlying mechanism. SalisAuto renames them and ties them to badges and perks.

| Internal Name | Discourse TL | How Earned | Perks |
|---|---|---|---|
| New Member | TL0 | Join | Read everything, ask anything |
| Active Member | TL1 | Read 30 posts, 15 topics | Post links, upload attachments |
| Trusted Member | TL2 | 20 days visiting, 100 posts read | Invite users, edit own posts longer |
| Regular | TL3 | Sustained quality activity over 100 days | Re-categorise topics, hide posts |
| Master Owner | TL4 (custom) | Manual grant by Community Manager | Lounge access, draft mod tools |

### 6.2 The Master Owner Programme

Master Owner is the apex community status. Criteria are documented and applied consistently:

- 12+ months of active community participation
- 5+ years of garage business operations
- Demonstrated helpfulness (50+ accepted-answer flags from peers)
- Endorsement from the assigned CSM
- One-time founder approval

Master Owners receive: a physical badge for their workshop wall, early access to beta features, an annual founder dinner at SalisAuto Connect, and the right to wear the Master Owner tag in forum posts. There are 23 Master Owners as of 2026 Q2 across a customer base of approximately 1,800 paying garages.

### 6.3 Loyalty Tier Integration

The loyalty tier (Bronze → Platinum) is the commercial relationship status. Community reputation is the participation status. They are independent but visible together on every member profile. A Bronze-tier customer can be a Master Owner; a Platinum-tier customer can be a New Member. The pairing communicates two distinct dimensions: commercial commitment and community contribution.

### 6.4 Badges Beyond Trust Levels

| Badge | Criterion |
|---|---|
| First Post | Self-explanatory |
| Helping Hand | First accepted answer |
| Champion (Bronze/Silver/Gold) | 10 / 50 / 200 accepted answers |
| ZATCA Hero | 5+ accepted answers in the ZATCA category |
| Founder's Mention | Founder explicitly thanks you in a post |
| Connect Attendee 2024/25/26 | Attendance at SalisAuto Connect |
| Beta Tester | Participated in a beta with usable feedback |
| Translator | Contributed to translation of help content |

Badges are visible on profiles and on every post the member makes. Members report (in surveys) that badges are the second-most-motivating recognition primitive after explicit thanks from a SalisAuto staff member.

## 7. Moderation, Governance, and Community Health

A community is the moderation. Without moderation, communities degrade into low-quality noise within months. SalisAuto invests proportionally.

### 7.1 The Moderation Team

| Role | Headcount | Source | Responsibilities |
|---|---|---|---|
| Community Manager | 1 FTE | SalisAuto employee | Strategy, calendar, escalations, KPI ownership |
| Senior Moderators | 2 FTE | SalisAuto employees (bilingual) | Daily moderation, content seeding, event hosting |
| Volunteer Moderators | 6 | Customer Master Owners | Flag triage, welcome new members |
| CSM as Moderator | 8 part-time | Existing CSM team | Subforum coverage in their accounts |

### 7.2 The Moderation Workflow

```
Post submitted
      |
      v
Automated spam/profanity check (Akismet + Arabic custom dict)
      |
      v
Flagged? -- No --> Published
      |
     Yes
      |
      v
Volunteer moderator triages (target: <2 hr response)
      |
      v
Escalate? -- No --> Resolved (educate, edit, or remove)
      |
     Yes
      |
      v
Senior moderator review (target: <4 hr response)
      |
      v
Escalate to Community Manager? -- if pattern, legal risk, or community-wide
```

### 7.3 The Three Forbidden Categories

The community has three hard rules, enforced firmly:

1. **No direct competitor comparisons that misrepresent.** Members may say they switched from another product; they may not post fabricated competitor screenshots or pricing claims.
2. **No racial, sectarian, or political content.** The community is about garages. The line is firm.
3. **No vendor solicitation outside the Vendor Village category.** Parts suppliers, insurance brokers, and other vendors are welcome in their designated category and nowhere else.

Violations escalate from a warning, to a temporary mute (7 days), to a permanent ban (rare — 4 cases in 2025).

### 7.4 Conflict Resolution

When two members are in active conflict in a thread, the moderator's first move is a private message to both, not a public correction. Public correction shames the senior member in front of peers, which generates more conflict than it resolves. The private-first protocol is documented in the Moderator Handbook §4.

## 8. Content Seeding and Curation

A forum where members ask questions into a void will die. SalisAuto seeds.

### 8.1 The Weekly Content Calendar

The Community Manager and Senior Moderators jointly run a weekly content calendar. Each week ships:

- 1 "How we…" peer-story post (sourced from a real customer with their permission)
- 1 "Engineering corner" post from a SalisAuto engineer (release notes, deep-dive)
- 1 question prompt to drive replies ("What's the most useful WhatsApp template you've built?")
- 1 curated round-up of the past week's top threads
- 2–3 event reminders or recaps

This cadence ensures fresh top-of-forum content every day, which keeps members coming back.

### 8.2 The "Best of" Promotion Workflow

Every Monday morning, the Senior Moderators review the past week's threads and identify the top 3 by community value. These are promoted to the forum homepage banner, included in the weekly digest email (sent to 4,200 subscribers), and considered for promotion to the public blog.

### 8.3 Sourcing Peer Stories

Peer stories are the highest-value content the community produces. Sourcing them requires effort. The CSM team is incentivised: each documented and published customer story earns the CSM 1,000 internal points (5 stories = a small bonus). The Community Manager runs a quarterly "story safari" workshop with CSMs to surface candidates.

## 9. KPIs and the Community Health Dashboard

What gets measured drives behaviour. The Community Manager presents a fixed dashboard monthly to the VP Marketing and quarterly to the founder.

### 9.1 Core KPIs

| KPI | Target 2026 | 2025 Actual | Owner |
|---|---|---|---|
| Monthly active posters | 600 | 412 | Community Manager |
| Monthly active readers | 4,200 | 3,140 | Community Manager |
| New member sign-ups | 200/month | 148/month | Community Manager |
| Reply latency (median) | <4 hours | 3.2 hours | Senior Moderators |
| Accepted-answer rate | >55% of questions | 51% | Community + CSM |
| Net Community Score (community NPS) | +50 | +47 | Community Manager |
| Renewal rate, community-active | >95% | 96.1% | CSM org |
| Community-sourced leads/month | 25 | 18 | Marketing |
| Master Owner count | 30 | 23 | Founder approval |

### 9.2 The Community Health Index

A composite 0–100 score computed weekly:

- 30% activity (posts, replies, reactions per active member)
- 25% breadth (% of customer base touching the community in 30 days)
- 20% quality (accepted-answer rate, average reply length)
- 15% sentiment (CSAT pulse of a sampled cohort)
- 10% growth (net new active members)

The Community Health Index is shown in Gainsight alongside per-customer health scores; a community-wide dip triggers a Community Manager investigation.

### 9.3 Attribution to Revenue

Each renewal is tagged in Gainsight with a flag: was this customer community-active in the 90 days before renewal? Quarterly the VP CS pulls the cross-tab. The 7-point gap between community-active and silent customers translates to approximately SAR 4.2M in retained ARR in 2025, against a fully-loaded community cost of SAR 1.6M. The payback ratio is 2.6× before accounting for acquisition impact, advocacy, and product feedback.

## 10. Practical Use Cases

### 10.1 Use Case — ZATCA Phase-2 Rollout Crisis Avoided

When ZATCA announced the Phase-2 Wave-8 cutover dates in early 2025, the General Owner Forum saw 230 questions in 10 days. The Senior Moderators triaged, the SalisAuto compliance lead authored a pinned mega-thread, and 14 customer-volunteer Master Owners answered repeat questions. Support tickets on the topic ran 60% below what the team had forecasted. The forum absorbed roughly 400 ticket-equivalents of support load over the 30-day rollout window.

### 10.2 Use Case — A Beta That Beat Internal QA

The "service-advisor mobile" beta shipped to the Service Advisor Circle in March 2025. Within 11 days the Circle had identified 23 distinct bugs and 8 high-value workflow improvements — none of which had been caught in internal QA. The Product team estimated this round of beta feedback had compressed roughly 2 months of post-GA support and patching into 11 days of pre-GA refinement.

### 10.3 Use Case — The Master Owner Who Won an Award

Abu Fahad (anonymised), Master Owner since 2023, has 142 accepted answers and runs a 14-bay chain in the Eastern Province. At SalisAuto Connect 2025 the founder presented him with the inaugural Master Owner of the Year award — a plaque, a SAR 25,000 community-services grant earmarked for content he wanted to produce, and a year-long content-creator collaboration. The cost was modest; the visible recognition reset every Master Owner's understanding of how seriously SalisAuto takes peer contribution. Master Owner activity rose 38% in the quarter following Connect.

## 11. Related Topics, Sources, and Audiences

### 11.1 Related Topics

- `02_user_generated_content_programs.md` — UGC content pipeline
- `03_customer_success_automation.md` — community signals feed CSM playbooks
- `05_customer_education_academy.md` — Academy integrates with community
- `_TOPIC_EXPANSION_FULL/theme_05_customer_lifecycle/02_customer_onboarding_playbook.md` — onboarding feeds new members
- `_TOPIC_EXPANSION_FULL/theme_05_customer_lifecycle/03_retention_and_renewal_playbook.md` — community is a retention lever

### 11.2 Sources

- Discourse Trust Level documentation
- Circle.so platform documentation
- SalisAuto 2025 community cohort analysis (internal)
- SalisAuto Community Health Index v2.0 (internal)
- VP Marketing quarterly community review Q4 2025
- Saudi garage owner research interviews (2024–2025, n=42)

### 11.3 Audiences

- VP Marketing
- Community Manager and Senior Moderators
- VP Customer Success and CSM team
- Product (community signals consumer)
- Founder (Master Owner approval, executive presence)

---

*Document length: ~2,500 words. Part of `_TOPIC_WAVE2_DISCOVERIES/theme_05_customer_lifecycle/`.*
