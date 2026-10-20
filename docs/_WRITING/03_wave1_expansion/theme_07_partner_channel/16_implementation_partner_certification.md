# Implementation Partner Certification — Curriculum, Exam, and Recertification for the SalisAuto Partner Network

> **Theme 7 sub-topic.** SalisAuto's growth in Saudi and the wider GCC depends on a network of implementation partners — system integrators, automotive consultancies, IT services firms, and specialist boutiques — who deploy SalisAuto into customer environments without the SalisAuto direct-services team carrying every project. A credible partner network requires a credible certification programme: a curriculum that produces consultants who can configure, integrate, and operate SalisAuto to a known standard; an examination process that prevents low-quality partners from diluting customer outcomes; and a recertification cadence that keeps the partner population current with product evolution. This document codifies the certification programme architecture, the curriculum tracks, the exam structure, the proctoring and integrity controls, the recertification cadence, and the badging-and-tiering economics that link certification to partner-tier benefits.

---

## Executive Summary

The SalisAuto Implementation Partner Certification (IPC) programme is the quality gate that protects customers from poorly executed deployments while enabling the partner channel to scale beyond the constraints of SalisAuto's direct-services team. The programme defines four certification tracks (Functional Consultant, Technical Consultant, Solution Architect, Implementation Lead), each with a published curriculum, a proctored examination, a hands-on practicum, and a 24-month recertification cycle. Certification is the prerequisite for a partner to claim implementation revenue on SalisAuto projects, for an individual consultant to be listed on the SalisAuto-public partner directory, and for a partner firm to ascend the Authorised → Silver → Gold → Platinum tier ladder. The programme is operated by the SalisAuto Partner Enablement team with curriculum maintained by Product, examination delivered through a third-party proctoring vendor, and quality assurance through a sample-based audit of certified-partner deliverables. This document codifies the curriculum, the exam blueprints, the integrity controls, and the economics that bind certification to partner outcomes.

---

## Table of Contents

1. Why a Certification Programme — The Strategic Logic
2. Certification Track Architecture
3. Curriculum Design and Learning Pathway
4. Examination Structure and Integrity Controls
5. Recertification, Continuing Education, and Decertification
6. Tier-Linked Economics and Partner Directory
7. Use Cases — Certification in Practice
8. Related Topics and Adjacent Documents
9. Sources
10. Audiences

---

## 1. Why a Certification Programme — The Strategic Logic

The strategic logic for certification rests on four pillars:

**Customer protection.** SalisAuto's reputation is set by every implementation that touches a customer. An unqualified partner who botches a deployment damages SalisAuto's brand far more than the partner's own. Certification is the public commitment that a named consultant has demonstrated competence to a defined standard. When a customer demands that "only certified Solution Architects lead our project," SalisAuto can enforce that contractually because the certification is observable and verifiable.

**Channel scale enablement.** SalisAuto cannot grow direct services linearly with bookings — services delivery is a constrained resource and direct delivery margins are structurally lower than software margins. A certified partner network displaces services capacity from SalisAuto onto partners, freeing SalisAuto to grow software bookings without proportionally growing the services bench. The certification programme is the gate that determines which partners can absorb that capacity.

**Quality signalling and partner differentiation.** Partners use SalisAuto certification as marketing collateral — a Platinum-tier partner with five Solution Architects displays the certification badges on their website and uses them to win deals against uncertified competitors. The certification becomes the partner's commercial asset, which aligns the partner's economic interest with maintaining certified headcount.

**Product feedback loop.** The certification exam is a direct test of what the product can and cannot do under defined scenarios. When 80% of exam candidates fail a particular question because the product's behaviour is ambiguous or undocumented, that is signal that Product needs to address. The certification population is a structured user research panel disguised as a quality programme.

The four pillars together yield a programme that is simultaneously a quality control, a scale enabler, a partner marketing asset, and a product feedback loop.

## 2. Certification Track Architecture

The IPC programme defines four certification tracks, each oriented to a specific role on a customer implementation team.

