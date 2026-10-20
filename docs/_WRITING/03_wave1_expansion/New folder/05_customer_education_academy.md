# Customer Education Academy — Curriculum, Certification, and the LMS

## Executive Summary

The SalisAuto Academy is the structured education platform that converts a new customer into a competent operator and a competent operator into a power user. The Academy operates against a four-tier curriculum (Beginner → Intermediate → Advanced → Expert), 24 role-specific learning tracks, a certification programme with verifiable credentials, and a course-completion incentive system tied to the Bronze→Platinum loyalty programme. Academy-certified champions renew at 96% versus 89% platform baseline; their garages produce 38% more job cards per active seat; and their support ticket volume is 41% lower. This document specifies the Academy in operating detail: the curriculum architecture, the LMS technical implementation (Thinkific + custom integrations), the certification track and credential verification, the bilingual content production pipeline, the gamification and incentive layer, the instructor and content-author programme, the integration with the rest of the lifecycle (onboarding, CSM, community), and the KPI dashboard the Director of Customer Education owns.

## Table of Contents

1. The Strategic Role of Customer Education
2. The Four-Tier Curriculum Architecture
3. The 24-Role Learning Track Matrix
4. The Certification Track and Verifiable Credentials
5. Bilingual Content Production
6. Course-Completion Incentives and Loyalty Integration
7. LMS Implementation
8. Instructor, Author, and Community Contributor Programme
9. Integration with the Lifecycle
10. KPIs and the Academy Dashboard
11. Practical Use Cases
12. Related Topics, Sources, and Audiences

## 1. The Strategic Role of Customer Education

Education is not a "nice-to-have" support function. It is a retention, expansion, and product-feedback engine.

### 1.1 Three Strategic Mandates

**Mandate 1 — Reduce time to competence.** A new champion who completes the core curriculum reaches "first independent operation" 14 days faster than one who does not. Compressed time-to-competence reduces onboarding cost, increases satisfaction, and brings revenue recognition forward.

**Mandate 2 — Deepen platform adoption.** Customers who complete advanced curricula touch 11+ navigation groups vs 6 for non-completers. Broader adoption raises switching costs, raises platform stickiness, and creates expansion vectors.

**Mandate 3 — Build a credentialed talent pool.** A pool of SalisAuto-certified service advisors and technicians makes hiring easier for our customers and harder for competitors to displace us. The certification has begun to appear in Saudi garage hiring posts ("SalisAuto-certified preferred").

### 1.2 Why Build an Academy Instead of Just Documentation

Documentation answers "how does this work?" Education answers "how do I operate effectively?" The questions are different. A KB article on the invoicing module tells you the buttons; an Academy module on collections workflow tells you the strategy. Both are needed.

### 1.3 The Numbers

| Cohort | Renewal Rate | Avg Job Cards per Seat | Support Tickets per Seat |
|---|---|---|---|
| Champion completed core curriculum | 96% | 41/month | 0.8/month |
| Champion completed advanced curriculum | 98% | 53/month | 0.4/month |
| Champion completed no Academy | 81% | 23/month | 2.1/month |

The differential is large enough that the Academy pays for itself many times over even if we attribute only a fraction of the gap to education.

## 2. The Four-Tier Curriculum Architecture

The Academy is organised in four progressive tiers. Each tier has a defined entry point, learning objectives, and exit assessment.

### 2.1 Tier Overview

| Tier | Audience | Duration (avg) | Format | Outcome |
|---|---|---|---|---|
| Beginner | Brand-new users, all roles | 1.5–4 hours by role | Video + interactive | Operate basic workflows |
| Intermediate | Active users 60+ days | 4–8 hours by role | Video + scenarios + sandbox | Operate independently |
| Advanced | Power users seeking depth | 6–12 hours | Video + case studies + projects | Mentor others; configure for optimisation |
| Expert | Master Owner / senior advisor track | 12–20 hours | Cohort-based, instructor-led | Lead implementations; train others |

### 2.2 Beginner Tier

