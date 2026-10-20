# AI Talent Pipeline for SalisAuto and SLIS-GMS in KSA

## Executive Summary

The AI strategy is bounded by the people available to execute it. SalisAuto and SLIS-GMS need to build an AI organisation of approximately 60 people in Saudi Arabia over the next 24 months — AI product managers, ML engineers, ML researchers, MLOps engineers, and AI platform engineers — in a market where the available pool is small and the global market is competing for it aggressively. This document specifies the talent pipeline: the role architecture, the sourcing channels that work in KSA, the compensation strategy that wins offers without breaking the broader pay structure, the retention practices that hold senior ML talent past the typical two-year mark, the Saudi-national pipeline that aligns with Saudization targets, and the practical hiring playbook for the next four hiring quarters.

## Table of Contents

1. The Role Architecture
2. The KSA AI Talent Market
3. Sourcing Channels and Conversion Rates
4. Compensation Strategy
5. Interview Process and Calibration
6. Retention and Internal Mobility
7. Saudization and the National Pipeline
8. Practical Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. The Role Architecture

The AI organisation has six job families. Each has a defined career ladder, a defined compensation band, and a defined headcount target by end of 2027.

| Family | 2026 EOY | 2027 EOY | Ladder |
|---|---|---|---|
| AI Product Manager | 4 | 8 | APM → PM → SPM → Group PM → Head |
| ML Engineer | 8 | 16 | Junior → Mid → Senior → Staff → Principal |
| ML Researcher | 2 | 5 | Researcher → Senior → Staff → Principal |
| MLOps / AI Platform | 4 | 10 | Junior → Mid → Senior → Staff → Principal |
| Data Engineer (AI-focused) | 6 | 12 | Junior → Mid → Senior → Staff → Principal |
| Applied Research Eng | 2 | 5 | Junior → Mid → Senior → Staff → Principal |
| **Total** | **26** | **56** | |

The ratios matter. The 2:1 ratio of ML engineers to MLOps engineers is intentional; in the experience of comparable organisations, dropping the ratio below 3:1 leaves ML engineers building infrastructure instead of features. The 4:1 ratio of ML engineers to ML researchers reflects that SalisAuto is a productisation house, not a research lab; research roles are for applied research, not for publication-track work.

### 1.1 The AI PM Family

AI PM is the role most often hired wrongly. Document 11 specifies the operating discipline; the hiring filter is whether the candidate can credibly own an eval set, an error-mode specification, and a lifecycle plan. Candidates who can talk about user research and prioritisation but cannot articulate the difference between accuracy and F1, or who do not have a strong opinion about asymmetric error costs, are not advanced.

### 1.2 The ML Engineer Family

ML Engineer is the role with the most market competition. The role at SalisAuto is full-stack: training, serving, evaluation, monitoring. Specialists in only one slice — e.g. only training, or only serving — are hired into MLOps or Applied Research, not into ML Engineering. The full-stack expectation is the hiring filter most likely to disqualify candidates from research-heavy backgrounds.

### 1.3 The ML Researcher Family

Two slots in 2026, five by end of 2027. The mandate is applied research: an ML Researcher's deliverable is a paper-quality artefact that can be productionised, not a paper. They publish where it strengthens SalisAuto's external reputation and recruiting funnel; they do not publish where they cannot productionise the work. The career ladder runs in parallel to the ML Engineer ladder; pay parity is enforced.

### 1.4 The MLOps and Platform Family

The MLOps team runs the model registry, the evaluation harness, the monitoring stack, the feature store, the GPU scheduler, the synthetic-data pipeline, and the federated-learning orchestrator. It is the most operationally critical and the least externally visible job family; retention for this family is the single highest priority because the institutional knowledge is non-portable.

### 1.5 The Data Engineer (AI-Focused) Family

Distinct from the broader analytics data engineering team. AI-focused data engineers own the training-data pipelines, the labelling infrastructure, the data-versioning system, and the data-quality monitors specific to ML. The role is graded as ML rather than analytics for compensation purposes.

### 1.6 The Applied Research Engineer Family

A hybrid of ML engineer and research, used for the specific projects (Arabic LLM tuning, federated learning innovations, multi-modal damage diagnosis) where the productisation path is uncertain and prototyping is the deliverable.

