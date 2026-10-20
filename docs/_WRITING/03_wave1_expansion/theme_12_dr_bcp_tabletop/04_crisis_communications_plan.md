# SalisAuto Crisis Communications Plan

## Executive Summary

A crisis is not what happens — a crisis is what people perceive happened. SalisAuto's Crisis Communications Plan codifies how the company speaks (and stays silent) when something has gone wrong, when something might be about to go wrong, or when something has been alleged about it. The plan is built on five pre-approved holding-statement families covering the recurring catastrophe shapes the company can credibly anticipate — customer-data breach, prolonged service outage, regulatory enforcement, executive misconduct, and sudden founder departure — and on an escalation matrix that names exactly who speaks, when, on which channel, with which authority, and with which template open in front of them. The CMO owns the plan, the CEO is the senior spokesperson on existential matters, the GC clears every external word relating to regulators or litigation, and the entire customer-facing workforce understands that all media enquiries route to a single mailbox. The plan covers internal staff communications, customer notifications (email, in-app, status page), regulator filings (NDMO, CITC, SAMA, ZATCA), social-media monitoring and response, press handling, and the social and legal subtleties of crisis communication in the Kingdom of Saudi Arabia. Templates are pre-drafted so that under pressure the team is editing, not authoring; messaging is honest because the alternative is worse.

## Table of Contents

1. Crisis Communications Principles
2. Escalation Matrix & Roles
3. Holding-Statement Library
4. Customer Notification Workflows
5. Regulator Notification Templates
6. Social Media Handling
7. Press & Media Handling
8. Internal Communications During Crisis
9. Post-Crisis Communication & Trust Repair
10. Use Cases
11. Related Topics
12. Sources
13. Audiences

---

## 1. Crisis Communications Principles

### 1.1 The five rules

1. **Tell the truth.** Lies always come out. The lie becomes the story.
2. **Tell it first.** If the public learns it from us, we frame it. If they learn from a journalist, the journalist frames it.
3. **Tell it once.** A single authoritative source — the holding statement, then the published update, then the post-mortem. No contradicting accounts.
4. **Tell it with care.** People — staff, customers, families — are reading the words. Tone matters.
5. **Tell it again.** Cadenced updates beat sporadic ones. Silence reads as confusion or cover-up.

### 1.2 The hierarchy of audiences

In an active crisis, audiences are addressed in this order — but the gap between them is measured in minutes, not hours:

```
1. People at risk           (staff safety, customer-data subjects)
2. Internal staff           (so they don't learn it from outside)
3. Affected customers       (so they can act)
4. All customers            (so the brand is controlled)
5. Regulators               (within statutory clocks)
6. Investors / board        (continuity of trust)
7. Press                    (control the narrative)
8. The general public       (via press + social)
```

This order is not negotiable. A staff member who learns about an incident from Twitter has been failed.

### 1.3 The KSA cultural register

KSA crisis communication has its own register. Three rules tuned for the market:

- **Formality.** Arabic statements use formal register; English statements use measured corporate register. Casual or humorous tone is read as disrespect.
- **Religion-adjacent sensitivity.** Avoid imagery, phrasing, or timing (e.g. during Friday prayers, Ramadan) that could read as careless.
- **Hierarchy.** A statement signed by the CEO carries weight a statement signed by a department head does not. Match the signatory to the gravity.

### 1.4 What we never say

- "No comment" — reads as guilty
- "We are aware of reports" — passive-voice cover-up flag
- Speculation about cause — until forensics confirms
- Numbers we cannot substantiate
- Promises we may not keep
- Anything joking about the situation
- Anything blaming a named individual (junior staff, a vendor) publicly

### 1.5 Bilingual posture

All customer-facing crisis communication in KSA is bilingual — Arabic and English. The Arabic version is authoritative when distributed to Saudi customers, government, and press. Translations are pre-prepared for the holding-statement library; live translation happens by the CMO's Arabic-native communications lead.

---

