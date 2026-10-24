# Education and Certification Program: Course Design and Exam Integrity

## Executive Summary

A SalisAuto-certified operator, advisor, technician or developer is a force-multiplier. They make fewer mistakes, recruit other certified peers, and become advocates. A certification program done well lifts ecosystem quality, creates a labour market, expands TAM, and contributes margin. Done badly it becomes a brand-debasing rubber stamp. This document specifies the SalisAuto education and certification program: track design (operator, advisor, technician, developer, partner), course design principles, delivery (LMS, instructor-led, blended), assessment design, exam integrity (proctoring, item analysis, security), KSA recognition (TVTC alignment), pricing, and the operational rhythm that keeps the program credible.

## Table of Contents

1. Why Certification Matters
2. Track and Level Design
3. Course Design Principles
4. Delivery: LMS, ILT, Blended
5. Assessment and Exam Integrity
6. KSA Alignment and Recognition
7. Use Cases, Related Topics, Sources, Audiences

---

## 1. Why Certification Matters

Five reasons SalisAuto invests in certification:

1. **Quality floor.** A certified service advisor produces consistent customer experience across the network.
2. **Recruiting signal.** "SalisAuto Certified Technician" on a CV reduces hiring risk.
3. **Customer trust.** Customers prefer workshops staffed by certified people.
4. **Ecosystem growth.** Certified partners and integrators expand capacity beyond hires.
5. **Margin.** A premium pricing tier ("certified workshop") earns ~12% margin uplift.

For the program to work, certifications must be **credible**: hard to get without competence, recognised by employers, audited by the program. Credibility is the asset; protecting it is the operating discipline.

## 2. Track and Level Design

Five tracks; three levels (Foundation, Professional, Expert) per track where applicable.

| Track | Levels | Audience |
|---|---|---|
| Operations Operator | Foundation, Professional | Workshop staff (advisor, parts, reception) |
| Technician | Foundation, Professional, Expert (master) | Workshop technicians |
| Developer | Foundation, Professional, Expert | Integrators, in-house builders |
| Partner | Implementation, Solutions | Implementation partners |
| Sustainability & Compliance | Single level | Officers, leads |

Within Technician, sub-tracks: BMW, Mercedes, Toyota, VAG, EV (linked to OEM credentials, see `theme_13_hardware_infrastructure/17_pcs_oem_specific_diagnostic_tools.md`).

### Prerequisites

- Foundation: none beyond general education.
- Professional: Foundation + 6 months relevant experience or instructor sign-off.
- Expert: Professional + 24 months experience + recommendation.

### Validity

Certifications expire after 2 years. Renewal via:

- CPE points (attending events, contributing to community).
- Mini-renewal exam.

Stale certifications are visibly marked.

## 3. Course Design Principles

### Instructional design

Backwards from outcome:

1. Define the **competency** — what the certified person can do, in observable terms.
2. Define the **assessment** that would validate the competency.
3. Design the **learning experience** that prepares for the assessment.

We do not start with content. Content follows competency.

### Bite-sized

Adult learners learn in short bursts. SalisAuto modules:

- 15-25 minute video segments.
- 5-10 minute reading.
- 10-15 minute practical exercise.
- 5-minute knowledge check.

A full course is 8-15 hours, completable in a week with reasonable effort.

### Practical-first

Every concept is paired with a practical exercise. Where possible, exercises run in a sandbox SLIS-GMS environment (so learners practice on real-feeling data without risk).

### Bilingual

All modules in Arabic and English. Voice-overs in regional Arabic dialect (neutral MSA with KSA-flavour). Captions in both languages.

### Multi-modal

Video + reading + exercise + community thread per module. Learners pick their preferred mode.

```
   Module structure

   +-------------------+
   |  Concept video    |  15 min
   +-------------------+
   |  Reading material |  10 min
   +-------------------+
   |  Practical lab    |  15 min  (sandbox SLIS-GMS)
   +-------------------+
   |  Knowledge check  |  5 min   (5-7 questions)
   +-------------------+
   |  Forum thread     |  optional discussion
   +-------------------+
```

## 4. Delivery: LMS, ILT, Blended

### LMS

A modern LMS (Moodle, Open edX, or custom on Next.js + Strapi). Requirements:

- SSO with SalisAuto identity.
- Progress tracking; resume-where-left.
- Mobile responsive.
- Offline mode for downloaded modules (Riyadh metro commute; field technicians).
- Bilingual UI.
- Integration with the certification database and credential issuance.

### Instructor-led (ILT)

For Expert tracks and corporate cohorts. Two formats:

- **Virtual ILT:** Zoom + workshop labs in shared sandbox. 2-3 days.
- **In-person ILT:** at SalisAuto Riyadh academy (planned 2026). 5 days, hands-on with vehicles.