The Beginner tier is mandatory for every new user during onboarding. It is structured around the user's first day in product: login, navigation, the three things they will do most often. Modules are short (avg 6 minutes) so they can be consumed in between real work.

Beginner-tier completion rates are tracked at the customer level — the Onboarding PM cannot mark Day-30 as Green unless the champion has completed Beginner.

### 2.3 Intermediate Tier

The Intermediate tier moves from operating to mastering. Each module pairs a 4-minute concept video with a 10-minute sandbox exercise in a dedicated training tenant. The learner clicks through a scenario, makes decisions, sees consequences.

Completion of Intermediate is the prerequisite for taking the Certified Practitioner exam.

### 2.4 Advanced Tier

Advanced modules go deep on specific workflows: multi-branch parts routing, complex warranty patterns, integration design, BI dashboard authoring. Modules are longer (15–25 minutes), include case studies from real customers (anonymised), and culminate in a project — for example, "design the inventory replenishment workflow for a 4-branch chain."

Completion of Advanced is the prerequisite for the Certified Expert exam.

### 2.5 Expert Tier

The Expert tier is the apex. It is cohort-based, instructor-led, runs over 8 weeks, and culminates in a capstone project graded by a panel including two existing Expert-certified customers and a SalisAuto engineer. Cohorts run twice per year; ~30 learners per cohort.

Expert certification carries weight: holders are listed on the SalisAuto public registry, may use the "SalisAuto Certified Expert" mark in their professional profiles, and are first considered for the Community Master Owner programme.

## 3. The 24-Role Learning Track Matrix

The Academy intersects the four tiers with the 24 SalisAuto roles to produce a matrix of role-specific learning tracks.

### 3.1 The Role-Track Map

Not every role has all four tiers. Some roles (e.g., `walk_in_kiosk_user`) only have Beginner. Others (e.g., `branch_manager`, `owner_admin`) have the full ladder.

| Role | Beginner | Intermediate | Advanced | Expert |
|---|---|---|---|---|
| owner_admin | yes | yes | yes | yes |
| branch_manager | yes | yes | yes | yes |
| service_advisor | yes | yes | yes | yes |
| technician | yes | yes | yes | no |
| accountant_view | yes | yes | yes | no |
| inventory_clerk | yes | yes | no | no |
| parts_buyer | yes | yes | yes | no |
| cashier | yes | yes | no | no |
| qa_inspector | yes | yes | yes | no |
| warranty_admin | yes | yes | yes | no |
| customer_relations | yes | yes | yes | no |
| regional_manager | yes | yes | yes | yes |
| fleet_coordinator | yes | yes | yes | no |
| hr_admin | yes | yes | yes | no |
| payroll_admin | yes | yes | yes | no |
| finance_controller | yes | yes | yes | yes |
| bi_analyst | yes | yes | yes | yes |
| compliance_officer | yes | yes | yes | no |
| integration_admin | yes | yes | yes | yes |
| system_admin | yes | yes | yes | yes |
| marketing_coordinator | yes | yes | no | no |
| walk_in_kiosk_user | yes | no | no | no |
| api_service_account | (doc) | (doc) | (doc) | (doc) |
| read_only_auditor | yes | no | no | no |

### 3.2 Module Reuse Across Tracks

Roles share many tasks. A single foundational module — say, "navigating the side nav" — appears in every role's Beginner tier. The LMS deduplicates: completion of the module in any role marks it complete everywhere.

### 3.3 The Bilateral Update Process

When the product ships a new feature, the affected role tracks are updated within 30 days. The Director of Customer Education sits in product release planning sessions and flags education work alongside engineering work.

## 4. The Certification Track and Verifiable Credentials

Certification turns informal learning into a durable credential the learner can carry beyond their current employer.

### 4.1 The Three Certifications

| Certification | Prerequisites | Exam Format | Validity |
|---|---|---|---|
| Certified User | Beginner tier complete | 30-question MCQ, 30 minutes | 2 years |
| Certified Practitioner | Intermediate tier complete | 40-question MCQ + scenario response, 90 minutes | 2 years |
| Certified Expert | Advanced tier + cohort programme | Capstone project + panel defence | 3 years |

