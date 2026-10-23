# Webinar Programme Design at SalisAuto and SLIS-GMS

## Executive Summary

A webinar programme run badly produces nothing but a thin layer of registration data and a backlog of unwatched recordings. Run well, it is the highest-leverage mid-funnel content engine an industrial-B2B-leaning organisation has — generating named, qualified leads, nurturing existing customers with substantive content, and seeding analyst and partner relationships. SalisAuto and SLIS-GMS adopt a webinar programme designed around audience segments, cadence discipline, topic selection that respects audience time, technical production standards, repurposing of the recording into a content tail, and clear measurement against pipeline outcomes rather than vanity metrics. This document specifies the operating model, the cadence, the topic-development process, the production standards, and the post-event mechanics.

## Table of Contents

1. The Case for a Disciplined Webinar Programme
2. The Audience Architecture
3. Cadence and Editorial Calendar
4. Topic Selection and Curation
5. Production Standards
6. Promotion, Registration and Attendance
7. Repurposing, Lead-Gen and Measurement
8. Practical Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. The Case for a Disciplined Webinar Programme

The case rests on a few observations. The B2B and partner audiences we want to reach (insurer execs, fleet operators, OEM partners, dealer principals, government counterparts) are time-constrained and content-skeptical; they do not register for poorly-targeted webinars and they do not return after a bad one. Recovery from a single bad webinar is slow. The programme has to be designed with the standards and discipline of a small editorial outlet.

The discipline pays. A single 45-minute webinar with 240 attendees, of whom 60 are net-new contacts and 20 progress into qualified opportunities, is comparable to an entire month of a more conventional channel. The programme produces an inventory of long-tail content (post-event recordings, blog write-ups, clip reels for social) that continues working months after the live event.

## 2. The Audience Architecture

The programme runs three concurrent tracks, each with its own audience, cadence, and tone.

| Track | Audience | Cadence | Tone |
|---|---|---|---|
| Industry Insight | Insurer execs, OEM partners, regulators, analysts | Quarterly | Senior, agenda-setting |
| Operator Practical | Fleet ops managers, service ops managers | Monthly | Practical, how-to |
| Customer Enablement | Existing customers (mass, SME, enterprise) | Monthly | Product-rich, supportive |

We do not mix audiences in a single webinar. An insurer exec and an SME fleet ops manager have different time, different language, different willingness-to-tolerate-product-talk. A single mixed webinar serves neither.

### 2.1 Cross-Track Bridges

A breakthrough Industry Insight talk may be repurposed (with consent of speakers) into the Operator Practical track in a different format. A Customer Enablement deep dive that surfaces a broadly-interesting pattern can become a public Industry Insight talk later. The bridges are deliberate; they are not the default.

## 3. Cadence and Editorial Calendar

### 3.1 The Annual Calendar

The webinar editorial calendar is set annually with quarterly adjustments. The annual planning happens in November for the following calendar year. Inputs:

- Customer success themes from the prior year (what questions kept coming up)
- Sales feedback on stalled deals (what content would have unstalled them)
- Industry calendar (we avoid clashing with major industry events; we lean into the post-event news cycle)
- Product roadmap (planned launches anchor specific webinars)
- Champions and partner network (who is speaking elsewhere, who could speak with us)

The calendar is published internally; field teams use it to align customer outreach.

### 3.2 The Quarterly Rhythm

| Month of quarter | Activity |
|---|---|
| Month 1 | One Industry Insight webinar; one Operator Practical; one Customer Enablement |
| Month 2 | One Operator Practical; one Customer Enablement |
| Month 3 | One Operator Practical; one Customer Enablement; planning for next quarter |

Roughly 3 webinars per month total. Lower than many programmes; deliberately so. We err toward fewer-but-better.

### 3.3 Holiday and Cultural Awareness

The calendar is built with KSA-specific awareness — Ramadan, the Two Eids, Saudi National Day, school calendars. Live webinar dates avoid known low-attendance windows; recorded content release timing is similarly tuned.

## 4. Topic Selection and Curation

A bad topic kills attendance and recording views regardless of production quality. Topic selection is the single highest-leverage decision in the programme.

### 4.1 The Topic Test

A candidate topic answers yes to:

- Would the target audience pay to attend this content if it were a paid conference talk?
- Is there a clearly-named speaker (internal or external) whose name on the title page draws the audience?
- Is the topic specific enough that the audience can predict what they will learn?
- Does the topic intersect a current, real industry tension or question?
- Is the topic something we (or our co-presenter) have credibility to address?

A topic that fails any of these is reworked or shelved.

### 4.2 Speaker Curation

Most of the most-watched webinars in our programme have included an external co-presenter — a customer Champion (file 17), a partner exec, an analyst, an industry thinker. The brand value of co-presentation is large; the operational cost (scheduling, prep) is non-trivial. The programme target: at least 50% of public-track webinars have a named external co-presenter.

### 4.3 Pre-Production Conversation

Every webinar begins with a 45-minute pre-production conversation between the producer and the speaker(s). The conversation establishes the audience's prior knowledge, the central tension the talk addresses, and the takeaways the speaker wants the audience to leave with. The conversation often re-scopes the talk.