### Blended

Most paths blend self-paced LMS with one synchronous touch-point per week — a "coach hour" with an instructor.

### Cohorts

Cohort-based courses (12-week) create accountability and peer learning. Cohort tools: Discord/Discourse private category, shared kanban for projects, demo day at end.

## 5. Assessment and Exam Integrity

### Assessment types

- **Knowledge checks** within modules — formative, ungraded.
- **Final exam** — summative, graded. Computer-based.
- **Practical exam** — for Technician Expert and Developer Professional+ levels. In sandbox or workshop bay.
- **Capstone project** — Expert levels.

### Final exam design

- 50-80 questions; 90-120 minutes.
- Mix: 60% knowledge, 30% application, 10% analysis.
- Question bank ≥ 4x exam size; random selection.
- Multiple choice (single, multiple), short answer, scenario.
- Pass mark calibrated to ~70% (Angoff method or modified Beuk).

### Item analysis

Each question is analysed for:

- Difficulty (% getting right; target 0.4-0.8).
- Discrimination (top-third minus bottom-third correct rate; target ≥ 0.3).
- Distractor functioning (each wrong answer used).

Bad items retired. New items rotated in quarterly.

### Proctoring

- **Online proctoring** for remote exams: webcam + screen monitor + AI detection of multiple faces, multiple voices, tab-switch. Human reviewer on flags.
- **In-person proctoring** at SalisAuto centres for high-stakes Expert exams.

### Security

- Question bank stored encrypted; access logged.
- Exams are not posted publicly even after launch.
- Practice exams use different questions than scoring.
- NDA on exam content; violations void certification.
- Suspicious attempts auto-reviewed; appeals process documented.

### Re-take

- Foundation: 7-day wait between attempts; 3 attempts in a calendar year.
- Professional: 14-day wait; 3 attempts.
- Expert: 30-day wait; 2 attempts per year.

## 6. KSA Alignment and Recognition

### TVTC (Technical and Vocational Training Corporation)

SalisAuto Technician tracks are mapped to TVTC competency frameworks where they exist. We pursue formal TVTC accreditation for Technician Foundation, then Professional. Accreditation:

- Recognised in KSA employment markets.
- Eligible for HRDF (Human Resources Development Fund) subsidies.
- Eligible for Saudisation reporting.

### Employer recognition

A "SalisAuto Certified Workshop" badge requires a defined ratio of certified staff (e.g., 80% advisors at Foundation, 50% technicians at Professional). The badge is publicly listed on salisauto.sa/find-a-workshop and supports the workshop's marketing.

### Pricing

- Foundation: SAR 600 (subsidisable through HRDF for KSA nationals).
- Professional: SAR 1,800.
- Expert: SAR 3,500 (plus capstone fees).
- Developer Foundation free for the first 1000 sign-ups (acquisition).
- Corporate licensing: per-seat pricing with volume discount.

### Exam fees

Re-take fees scaled to discourage casual attempts but not punish honest failures: 1st attempt included in course fee, 2nd at 30%, 3rd at 60%.

## 7. Use Cases, Related Topics, Sources, Audiences

### Use cases

**Use case 1 — Certified Workshop in Jeddah.** A 6-bay workshop sends all 4 advisors through Operations Foundation and 5 of 8 technicians through Technician Professional. They achieve "Certified Workshop" status, list on salisauto.sa, and report NPS gains and a ~14% revenue lift over 6 months. HRDF subsidised ~SAR 18,000 of the cost.

**Use case 2 — Integrator builds in 3 weeks.** A development shop in Riyadh sends two engineers through Developer Foundation + Professional. Within 3 weeks, they ship a working integration for a fleet customer. The course paid for itself in their first invoiced engagement.

**Use case 3 — Exam-integrity incident.** Question screenshots appear on a third-party site. Internal investigation traces to a single account. Certification revoked; legal notice sent; the test bank rotated. The incident is referenced in the next quarterly community update as a reminder of NDA and integrity.

### Related topics

- `16_docs_branding_marketing.md` — Docs feed course content.
- `17_community_forum_design.md` — Forum hosts cohorts.
- `19_public_docs_roadmap.md` — Roadmap input from learner feedback.
- `theme_13_hardware_infrastructure/17_pcs_oem_specific_diagnostic_tools.md` — OEM cert track.

### Sources

- Wiggins & McTighe, *Understanding by Design*.
- Mager, *Preparing Instructional Objectives*.
- ATP/SOA testing standards.
- TVTC competency framework documents.
- HRDF subsidy guidelines.
- SalisAuto Education Program v1.0.

### Audiences

- Education product manager
- L&D / instructional designers
- Customer success and partners team
- HR (internal certifications)
- Compliance (TVTC alignment)