### 4.2 The Exam Integrity Approach

Exams are remote-proctored for Certified Practitioner and above. The proctoring vendor (Examity) checks ID, monitors webcam, and flags suspicious behaviour. Capstone projects are reviewed for plagiarism via a custom dedup check against past submissions.

### 4.3 Credential Verification

Every certificate carries a unique ID and a SalisAuto-hosted URL that displays the credential's authenticity, the holder's name, the tier, the issue and expiry dates, and a QR code for re-verification. Employers can verify a candidate's certification in 5 seconds.

### 4.4 Recertification

Certifications expire. Recertification requires either passing a current exam or accumulating Continuing Education Credits (CECs) through advanced modules and community contributions. The CEC system mirrors industry norms for professional certifications.

### 4.5 The Public Registry

Certified Experts (and optionally Practitioners) appear on a public registry at academy.salisauto.com/registry. Holders opt in. The registry includes name, certification level, year, region, and language. It serves as both recognition and a marketplace — Saudi garages hiring service advisors browse the registry.

## 5. Bilingual Content Production

Every Academy module ships in both Arabic and English. This is non-negotiable and shapes the production pipeline.

### 5.1 The Production Pipeline

```
Script (English)        Script (Arabic)
    |                         |
    v                         v
Native English VO        Native Arabic VO
    |                         |
    v                         v
English screen capture   Arabic UI screen capture
    |                         |
    v                         v
Editing (Descript)       Editing (Descript)
    |                         |
    v                         v
Bilingual subtitles applied to both
    |                         |
    v                         v
QA review (instructional + linguistic)
    |                         |
    v                         v
Published to LMS with language toggle
```

### 5.2 Why Not Translate

We considered producing in English first and translating to Arabic. We rejected this approach because:

- The Arabic UI is not a translation — buttons, fields, and layouts differ
- The Arabic-speaking instructor's cadence and idiom matter for engagement
- Subtitles over an English video communicate a second-class status

Both versions are produced from scratch by native speakers using the native UI.

### 5.3 The Language Toggle

Every learner can switch languages mid-module. Progress carries over. A learner who watches the first half of a module in Arabic and the second half in English (some technical learners do this for precision on technical terms) loses no progress.

### 5.4 Content Refresh

Every Academy module has a "last verified" date. Modules older than 18 months without verification are flagged for review. Modules touching features that have changed are flagged immediately.

## 6. Course-Completion Incentives and Loyalty Integration

Incentives convert intention into completion. The Academy uses a layered incentive system tied to the loyalty programme.

### 6.1 Per-Completion Rewards

| Achievement | Reward |
|---|---|
| First module completed | Welcome badge + welcome email from the Director |
| Beginner tier completed | Certificate + 100 loyalty points |
| Intermediate tier completed | Certificate + 500 loyalty points |
| Advanced tier completed | Certificate + 1,500 loyalty points |
| Expert tier completed | Public registry listing + 5,000 loyalty points |
| Certified Practitioner exam passed | Verifiable credential + LinkedIn announcement asset |
| Certified Expert exam passed | Recognition at SalisAuto Connect |

### 6.2 Loyalty Programme Integration

The Bronze→Platinum loyalty tier is determined by a composite of commercial behaviour (spend, tenure) and engagement behaviour (Academy progress, community participation, NPS). Academy progress is a meaningful component:

- Bronze: any active customer
- Silver: Beginner-tier complete for champion + 12 months tenure
- Gold: Intermediate complete + active community participation + 24 months
- Platinum: At least one Certified Expert on the team + sustained metrics

A customer whose champion completes the Expert track meaningfully accelerates their tier progression.

### 6.3 The Cohort Effect

Customers whose champion is in an Expert cohort report higher satisfaction not just from the learning but from the peer network the cohort produces. Cohort members stay in touch on a private Discourse channel for years afterwards, becoming an informal advisory group for each other's businesses.