## 2. Escalation Matrix & Roles

### 2.1 Spokesperson hierarchy

| Tier | Trigger | Spokesperson | Backup |
|------|---------|--------------|--------|
| 1 — Existential | Threat to company survival, founder issues | CEO | Board Chair |
| 2 — Strategic | Regulator action, mass-customer impact | CEO | COO |
| 3 — Operational | Service outage, contained incident | CMO | Head of Customer Success |
| 4 — Tactical | Customer-specific incident | Account owner | CMO |

Tiers do not skip. A Tier-3 incident may be elevated to Tier-2 by the CEO; it may not be elevated by the press.

### 2.2 Approval chain

| Asset | Author | Reviewer | Approver | Publisher |
|-------|--------|----------|----------|-----------|
| Status-page update | On-call engineer / CMO | Tech Lead | IC | StatusPage |
| Customer email — incident | CMO | GC + CTO | CEO (Tier 1/2) / CMO (Tier 3/4) | SendGrid |
| Customer email — breach | GC + CMO | CISO + CEO | CEO | SendGrid |
| Regulator letter | GC | CEO | CEO | Regulator portal |
| Press statement | CMO | GC | CEO | press@salisauto.com |
| Social-media post | CMO comms lead | CMO | CMO | LinkedIn / X / IG |
| Internal staff message | CMO + COO | CEO | CEO (Tier 1/2) / COO (Tier 3/4) | Slack #all + email |

### 2.3 Single press mailbox

All press enquiries are routed to `press@salisauto.com`. The mailbox is monitored 24/7 by the CMO's team (two-person on-call rota). Anyone receiving a press enquiry forwards it without responding. The standard auto-reply is:

> *"Thank you for reaching out. Your enquiry has been received by our communications team and will be responded to within 4 hours during business days, and at the earliest opportunity outside business hours. For urgent matters, please mark your subject 'URGENT'."*

### 2.4 Who absolutely never speaks

- Engineering staff (except in technical interviews about non-crisis topics, with CMO permission)
- Branch staff (refer to "regional manager")
- Junior comms staff (always referenced upward)
- The intern (an actual rule)

---

## 3. Holding-Statement Library

The holding statement is the first thing the company says publicly when a crisis has been confirmed or strongly suspected. It is short, honest, calm, and buys time. The library below has five pre-approved families. Each statement has a fill-in template that the CMO completes in real time.

### 3.1 Family A — Customer-data breach

**Statement A1 — Initial, within 4 hours of confirmation:**

> *"We have identified a security incident that may have affected some customer data. We have contained the incident and engaged independent forensic experts to determine the scope. We are working closely with the relevant authorities and will provide a detailed update within [24/48 hours]. Customers who may be directly affected will be contacted individually. We deeply regret the concern this may cause and remain committed to the security of every customer's information."*

**Statement A2 — Update at 24-72 hours:**

> *"Following the security incident disclosed on [date], our investigation has determined that [factual scope: X customers, Y types of data]. We have notified the National Data Management Office (NDMO) in accordance with Article 20 of the Personal Data Protection Law and are coordinating with [other regulators]. Affected customers have been individually notified and offered [credit monitoring / password reset / specific action]. We will publish a full post-incident summary within [X days]."*

**Statement A3 — Final, within 30 days:**

> *"On [date], SalisAuto experienced a security incident that affected the data of [X] customers. We disclose the following: [factual root cause, what was accessed, what was not, remediation taken, lessons applied]. We acknowledge the failure that allowed this incident to occur and the work we have done to prevent recurrence. We are grateful to the customers, partners, and regulators who have worked with us through this process."*

### 3.2 Family B — Prolonged service outage

**Statement B1 — Initial, within 15 minutes:**

> *"We are aware that some SalisAuto customers may be experiencing difficulty accessing the platform. Our engineering team is actively investigating. Updates will follow every 30 minutes via status.salisauto.com."*

**Statement B2 — Update during outage:**