```
SALISAUTO IPC — CERTIFICATION TRACK LADDER

  ┌────────────────────────────────────────────────────────────┐
  │  IMPLEMENTATION LEAD  (project leadership; cross-skill)     │
  │     ▲                                                       │
  │     │ Prerequisite: Solution Architect + delivery hours     │
  │  ┌──┴─────────────────────────────────────────────────┐    │
  │  │  SOLUTION ARCHITECT  (whole-system design)          │    │
  │  │     ▲                                                │    │
  │  │     │ Prereq: Functional + Technical certifications  │    │
  │  │  ┌──┴──────────────────────┐  ┌────────────────────┐ │    │
  │  │  │ FUNCTIONAL CONSULTANT   │  │ TECHNICAL CONSULTANT│ │    │
  │  │  │  (configuration, BPR,   │  │  (integration, data,│ │    │
  │  │  │   training, UAT)        │  │   API, identity)    │ │    │
  │  │  └─────────────────────────┘  └────────────────────┘ │    │
  │  └────────────────────────────────────────────────────┘    │
  └────────────────────────────────────────────────────────────┘
```

**Functional Consultant (FC).** Configures SalisAuto modules to customer workflows; documents process changes; conducts training; supports UAT. Entry-level track. No prerequisites beyond the programme's foundational orientation course.

**Technical Consultant (TC).** Designs and implements integrations (ZATCA, banking, OEM APIs, telematics); manages data migration; configures SSO, RBAC, and audit; deploys to customer infrastructure. Entry-level technical track. Requires foundational orientation plus a basic programming/integration assessment.

**Solution Architect (SA).** Designs the end-to-end solution across functional and technical domains; owns architectural decisions; signs off on go-live readiness. Requires both FC and TC certifications plus a portfolio of 3+ delivered projects.

**Implementation Lead (IL).** Leads project delivery; manages partner-side team; owns customer outcomes; serves as the customer-facing senior. Requires SA certification plus documented delivery of 5+ projects at SA or equivalent and the IL leadership module.

Each track has a defined exam blueprint, a recommended preparation pathway, and a hands-on practicum. Certifications are individual (not corporate); a partner firm's tier is computed from the count and recency of certified individuals on staff.

## 3. Curriculum Design and Learning Pathway

The curriculum is delivered through a hybrid of self-paced e-learning, instructor-led virtual sessions, and hands-on labs against a sandboxed SalisAuto tenant.

**Foundational orientation (8 hours, all tracks).** Programme overview; SalisAuto product portfolio; Saudi regulatory context (ZATCA, NCA, SDAIA); partner-channel terms and conditions; customer-facing professional standards. Mandatory prerequisite to all four tracks.

**Functional Consultant curriculum (40 hours).** Module-by-module deep dive across workshop management, parts, customer-facing portal, finance integration, reporting. Configuration patterns. Business process re-engineering frames. UAT design. Training design. Capstone: configure a sandbox tenant to a defined scenario brief.

**Technical Consultant curriculum (60 hours).** Integration architecture; ZATCA Phase 2 flow; banking and payment integrations; OEM API patterns; telematics ingestion; identity and SSO; data migration patterns; deployment on AWS Riyadh and Azure UAE-N; observability and incident playbooks. Capstone: deliver an integration suite against a defined sandbox scenario.

**Solution Architect curriculum (80 hours, post-FC + TC).** Whole-system design patterns; multi-entity tenant architecture; high-availability and disaster recovery; performance tuning; security architecture; data-residency design for Saudi customers; cost modelling; vendor-management for sub-contracted components. Capstone: end-to-end architecture document for a complex scenario, defended in a panel review.

**Implementation Lead curriculum (40 hours, post-SA).** Project leadership; stakeholder management; commercial controls (T&M vs fixed-price economics); risk management; change orders; SLA enforcement; customer escalation handling; partner-side team coaching. Capstone: simulated customer escalation, role-played with SalisAuto partner-enablement team.

The total commitment for an individual to reach Implementation Lead is approximately 220 hours of curriculum plus the practicum and delivery experience requirements — roughly 3-6 calendar months at a sustained part-time effort, or 2-3 calendar months at full-time.

## 4. Examination Structure and Integrity Controls

Each track culminates in an examination delivered through a third-party online proctoring vendor (typical industry vendor list: PSI, Pearson VUE, Examity). The examination has three components for each track:

**Multiple-choice section (90 minutes, 60 questions).** Closed-book, proctored, randomised question pool drawn from a bank of ~400 questions per track. Passing score 70%. Questions are scenario-based ("In a workshop that does X, the customer requires Y; which configuration option achieves the desired result?") rather than rote recall.