### 6.4 Gamification — Used Sparingly

The Academy uses gamification primitives — points, streaks, leaderboards — but carefully. Streaks are surfaced but not punished if broken. Leaderboards are opt-in. Points are real (they affect loyalty tier) rather than vanity. The Director of Education explicitly rejects "gamified for the sake of gamification" patterns.

## 7. LMS Implementation

The Academy runs on Thinkific with significant custom integration.

### 7.1 Why Thinkific

Evaluated against Teachable, Docebo, LearnUpon, Litmos, and Canvas LMS in 2023. Thinkific won on bilingual support (especially Arabic UX), API quality, video hosting cost, community features, and certification module. Total stack cost at our scale: ~SAR 280,000/year.

### 7.2 Integration Surface

| Integration | Purpose |
|---|---|
| HubSpot ↔ Thinkific | Customer record sync; learner = user in HubSpot |
| Gainsight ↔ Thinkific | Completion signals into health score; CTAs from non-completion |
| SalisAuto product ↔ Thinkific | Embedded module links from in-product help |
| Discourse ↔ Thinkific | Certification badges displayed in community |
| Loyalty engine ↔ Thinkific | Auto-award loyalty points |
| Snowflake ↔ Thinkific | Analytics warehouse for cohort analysis |

### 7.3 The Embedded Help Flow

A user clicking "Learn more" in any contextual help bubble in the SalisAuto product is taken directly to the relevant Academy module — not a generic landing page. This in-product nudge has driven a 71% jump in Academy initiations since launch.

### 7.4 Mobile

Mobile-first design. 64% of Academy time is consumed on mobile. Video player supports offline download (helpful in low-connectivity Saudi regions). Quizzes are tap-friendly.

### 7.5 Accessibility

WCAG 2.1 AA target. Subtitles on every video. Transcripts downloadable. Audio-only mode for limited-bandwidth scenarios. Screen-reader-tested in both languages.

## 8. Instructor, Author, and Community Contributor Programme

Modules are produced by a mix of internal staff, external instructional designers, and customer contributors.

### 8.1 The Production Team

- Director of Customer Education (1 FTE)
- Instructional designers (2 FTE)
- Video producer + editor (1 FTE)
- Arabic and English voice actors (contracted)
- Subject-matter experts (drawn from product, support, CSM)

### 8.2 Customer-Authored Modules

A select group of Certified Experts is invited to co-author modules. The Expert provides the operational expertise; the instructional designer provides the pedagogy and production. Co-authored modules are credited to both. ~14 modules in 2025 were customer co-authored.

### 8.3 The Instructor Programme

For cohort-based Expert tier programmes, instructors are typically a SalisAuto SME plus a customer co-instructor (a previous Expert cohort graduate). The dual-instructor model brings both authoritative depth and operator-perspective relatability.

### 8.4 Author Compensation

Customer co-authors receive cash compensation, loyalty points, community status, and credit on the module. Internal SMEs receive recognition through the internal "Customer Hero" programme; CSMs and engineers who contribute time to Academy production earn internal recognition that affects performance reviews.

## 9. Integration with the Lifecycle

The Academy is woven into the customer lifecycle rather than sitting beside it.

### 9.1 Onboarding Integration

Beginner-tier completion for the champion is a Day-30 milestone. The Onboarding PM monitors progress and personally re-engages stalled champions with Loom messages. Day-90 graduation requires Intermediate-tier complete for the champion.

### 9.2 CSM Integration

CSMs see Academy progress in their Gainsight dashboards. CSM playbooks reference Academy modules: a customer flagged for low module breadth is auto-enrolled in the relevant Intermediate modules with a CSM note.

### 9.3 Community Integration

Academy modules link to Discourse threads where learners can ask follow-up questions. Senior CSMs and Master Owners watch the Academy threads and respond.

### 9.4 Marketing Integration

Marketing uses Academy completion as a lifecycle stage signal. Customers whose champions have completed Expert tier receive different (more sophisticated) marketing communications than newer customers.

### 9.5 Product Integration