> *"Update [time]: We have identified the cause of the disruption as [factual description]. Our team is [factual action]. Estimated recovery time: [conservative ETA]. We are operating on alternate infrastructure for [affected services]. We thank customers for their patience and apologise for the disruption."*

**Statement B3 — Resolved:**

> *"At [time], service was fully restored. The disruption affected [scope] for a duration of [time]. Root cause was [factual]. We are publishing a public post-mortem within [X days]. Customers who experienced material impact may be eligible for SLA credit per their agreement. We thank our customers for their patience."*

### 3.3 Family C — Regulatory enforcement

**Statement C1 — Initial:**

> *"SalisAuto confirms it has received a [notice / inquiry] from [regulator]. We are cooperating fully and are engaged in constructive dialogue with the regulator. We will not provide further comment on a live regulatory matter beyond what we are authorised to share."*

**Statement C2 — Update when authorised:**

> *"Further to our [date] communication, SalisAuto provides the following update on the [regulator] matter: [factual statement reviewed and authorised by GC and the regulator's communications office where required]. We continue to cooperate and remain committed to [the standard at issue]."*

**Statement C3 — Resolution:**

> *"SalisAuto has reached a resolution with [regulator] in connection with [the matter]. The terms include [factual]. We have taken [corrective actions] and have implemented controls to prevent recurrence. We thank the [regulator] for their professionalism through the process."*

### 3.4 Family D — Executive misconduct

**Statement D1 — Initial:**

> *"SalisAuto has been made aware of allegations concerning [a senior employee / executive]. We take such allegations with the utmost seriousness. The individual has been [placed on leave / suspended] pending the outcome of an independent investigation. We are committed to a workplace of integrity and will share appropriate updates as the process concludes."*

**Statement D2 — On resolution:**

> *"Following an independent investigation into allegations concerning [individual], the investigation has concluded. [Factual outcome]. We have taken [actions]. We are grateful to those who came forward."*

### 3.5 Family E — Founder / CEO departure

**Statement E1 — Planned departure:**

> *"SalisAuto announces today that [Name] will [step down from / transition from] the role of [CEO] effective [date]. [Name] founded SalisAuto in [year] and led the company through [milestones]. The Board has appointed [Successor] as [Acting] CEO. [Name] will continue to serve [as Chair / as an advisor / in a transition capacity] through [date]. The company's strategy and commitments to customers, partners, and employees remain unchanged."*

**Statement E2 — Sudden departure (resignation, dismissal, incapacity):**

> *"SalisAuto announces today a leadership transition. [Name] has [stepped down / will no longer serve] as [CEO] effective [date]. The Board has appointed [Acting CEO] who will lead the company through this transition. [Brief reassurance — customer and operational continuity is unchanged.] We will share further details as appropriate."*

**Statement E3 — Death:**

> *"It is with great sadness that SalisAuto announces the passing of [Name], our [CEO / Founder]. [Name] led the company with [brief warm description]. Out of respect for the family, we ask for privacy in this time. [Acting CEO] is leading the company. We will share details of memorial arrangements when family wishes are known."*

### 3.6 The fill-in protocol

The CMO maintains a "live drafting" Google Doc with placeholders. Under pressure, the team:

1. Opens the template
2. Replaces placeholders with confirmed facts only
3. Reviews with GC
4. Reviews with CEO
5. Publishes

No template is published without all four steps.

---

## 4. Customer Notification Workflows

### 4.1 Channel matrix

| Channel | Use | Owner | Tools |
|---------|-----|-------|-------|
| Status page | Real-time service status | CMO + on-call | StatusPage.io |
| In-app banner | Active users | Product + CMO | Feature flags |
| Customer email | Authoritative | CMO | SendGrid |
| Tenant-admin email | Per-tenant | CMO + CSM | SendGrid + Hubspot |
| Personal call | Top tenants | CSM + CMO | Phone |
| SMS | Critical only (breach, OTP failure) | CMO | Twilio |
| Customer-success dashboard | Live status for CSM team | COO | Internal |