## 2. The KSA AI Talent Market

### 2.1 The Pool

The Saudi market for AI talent is small but growing fast. Estimated active practitioners across the kingdom are in the low thousands; senior practitioners (5+ years applied ML) in the high hundreds. The active employers — STC, Aramco, Sabic, Tonomus, Saudi National Bank, the National Information Center, NEOM, and a handful of startups — are competing for the same pool.

Net inflow is positive. SDAIA's training programmes, KAUST graduates, and Princess Nora University's AI tracks contribute approximately 250–400 mid-career-ready candidates per year. Expat repatriation from the Gulf and from international AI hubs (London, Toronto, Bay Area) contributes another 100–200 senior candidates per year, accelerated by Saudi Vision 2030's pull factors.

### 2.2 The Competitive Set

| Competitor | Strength | Weakness |
|---|---|---|
| Tonomus / NEOM | Brand, salary, R&D budget | Geographic isolation, project ambiguity |
| Aramco AI Center | Brand, stability, scale | Slow decision-making, conservative culture |
| STC AI | Telco scale, government affiliation | Limited modern stack |
| Saudi National Bank | Fintech excitement, salary | Regulatory ceiling on ambition |
| Tahaluf, Lean Technologies, ZATCA | Modern stack, startup energy | Smaller comp packages |
| International remote | Top global comp | Saudization, time zone, no relocation |

SalisAuto's pitch positions against this set: real production scale on a tangible business problem, a modern stack with no legacy lock-in, KSA-located leadership that does not require relocation to Riyadh-as-headquarters but offers Riyadh and Jeddah hubs.

### 2.3 The Saudization Constraint

Saudization targets and Premium Iqama economics tilt the hiring strategy. The AI organisation's Saudization target is 40% by EOY 2026, 55% by EOY 2027, which is aggressive against the current senior-talent ratio in the market but achievable with deliberate junior-to-senior pipeline building.

## 3. Sourcing Channels and Conversion Rates

The team tracks conversion rates per channel and shifts spend accordingly. Approximate current rates:

| Channel | Applications | Phone screens | Onsites | Offers | Acceptances | Cost/hire |
|---|---|---|---|---|---|---|
| Inbound (careers page) | 100 | 8 | 3 | 1 | 0.7 | $200 |
| LinkedIn outbound | 100 | 12 | 5 | 2 | 1.2 | $1,200 |
| Employee referral | 100 | 30 | 14 | 6 | 4.5 | $5,000 |
| University partnership | 100 | 15 | 5 | 2 | 1.5 | $800 |
| Specialist recruiter | 100 | 25 | 10 | 4 | 2.5 | $18,000 |
| Conference / community | 100 | 6 | 3 | 1 | 0.8 | $3,500 |

Referral conversion rates dominate everything else, and cost per hire is misleading because the lifetime value of a referred senior engineer materially exceeds the value of an inbound hire of the same grade.

### 3.1 The Referral Programme

Every employee receives a referral bounty of 25,000 SAR for a successful AI-organisation hire, paid at the 6-month mark of the new hire's tenure. The bounty is the same for any role grade; the principle is that recommending the right person is the valuable act regardless of seniority. The team tracks per-employee referral count; high-referral employees are recognised at the quarterly all-hands.

### 3.2 The University Partnership Programme

Active partnerships are in place with King Abdulaziz University (Jeddah), King Saud University (Riyadh), and KAUST (Thuwal). The partnership format is a hosted SalisAuto AI Lab semester course, in which students work on real (non-confidential) SalisAuto problems with co-mentorship from a SalisAuto engineer and a faculty member. Approximately 12 students per semester pass through the lab; conversion to full-time at graduation is approximately 30%.

### 3.3 The Conference Presence

SalisAuto presents at the Global AI Summit (Riyadh), the SDAIA-sponsored MENA AI Conference, and at LEAP. The objective at conferences is not direct hiring; it is brand-building such that the next time a candidate looks for a job, SalisAuto is on their consideration list. Conference ROI is measured 12 months post-event by tracking inbound applications that cite the event in their motivation letter.

## 4. Compensation Strategy

Compensation is the lever that closes offers and the lever most likely to be poorly calibrated.