Academy module engagement is a feature-adoption signal Product reads. A module on a new feature with low completion rates signals either a UX issue with the feature or a content issue with the module — both are diagnostics worth acting on.

## 10. KPIs and the Academy Dashboard

The Director of Customer Education reports a monthly dashboard.

### 10.1 Core KPIs

| KPI | Target 2026 | 2025 Actual |
|---|---|---|
| Active learners (monthly) | 2,400 | 1,820 |
| Beginner-tier completion (within 30 days of provisioning) | >85% | 79% |
| Intermediate-tier completion (within 90 days) | >55% | 47% |
| Certified Practitioners (year cumulative) | 600 | 421 |
| Certified Experts (year cumulative) | 80 | 58 |
| Academy NPS | >+55 | +52 |
| Module satisfaction (5-star avg) | >4.4 | 4.3 |
| Cost per certified Practitioner | <SAR 220 | SAR 260 |

### 10.2 Cohort Analysis

Quarterly cohort analysis compares the renewal, expansion, and CSAT metrics of customers by Academy progress level. The analysis is presented to the founder and used to justify Academy budget.

### 10.3 Content Vintage

```
| Last Verified | Module Count | Status               |
|---------------|--------------|----------------------|
| < 6 months    |          247 | Current              |
| 6-12 months   |          102 | Current              |
| 12-18 months  |           54 | Review queue         |
| > 18 months   |           12 | Refresh in flight    |
```

## 11. Practical Use Cases

### 11.1 Use Case — From Beginner to Expert in 14 Months

A service advisor at a Riyadh mid-tier customer, having joined as a new hire, completed Beginner tier in week 2, Intermediate in month 4, Advanced in month 9, and was admitted to the Spring 2025 Expert cohort. She passed her capstone (designing the customer's preventive maintenance programme) with distinction. Her certificate became a centrepiece of her professional profile; she has since been promoted to Service Manager. Her customer renewed at 100% with expansion. The CSM reports that her presence has materially raised the operational discipline of the whole branch.

### 11.2 Use Case — A Module That Drove Feature Adoption

The Inventory module had below-target adoption in mid-2025. The Academy team produced a 12-minute Advanced module — a case study from a multi-branch customer about how they reduced inventory holding by 23% using SalisAuto's reorder-point automation. Module ran 6 weeks, attracted 480 completions. Inventory feature adoption across the base rose 31% in the following quarter. The module is now considered the standard reference for the workflow.

### 11.3 Use Case — A Public Registry Hire

A mid-tier customer in Dammam needed to hire a service advisor. The hiring manager filtered the Academy public registry to "Certified Practitioner, Eastern Province, Arabic." Three candidates appeared. The hire came from this pool and was operational on the customer's SalisAuto instance from day one with no onboarding investment from SalisAuto. The customer cited the registry as the deciding factor in their hire — and as one reason they renewed.

## 12. Related Topics, Sources, and Audiences

### 12.1 Related Topics

- `_TOPIC_EXPANSION_FULL/theme_05_customer_lifecycle/02_customer_onboarding_playbook.md` — Academy is part of onboarding
- `03_customer_success_automation.md` — Academy enrolment is an automation output
- `01_customer_community_building.md` — community is Academy's runway
- `02_user_generated_content_programs.md` — customer-authored modules
- `_TOPIC_FULL/13_the_24_roles.md` — role definitions backing the curriculum

### 12.2 Sources

- SalisAuto Academy LMS implementation guide v2 (internal)
- Cohort analysis 2025 (internal)
- Thinkific platform documentation
- Customer education ROI study, Q4 2025 (internal)
- Director of Customer Education quarterly review (internal)

### 12.3 Audiences

- Director of Customer Education
- VP Customer Success
- Onboarding PMs and CSMs
- Marketing (lifecycle and registry consumers)
- Product (engagement signals)
- Founder (cohort analysis, strategic review)

---

*Document length: ~2,500 words. Part of `_TOPIC_WAVE2_DISCOVERIES/theme_05_customer_lifecycle/`.*