**Practical lab (3 hours, sandboxed tenant).** Candidate is given a brief and a sandbox tenant; must complete defined configuration or integration tasks; submission is auto-graded against a rubric with human review for borderline cases. Passing score 75%.

**Oral defence (45 minutes, panel of two certified SAs/ILs).** For SA and IL tracks only. Candidate presents the capstone artefact; panel probes design decisions; result is pass/conditional pass/fail with documented rationale.

```
EXAMINATION INTEGRITY CONTROLS

  ┌────────────────────────────────────────────────────────┐
  │  PRE-EXAM                                              │
  │  • Government ID verification                          │
  │  • Webcam room scan (360°)                             │
  │  • No second screen, no headphones, no books           │
  ├────────────────────────────────────────────────────────┤
  │  DURING EXAM                                           │
  │  • Live proctor watches webcam                         │
  │  • AI-based behaviour anomaly flagging                 │
  │  • Screen-share and clipboard monitoring               │
  │  • Browser locked to exam window                       │
  ├────────────────────────────────────────────────────────┤
  │  POST-EXAM                                             │
  │  • Statistical analysis of answer patterns vs cohort   │
  │  • Audit sampling of practical labs                    │
  │  • Whistle-blower channel for cheating reports         │
  │  • Revocation procedure for confirmed integrity breach │
  └────────────────────────────────────────────────────────┘
```

Integrity matters because the certification only retains value if employers can trust that a certified consultant actually demonstrated the competence the badge claims. A single high-profile cheating scandal would devalue every existing certification, so the controls are deliberately stringent and the consequences (revocation, partner-tier impact, public listing of revocations) are deliberately public.

Examination fees: USD 250 (FC, TC), USD 400 (SA), USD 500 (IL). Retake permitted after 30 days with full fee. The fees deliberately price the exam as a meaningful but not prohibitive investment for the individual or sponsoring partner.

## 5. Recertification, Continuing Education, and Decertification

The product evolves, and so must the certification. The recertification cadence:

| Track | Initial validity | Recertification path |
|---|---|---|
| Functional Consultant | 24 months | 16 hours CE credit + delta exam |
| Technical Consultant | 24 months | 24 hours CE credit + delta exam |
| Solution Architect | 36 months | 32 hours CE credit + scenario defence |
| Implementation Lead | 36 months | 40 hours CE credit + delivery portfolio |

Continuing Education credits accrue through approved activities:

- Attending SalisAuto Partner Summit (8 CE credits per day)
- Completing module-update e-learning modules (1-4 CE credits each)
- Delivering a customer implementation at the certified role (4 CE credits per project)
- Speaking at an approved industry conference on SalisAuto-related topics (4 CE credits per talk)
- Publishing an approved SalisAuto-related case study or technical note (4 CE credits per artefact)

The delta exam is a shorter examination covering only the product changes since the candidate's last certification — focused on what has actually changed, not a re-test of the original syllabus. This makes recertification meaningfully easier than initial certification while still requiring the partner to engage with the evolving product.

**Decertification.** The programme retains the right to revoke a certification for: confirmed examination integrity breach, customer complaint substantiated by audit revealing material competence failure, partner firm exit (when the consultant leaves an authorised partner without joining another), or non-payment of recertification fees. Revocation is published in the partner directory and notified to the certified individual's current employer with a 14-day appeal window.

## 6. Tier-Linked Economics and Partner Directory

Individual certifications roll up into partner-firm tier status:

```
PARTNER-FIRM TIER REQUIREMENTS (illustrative thresholds)

                    Authorised   Silver    Gold      Platinum
                    -----------  --------  --------  ----------
  FC certified        ≥ 2          ≥ 5      ≥ 10     ≥ 20
  TC certified        ≥ 2          ≥ 5      ≥ 10     ≥ 20
  SA certified        ≥ 0          ≥ 1      ≥ 3      ≥ 8
  IL certified        ≥ 0          ≥ 0      ≥ 2      ≥ 5
  Delivered projects  ≥ 0          ≥ 3      ≥ 10     ≥ 25
  CSAT (avg, 24m)     n/a          ≥ 7.5    ≥ 8.0    ≥ 8.5
```