### 4.2 Tiered notification

| Customer tier | Outage > 30 min | Outage > 2 hours | Breach |
|---------------|-----------------|-------------------|--------|
| Enterprise (top 20) | Personal call from CSM + email | CEO email to customer CEO | CEO personal call + email |
| Growth (next 100) | Tenant-admin email | Tenant-admin email + CSM | Tenant-admin email + offer of call |
| SMB | Status page | Status page + email | Email |

### 4.3 Customer email template — outage

```
Subject: Service incident — SalisAuto — [DATE]

Dear [Customer name],

We are writing to inform you of a service incident affecting some
SalisAuto customers between [START] and [END / "ongoing"]. The affected
services are: [LIST]. Customers in your tier may have experienced
[SPECIFIC IMPACT].

Our team has [STATUS — contained, recovered, investigating]. Estimated
[recovery time / further information time]: [TIME].

What this means for you:
- [SPECIFIC IMPACT]
- [RECOMMENDED ACTION, if any]
- [SLA CREDIT POSITION, if known]

You can monitor live status at status.salisauto.com. Direct enquiries
to your account manager [NAME] at [EMAIL].

We are sorry for the disruption.

[NAME], [TITLE]
SalisAuto
```

### 4.4 Customer email template — breach

```
Subject: Important security notification — SalisAuto

Dear [Customer name],

We are writing to inform you of a security incident at SalisAuto that
may have involved your data. We are sorry to be sending this letter.

What happened
On [DATE], we identified [FACTUAL DESCRIPTION]. Our investigation, with
the support of independent forensic experts, has determined that [SCOPE].

What information may have been affected
[FACTUAL LIST — only confirmed items, not speculation]:
- [Item 1]
- [Item 2]

Items not affected:
- [Item 1]
- [Item 2]

What we have done
- Contained the incident on [DATE]
- Engaged [FORENSICS FIRM]
- Notified the National Data Management Office under PDPL Article 20
- [Other actions]

What you should do
- [SPECIFIC ACTION 1, e.g. reset password]
- [SPECIFIC ACTION 2, e.g. monitor accounts]
- [OFFER — e.g. complimentary identity-monitoring service]

How to reach us
We have a dedicated line for questions related to this incident:
[PHONE], [EMAIL], available [HOURS].

We deeply regret this incident and the concern it may cause. We have
taken substantial steps to prevent recurrence and are committed to
maintaining your trust.

[CEO NAME], CEO
SalisAuto
```

### 4.5 Frequency of updates

| Severity | First update | Subsequent updates | Resolution update |
|----------|--------------|---------------------|-------------------|
| Status-page-only | T+15 min | Every 30 min | Yes |
| Email (outage) | T+1h | Every 2 hours | Yes |
| Email (breach) | T+24h | At material developments | Yes + 30-day final |
| Personal call (top tier) | T+30 min | Daily during incident | At resolution + 7-day follow-up |

---

## 5. Regulator Notification Templates

### 5.1 NDMO — PDPL breach notification (72-hour clock)

```
[Letterhead]

[Date]

National Data Management Office
[Address]

Subject: Notification of Personal Data Breach under Article 20, PDPL

Dear Sir / Madam,

Pursuant to Article 20 of the Personal Data Protection Law, SalisAuto
[Company registration: CR-XXXX] hereby notifies the National Data
Management Office of a personal data breach incident.

1. Date of detection: [DATE / TIME]
2. Date of breach (estimated): [DATE]
3. Nature of breach: [Concise factual description]
4. Categories of data affected:
   - [Type 1]
   - [Type 2]
5. Approximate number of data subjects affected: [NUMBER OR ESTIMATE]
6. Likely consequences: [DESCRIPTION]
7. Measures taken to address:
   - [Containment action 1]
   - [Containment action 2]
   - [Notification action]
8. Measures to mitigate possible adverse effects: [DESCRIPTION]
9. Contact for further information:
   - DPO: [NAME, EMAIL, PHONE]
   - CISO: [NAME, EMAIL, PHONE]

We will provide further information as our investigation progresses and
remain available to the NDMO at any time.

Yours faithfully,

[CEO NAME]
Chief Executive Officer, SalisAuto
[Signature]

cc: [GC]
```