### 4.1 The Bands

The published bands for 2026 (all figures in SAR, total cash including bonus, excluding equity):

| Role | Junior | Mid | Senior | Staff | Principal |
|---|---|---|---|---|---|
| AI PM | 280k | 380k | 520k | 720k | 950k |
| ML Engineer | 300k | 420k | 580k | 820k | 1,100k |
| ML Researcher | — | 480k | 640k | 880k | 1,150k |
| MLOps | 280k | 400k | 550k | 770k | 1,000k |
| Data Engineer (AI) | 240k | 340k | 480k | 680k | 880k |
| Applied Research Eng | — | 460k | 620k | 850k | 1,100k |

The bands are calibrated against a published benchmark — Hays Saudi Arabia, Mercer KSA tech salary survey, and an internal twice-yearly recalibration against tracked offer-decline reasons. The ML bands run roughly 15% above the equivalent classical engineering bands; this premium is conscious and is the necessary cost of competing for AI talent.

### 4.2 Long-Term Incentive

A long-term incentive plan covers Staff and Principal grades. The LTI is cash-based, vests over four years, and is calibrated to deliver approximately 30% on top of base at the Staff grade and 50% at the Principal grade if the AI organisation hits its eval-ledger and revenue targets. The LTI is the primary lever for retaining the top 20% of the AI team.

### 4.3 Sign-On and Counter-Offer Discipline

Sign-on bonuses are used selectively, capped at 15% of first-year cash, and are clawed back pro-rata if the hire leaves before 18 months. The Head of AI personally approves any sign-on bonus above 50,000 SAR. Counter-offers to retain a leaver are made only at the Senior grade and above and only once per individual; a second counter-offer is a signal that the relationship has degraded beyond saving.

## 5. Interview Process and Calibration

The standard interview process for AI roles has five rounds.

```
Round 1: Recruiter screen (30 min)
   - Motivation, logistics, compensation alignment

Round 2: Hiring manager screen (60 min)
   - Role fit, recent project deep-dive, expectations

Round 3: Technical screen (90 min)
   - Role-specific: ML system design, eval design,
     coding, or research presentation

Round 4: On-site (4-5 hours)
   - System design (90 min)
   - Coding / hands-on (90 min)
   - Behavioural (60 min)
   - Bar-raiser (45 min)

Round 5: Executive close (45 min)
   - Head of AI; signal alignment, mutual sell
```

### 5.1 The Bar-Raiser

Every onsite includes a Bar-Raiser interviewer who is not on the hiring team. The Bar-Raiser's mandate is to compare the candidate against the strongest current incumbent at the grade in question; a "yes" from the Bar-Raiser is required for the offer. The Bar-Raiser pool is the 12 highest-rated interviewers across the AI organisation, rotated to prevent calibration drift.

### 5.2 The Eval-Set Interview for AI PMs

The AI PM technical screen is an eval-set design exercise. The candidate is given a hypothetical AI feature spec and asked to design the eval set: what scenarios, what distribution, what failure modes, what update cadence. Candidates who design eval sets that look like classical QA test plans fail; candidates who think in terms of distribution coverage, edge-case curation, and adversarial scenarios pass.

### 5.3 Debrief and Decision Discipline

After the onsite, all interviewers submit written feedback before any verbal discussion. The hiring manager runs the debrief; the rule is that any "strong no" requires explicit override by the Head of AI, and the override is documented. Calibration meta-data is tracked: which interviewers gave which signal, how their signal correlated with eventual on-the-job performance, and which interviewers are systematically harsher or more lenient.

## 6. Retention and Internal Mobility

The AI talent market is hot enough that retention is harder than hiring at the senior end. Three retention disciplines are in place.

### 6.1 The Stay Conversation

Every Senior+ AI hire has a quarterly stay conversation with their manager. The conversation is structured around four questions: what is energising you, what is frustrating you, where do you want to be in 18 months, what would make you consider leaving. The answers are confidential to the manager and the Head of AI; patterns are reviewed at the leadership level monthly.

### 6.2 The Internal Mobility Lane