## 5. Production Standards

The production standards are a published checklist. Every webinar passes the checklist before it is greenlit.

### 5.1 Visual Standards

- Slide template from the master brand standards (file 03)
- No text-dense slides; the slides support the speaker, not substitute for them
- Bilingual slide where the audience is Arabic-primary; subtitles available where the spoken language differs from the audience's preference
- Camera framing standards for speakers (head-and-shoulders, eye-line clear, neutral background or branded backdrop)

### 5.2 Audio Standards

- Audio is the single most fixable failure mode. We require dedicated microphones (not laptop microphones) from every presenter.
- A pre-event audio check ten minutes before go-live is mandatory.
- A backup audio path exists for every webinar (if the primary fails, we switch).

### 5.3 Platform

We use a webinar platform with strong reliability, structured Q&A, and clean recording export. The current choice (reviewed annually) is documented in an ADR. We do not deviate webinar-by-webinar.

### 5.4 Accessibility

Live captioning is provided for all public webinars (Arabic and English). The post-event recording carries finished captions. SSL interpretation (file 17 in theme 04) is offered for marquee events.

## 6. Promotion, Registration and Attendance

### 6.1 Promotion Mix

A typical public webinar's promotion stack:

- Email to relevant CDP audiences (consent-gated, file 19 in theme 05)
- LinkedIn organic from the speakers and corporate channels
- Paid LinkedIn for new-audience expansion (Industry Insight track only)
- Champion and partner re-share (asked, not assumed)
- Embedded landing-page promotion in adjacent content

### 6.2 Registration Form

The registration form is short. Three fields, four maximum. A long form depresses registration and signals that we care about lead capture more than audience experience. We enrich post-registration from the CDP.

### 6.3 Reminder Sequence

A reminder sequence (one week, one day, one hour) is run by marketing automation. The one-hour reminder has the join link prominently and a single-sentence reminder of the value the attendee is about to receive.

### 6.4 Attendance Targets

The programme tracks registration, attendance, attendance rate, and average watch time. Realistic targets at maturity:

| Track | Registrations | Attendance rate | Avg watch time |
|---|---|---|---|
| Industry Insight | 200–500 | 35–45% | 28+ minutes |
| Operator Practical | 100–250 | 45–55% | 32+ minutes |
| Customer Enablement | 50–150 | 55–65% | 35+ minutes |

## 7. Repurposing, Lead-Gen and Measurement

### 7.1 Repurposing

Each webinar produces, in addition to the live event:

- Full recording (gated where appropriate)
- Edited highlight reel (3–5 minutes)
- Social clips (six 30–60-second clips per webinar)
- Blog write-up
- Pull-quote graphics
- Transcript (searchable, SEO-relevant)
- Q&A summary

The repurposing happens within seven days. Stale repurposing is no repurposing.

### 7.2 Lead Routing

Registrants and attendees flow into the CDP and the CRM. Lead routing follows the segmentation rules (theme 05 file 16). A registered insurer exec routes to the strategic insurer AM; a registered SME fleet ops to the SME pool.

### 7.3 Measurement

The programme reports monthly on:

- Registration / attendance metrics
- Marketing-qualified leads attributed
- Sales-accepted leads
- Opportunities sourced
- Closed-won deals influenced (last-touch and multi-touch view)
- Cost per qualified lead
- NPS from attendees ("would you attend another?")

The pipeline-side numbers, not the registration counts, drive programme funding.

## 8. Practical Use Cases

**Use Case 1: A Strategic Insurer Webinar Anchors a Quarter**

An Industry Insight webinar in Q2 features a customer insurer CTO and our head of platform discussing a year-long claims integration. Attendance is 387; six of the registrants are unprompted prospect-side execs we had not contacted. Two opportunities open within 30 days; one closes within 90 days at strategic pricing.

**Use Case 2: An Operator Practical Builds an SME Pipeline**

The monthly Operator Practical run by the SME success lead covers "what we learned in 200 SME fleet onboardings." Attendance is 142, of whom 41 are new contacts. Eighteen progress into qualified SME conversations across the next two months; six convert.

**Use Case 3: A Customer Enablement Webinar Reduces Tickets**

A Customer Enablement webinar on the new claims-status feature is attended by 96 existing customers. Support ticket volume for the feature drops 31% in the following month; the recording becomes the most-viewed support article for the quarter.

## 9. Related Topics

- File 03: Website brand standards (visual production master)
- File 04: Customer reference programme (speakers)
- File 05: Analyst relations (parallel audience)
- File 08: Public speaking thought leadership (speaker pipeline)
- File 13: Sub-brand identity architecture (programme as sub-brand)
- File 17: Champions network (speaker pipeline)
- Theme 05 file 19: CDP (audience targeting)

## 10. Sources

- ON24, Goldcast, Bevy webinar-programme benchmarks
- HBR, "Designing Content That Earns Attention"
- Internal webinar programme reviews FY24, FY25
- Attendee interviews FY25 (28 conducted)

## 11. Audiences

- **Primary**: Marketing, Brand, CS, Sales
- **Secondary**: Product (as speakers and topic sources), Communications
- **Tertiary**: Executive (annual review), Champions and partners (as speakers)