### 5.2 CITC — Cyber incident notification (24-hour clock)

The CITC portal requires:

- Organisation identification
- Incident classification (per CITC taxonomy)
- Date / time of detection
- Estimated scope
- Containment status
- Continuity status (services affected, ETA)
- Contact for follow-up

A pre-populated draft is maintained by the CISO and updated by the GC.

### 5.3 SAMA — Financial services incident (where in scope)

SAMA's Cyber Reporting platform requires acknowledgement within 1 hour and a formal report within 24 hours. The template is held by the CFO and CISO. When SalisAuto is in scope (handling financial-services tenant data), the SAMA report references the financial-services contractual arrangement.

### 5.4 ZATCA — Inability to clear invoices

```
To: ZATCA Phase 2 Compliance Team
Subject: Notification of Temporary Clearance Disruption

SalisAuto [TIN: XXXXXX] is currently unable to clear e-invoices via
[reason — service incident / certificate suspension / API outage on our side]
beginning [DATE/TIME].

We expect resolution by [ETA]. Affected customer scope: [estimated].

We are operating within the 24-hour grace window per ZATCA guidance and
will backfill all queued invoices upon recovery. We seek confirmation
that this notification is on file.

Contact: [CFO NAME, EMAIL, PHONE]
```

### 5.5 Notification log

Every regulator notification (sent, acknowledged, follow-up) is logged in the incident folder with timestamps. The log forms part of the evidence pack for subsequent regulatory audit.

---

## 6. Social Media Handling

### 6.1 Standing posture

- **X / Twitter (@SalisAuto)** — primary owned channel for fast public messaging
- **LinkedIn** — primary channel for B2B credibility
- **Instagram** — brand and culture; not used in crisis
- **Facebook** — sparingly used in KSA market; monitored

### 6.2 Crisis monitoring

The CMO's social-listening tool (Brandwatch or equivalent) monitors:

- Mentions of @SalisAuto and "SalisAuto" / "سالس أوتو"
- Mentions of staff names (public-facing executives)
- Common variations and misspellings
- Hashtag trends related to the crisis
- Influencer accounts likely to amplify

Alerts trigger when:

- Mention rate > 3× baseline
- A named influencer (50K+ followers) mentions us
- A journalist account engages
- Negative sentiment crosses threshold

### 6.3 Response protocol

```
Mention detected
        |
        v
Is it factual + benign?  -> Like / acknowledge / no public reply
Is it customer service?  -> Route to support team; reply within 1 hour
Is it factually wrong?   -> CMO drafts correction; GC clears; reply within 4 hours
Is it inflammatory?      -> Do not engage publicly; consider direct outreach to author
Is it from press?        -> Route to press@salisauto.com; no public reply
```

### 6.4 What never happens on social media

- No arguments with critics
- No deletion of inconvenient comments (a separate, auditable moderation policy exists for genuinely abusive content)
- No "we are not affected" claims that are later disproven
- No screenshots of internal Slack
- No tagging individual employees as villains or heroes (privacy)

### 6.5 Saudi-specific X / Twitter context

X / Twitter is the dominant public-discourse channel in KSA. A viral tweet escalates faster than any other channel. The CMO maintains relationships with Saudi tech and business journalists, sends out early heads-up on any incident (per CMO judgment), and respects local cultural norms (no humour in crises; formal Arabic register; awareness of prayer times for posting cadence).

---

## 7. Press & Media Handling

### 7.1 Press list (KSA priority)