Internal moves between job families (ML engineer to AI PM, MLOps to ML engineer) are supported with a 12-week internal residency programme and pay calibration at the new role's band. Two such moves have happened in the past year; both were successful. The internal mobility lane is the second-most-cited reason for retention beyond compensation.

### 6.3 The Sabbatical and Public-Profile Programme

Senior and Staff grades are eligible for a four-week paid sabbatical every three years. Principal grade hires are offered conference-speaking time, an open-source contribution budget, and time to publish at MLSys or KDD or applied tracks at NeurIPS. The public profile is one of the strongest pull-factors for the best AI engineers and is offered explicitly as a benefit.

## 7. Saudization and the National Pipeline

The 40% by EOY 2026 / 55% by EOY 2027 Saudization target is met through three pipelines.

### 7.1 The Junior Hire Pipeline

Of the 12 junior hires planned in 2026, 10 will be Saudi nationals sourced through the university partnership programme. Their onboarding includes a 12-week structured curriculum in the SalisAuto stack and an explicit growth plan to mid-grade within 24 months.

### 7.2 The Repat Programme

Saudi nationals working at international tech firms are sourced through a deliberate repat programme. The pitch combines Vision 2030 alignment, a competitive compensation package that includes housing-allowance considerations specific to repatriation, and a senior-grade offer that does not require step-down from the role they held internationally.

### 7.3 The Senior Mentorship Programme

Each Senior+ Saudi national hire is paired with an expat Staff or Principal mentor for the first two years. The mentor's performance review explicitly includes the mentee's progression. This is the primary mechanism by which institutional ML knowledge is transferred to the national workforce.

## 8. Practical Use Cases

### 8.1 Use Case: Closing an ML Engineer Counter-Offered by a Big Tech Firm

A Senior ML Engineer candidate based in Riyadh receives a SalisAuto offer at 720k SAR total cash. They counter with a remote offer from a US tech firm at $180k base plus equity. The hiring manager, with the Head of AI, structures a 750k SAR base, 80k SAR sign-on, and entry into the LTI plan at the Staff-track tier conditional on first-year performance review. The candidate signs. The total package over four years is competitive with the US offer net of tax and cost-of-living, and the candidate prefers a local role.

### 8.2 Use Case: Building the AI PM Bench From Inside

The AI organisation needs four AI PMs by end of 2026; the external market has produced one strong hire in six months. The Head of AI and the Head of HR launch an internal Apply-for-AI-PM programme. Three classical PMs from the broader SalisAuto organisation apply; one ML engineer applies. After the 12-week residency, three of the four internal candidates are calibrated at the PM level and join the AI organisation; the fourth returns to their original role with a clear development plan for a future attempt. The internal pipeline has met three of the four AI PM hiring needs without external recruiting.

### 8.3 Use Case: A KAUST Graduate Joins the Applied Research Engineer Team

A recent KAUST PhD graduate with a thesis on Arabic LLM tuning is identified through the university partnership programme. The team's applied research roadmap has an Arabic-LLM workstream that aligns exactly with their thesis. The offer is at the Mid-Applied-Research-Engineer band with a research-time allowance of 20% of working hours for publication-track work that supports the SalisAuto agenda. The candidate accepts; the publication that emerges in their first year strengthens the SalisAuto recruiting brand and produces a model improvement that ships in the Service Advisor agent.

## 9. Related Topics

- AI Product Management Discipline (Document 11) — the AI PM role definition
- AI Pricing Strategy (Document 04) — the cost dimension that justifies the talent investment
- Embeddings Architecture (Document 01) — the technical work the team does
- AI Red Team Programme (Document 03) — a Principal-grade hiring focus
- Federated Learning for Parts Demand (Document 14) — an applied research workstream

## 10. Sources

- Hays Saudi Arabia Salary Guide 2026
- Mercer KSA Technology Compensation Survey 2025
- SDAIA training programme reports, 2024–2025
- KAUST CEMSE recruitment outcomes report, 2025
- Internal SalisAuto Talent Strategy charter, January 2026

## 11. Audiences

- Head of AI / Group CTO — strategic owner
- Head of HR and Talent Acquisition — operational owner
- Hiring managers in the AI organisation — process operators
- Saudization compliance leadership — pipeline reviewer
- Board People and Compensation Committee — quarterly oversight