Tier benefits compound at each step:

| Benefit | Authorised | Silver | Gold | Platinum |
|---|---|---|---|---|
| Discount on net licence (resell) | 10% | 15% | 22% | 30% |
| Lead-share priority | Low | Med | High | Highest |
| Sandbox tenants (free) | 1 | 3 | 10 | Unlimited |
| Co-marketing fund (annual) | — | USD 5K | USD 25K | USD 100K |
| Joint solution-architect availability | — | Quarterly | Monthly | On-demand |
| Public partner directory placement | Listed | Featured | Spotlight | Hero |
| Partner Advisory Board eligibility | — | — | Eligible | Standing seat |

The public partner directory is searchable by city, language, vertical specialism, and certification depth — customers seeking a Riyadh-based partner with three SAs and an automotive distribution vertical specialisation can self-serve a shortlist without contacting SalisAuto. The directory is one of the most important commercial assets of the certification programme because it converts certification into pipeline for the partner.

## 7. Use Cases — Certification in Practice

**Use case 1 — A new partner firm joins the network.** A Riyadh-based IT services firm with strong SAP delivery credentials applies to join the SalisAuto partner network. The firm commits two consultants to FC and TC tracks; both complete the curriculum and pass the exams in 14 weeks. The firm is admitted as Authorised. Over the next 9 months, three more consultants certify (two TC, one FC); the firm delivers four small projects with CSAT averaging 7.8. The firm graduates to Silver, unlocking the 15% net-licence discount and USD 5K of co-marketing funds. The partner uses the co-marketing fund to host a SalisAuto-branded breakfast briefing in Riyadh, attracting 14 prospects, of which two convert.

**Use case 2 — Solution Architect candidate fails oral defence and is offered a remediation path.** A senior consultant from an established Gold partner submits her SA capstone architecture document; the panel raises concerns about her high-availability design (single-region deployment, no documented RTO/RPO analysis). The panel issues a conditional pass: the candidate must revise the document and re-defend within 60 days. The candidate addresses the concerns, defends successfully, and is certified. The mentoring effect — the panel's documented concerns guide her future practice — is one of the unstated benefits of the oral defence design.

**Use case 3 — Decertification following customer complaint.** A customer in the Eastern Province escalates to SalisAuto that their lead consultant on a SAR 1.8M implementation "does not know the product." SalisAuto audits the project: configuration choices were materially below standard and the lead's TC certification was 18 months old. SalisAuto re-tests the lead consultant against the current curriculum; he fails the practical lab. The certification is revoked, the partner firm loses one TC slot toward Gold (dropping to Silver), and the customer is offered a remediation engagement by SalisAuto direct services. The case is anonymised and used in the next quarter's partner-enablement webinar.

## 8. Related Topics and Adjacent Documents

- `17_partner_demand_generation.md` — How co-funded marketing programmes interact with partner tier and certified-headcount thresholds.
- `18_partner_advisory_board_governance.md` — Standing seat for Platinum partners on the PAB and the IP-ownership treatment of suggestions surfaced.
- `20_channel_compensation_design.md` — How channel sales SPIFs, quota retirement, and conflict resolution interact with partner-firm tier and certified-consultant supply.
- `04_partner_demand_generation.md` (cross-theme) — Co-funded campaigns and joint-webinar designs.
- `theme_15_documentation_km/03_interactive_sandboxes.md` — Sandbox tenant architecture used for practical labs.

## 9. Sources

- AWS Partner Network and Microsoft Partner Center certification programme designs (publicly documented).
- Salesforce Trailhead certification programme structure and exam blueprints.
- ISACA, (ISC)², and AWS certification integrity controls (publicly documented proctoring standards).
- SHRM certification recertification cadence and CE credit design.
- Pearson VUE and PSI online proctoring procedure documentation.

## 10. Audiences

| Audience | Why they read this |
|---|---|
| Partner-channel leadership | Programme architecture and tier economics |
| Partner-enablement lead | Curriculum and operations |
| Product leadership | Curriculum maintenance owners and product-feedback loop |
| Legal | Decertification due process and partner contract integration |
| Partner-firm executives | Tier-laddered investment case for their own firm |
| Individual consultants | Career-path roadmap inside the SalisAuto ecosystem |
| Customers | Confidence in the certification badge on partner directory |