| Outlet | Type | Contact | Relationship |
|--------|------|---------|--------------|
| Saudi Gazette | English business daily | [contact] | Warm |
| Arab News | English regional | [contact] | Warm |
| Al Eqtisadiah | Arabic business | [contact] | Warm |
| Aljazeera English | Pan-regional | [contact] | Cool |
| TechCrunch | Tech | [contact] | Warm |
| Wamda | KSA tech blog | [contact] | Warm |
| Bloomberg Middle East | Wire | [contact] | Cool |
| Reuters Middle East | Wire | [contact] | Cool |

### 7.2 Press playbook

| Scenario | Action |
|----------|--------|
| Press enquiry, no crisis | CMO responds within 24h with pre-prepared boilerplate |
| Press enquiry, active crisis (Tier 3/4) | CMO responds within 4h with holding statement |
| Press enquiry, active crisis (Tier 1/2) | CEO authorises; CMO responds within 4h with statement |
| Press enquiry from hostile angle | CMO escalates to GC + CEO; written response only |
| Wire story breaking | Pre-empt with own statement to managed list; status page note |
| Op-ed opportunity | CMO + CEO consider; only outside active crisis |

### 7.3 The on-the-record rule

Anything said to a journalist by SalisAuto staff is on the record. There is no "off the record" between a SalisAuto employee and a journalist without explicit prior written agreement signed by the CMO. Staff are trained quarterly on this rule.

### 7.4 Interview readiness

The CEO and CMO maintain "interview readiness" — a one-page document for each currently-live crisis containing:

- The three messages to communicate
- The three traps to avoid
- The five hardest questions and their honest answers
- The bridge phrases ("what I think is more important is...")

This document is refreshed weekly during a crisis and reviewed before every interview.

### 7.5 What we do not do

- Pay for coverage
- Promise exclusives in exchange for favourable framing
- Brief one outlet to disadvantage another
- Deny on Tuesday what was true on Monday

---

## 8. Internal Communications During Crisis

### 8.1 Cadence

- **T+30 minutes** — first internal "we are aware; investigating" message to all staff
- **T+2 hours** — substantive update; what we know, what we don't, what is being done
- **T+24 hours** — first daily update if multi-day
- **At resolution** — substantive summary + thank-you to staff who responded
- **At post-mortem** — internal post-mortem distributed (more detail than external)

### 8.2 Internal message principles

- More detail than external (staff are insiders)
- Acknowledge uncertainty honestly
- Name customer impact (so customer-facing staff are not surprised)
- Provide guidance for staff facing external questions (template: "if a friend asks, here's what to say")
- Acknowledge the human cost on staff (especially long-running incidents)

### 8.3 Channel

- All-staff Slack channel `#announcements` (primary)
- All-staff email (mirrored for retention)
- Town hall via Zoom for Tier 1 / 2 events within 48 hours
- WhatsApp branch broadcast for branch staff who may not see Slack
- Posted in branch staff rooms for non-knowledge-worker staff

### 8.4 Staff guidance template

```
Hi team,

[CEO/COO name here]. I want to make sure you have the same picture I do.

WHAT HAPPENED
[Factual, concise].

WHAT WE'RE DOING
[Factual, concise].

WHAT IT MEANS FOR YOU
[Specific by role: customer-facing staff; engineering; ops; everyone else].

WHAT TO SAY IF SOMEONE ASKS
"I work at SalisAuto. We're working through a [incident]. I'm focused on
[my work], and the company has a team handling the response. For details
please see [status page / official statement]."

I'll send a further update by [TIME].

Thank you to the team handling this. Take care of yourselves and each other.

[CEO/COO name]
```

---

## 9. Post-Crisis Communication & Trust Repair

### 9.1 The 30-day arc

- **Day 0** — Incident
- **Day 1-7** — Containment, factual communication, daily updates
- **Day 7-14** — Internal post-mortem, customer post-mortem (sanitised)
- **Day 14-30** — Industry / community update; if material, public retrospective blog post
- **Day 30+** — Demonstrate change via product updates referencing the lessons; close the loop with affected customers

### 9.2 Public post-mortem template

A public post-mortem is written within 14 days of any Tier 1 or Tier 2 incident. It contains:

- Summary
- Timeline (timestamps, decisions)
- Root cause (technical and process)
- What we did well
- What we did poorly
- What we are changing
- Acknowledgement of customer impact

The post-mortem is honest. It does not blame individuals. It names the system that allowed the incident.

### 9.3 Trust repair

Trust is repaired by:

- Telling the truth, including unflattering details
- Compensating affected customers (SLA credit or beyond)
- Demonstrating change in product and process
- Being available to affected customers for one-to-one conversations
- Going back to those customers 90 days later with evidence of the change

Trust is *not* repaired by:

- "Move on" energy
- Minimising the incident
- Demanding the customer accept that we have learned

### 9.4 Anniversary

For Tier 1 incidents, the CEO sends a quiet anniversary note 12 months later to affected customers — a brief acknowledgement of the incident's first anniversary, a recap of what has changed, and a thank-you for continued trust. This is a small gesture that customers remember.

---

## 10. Use Cases

**Use case 1 — A customer-data exposure is detected on Friday morning of a holiday weekend.** The CMO opens Holding Statement A1, fills it in with the confirmed facts, the GC reviews in 25 minutes, the CEO approves in 10 minutes, the customer status page publishes by hour 2, NDMO is notified within 36 hours, and the largest affected customers receive personal calls from the CEO before the news breaks publicly. The incident reaches press on Tuesday and is described in coverage as "responsibly handled."

**Use case 2 — A 90-minute API outage during peak Riyadh business hours.** The on-call engineer posts the first status update at T+12 minutes; the CMO sends Holding Statement B1 at T+15 minutes; updates every 30 minutes until resolution; resolution post sent at T+105 minutes; SLA credit calculation published within 5 business days. Zero customer escalations to the executive team.

**Use case 3 — A Saudi tech blog publishes an inaccurate story about a "data breach" that is actually a contained access incident with no exfiltration.** The CMO contacts the journalist within 4 hours with a written, factual correction; GC clears the correction; the post is updated; a brief LinkedIn post by the CEO clarifies. No further coverage.

**Use case 4 — The CTO's resignation becomes a topic on LinkedIn before the company has announced.** The CMO accelerates the prepared transition statement to "today" rather than "next week"; the CEO sends an internal-first message to staff 30 minutes before public posting; the announcement goes out by lunchtime; the CTO co-signs the public statement.

**Use case 5 — A founder is the subject of media speculation about a regulatory matter.** The GC and CMO prepare a defensive but honest holding statement (Family C); the CEO does not respond personally on social; one written statement is issued; further press enquiries are answered with the same statement.

---

## 11. Related Topics

- `00_theme_overview.md`
- `01_business_continuity_plan.md` — communications tree
- `02_disaster_recovery_runbooks.md` — runbook comms checkpoints
- `03_tabletop_exercise_scenarios.md` — comms scenarios tested
- `05_insurance_coverage.md` — breach coach + insurance comms interplay
- `_TOPIC_EXPANSION_FULL/theme_06_brand_marketing_assets/` — brand standards

## 12. Sources

- ISO 22301:2019 — §8.4.3 Communications
- NIST SP 800-61 Rev. 2 — Incident communication
- KSA PDPL Article 20 — Breach notification
- CITC Cyber Reporting Guidelines
- SAMA Cyber Security Framework, Section 3.3.13
- Various professional crisis-communications references (Argenti, Coombs)

## 13. Audiences

- **CMO** — daily owner of this document
- **CEO** — senior spokesperson
- **GC** — review and clearance authority
- **COO** — operational continuity messaging
- **CISO** — security-incident messaging
- **CFO** — financial-impact messaging; insurance coordination
- **Customer Success leads** — customer-tier outreach
- **Branch directors** — branch-level customer-facing messaging
- **All staff** — quarterly trained on press-handling rule
- **Board** — Tier 1 incident sign-off
- **Auditors (ISO 22301)** — communication evidence
