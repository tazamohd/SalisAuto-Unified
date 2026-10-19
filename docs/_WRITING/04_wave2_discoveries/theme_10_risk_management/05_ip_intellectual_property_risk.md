# Intellectual Property Risk Deep Dive

**Document type:** Risk category deep dive — Intellectual Property (Trademark, Patent, Trade Secret, OSS, Employee IP)
**Audience:** Board, Audit Committee, Founder/CEO, General Counsel (when appointed), CTO / Engineering leads, Head of People, External IP counsel, Saudi Authority for Intellectual Property (SAIP), Series A/B investor counsel
**Status:** v1.0 — May 2026
**Owner:** Founder → General Counsel + CTO upon appointment, with external IP counsel
**Review cadence:** Quarterly IP-portfolio review, annual external IP audit, ad-hoc upon material event (filing, infringement notice, M&A)

---

## Executive Summary

Intellectual property is, for an AI-first SaaS company, simultaneously the most valuable asset and the most fragile risk surface. SalisAuto's IP includes the SLIS-GMS brand and SalisAuto name, an inventoried set of potentially patentable AI methods (the 96%-accuracy ML Fraud Detection model and the proprietary AI-recommendation reasoning chain are two candidates under review), trade-secret-status data assets (training datasets curated from Saudi automotive market specifics), and the source code base licensed under proprietary terms. The IP risk surface spans four primary categories: (1) trademark infringement — inbound (third-party challenges to SLIS-GMS or SalisAuto marks) and outbound (need to defend marks against squatters); (2) patent risk — particularly acute around AI-method patentability uncertainty in KSA and the U.S., and patent-troll litigation risk; (3) trade-secret leakage — through employee departure, contractor access, vendor exposure, or inadequate confidentiality controls; (4) open-source license compliance — copyleft contamination risk, license-stack inventory gaps, and attribution discipline. This document inventories SalisAuto's IP estate, ranks risks against COSO ERM with FAIR loss quantification (top-3 IP risks ALE SAR 178K/year), defines the trade-secret protection program with NIST 800-171 / ISO 27001 controls, codifies the open-source license policy and SBOM discipline, and details the employee IP-assignment program with Saudi-specific contract clauses. Two IP risks rated Critical: (1) loss of trade-secret status for ML Fraud Detection training data through inadequate confidentiality marking; (2) inadvertent GPL contamination of proprietary code base through OSS dependency.

---

## Table of Contents

1. IP Estate Inventory
2. Trademark Risk and Brand Protection
3. Patent Risk (with AI-Method Focus)
4. Trade Secret Protection Program
5. Open-Source License Risk
6. Employee and Contractor IP Assignment
7. IP Risk Register and Quantification
8. IP KPIs and Governance
9. Use Cases
10. Related Topics
11. Sources & References
12. Audiences

---

## 1. IP Estate Inventory

The IP estate is the catalog of all owned (or claimed) IP rights. As of May 2026 the SalisAuto IP estate has the following composition.

### 1.1 Brand assets

| Asset | Jurisdiction | Status | Filing date | Renewal |
|---|---|---|---|---|
| "SalisAuto" wordmark | KSA (SAIP) | Filed Class 9, 42 | Q4 2024 | 2034 |
| "SLIS-GMS" wordmark | KSA (SAIP) | Filed Class 9, 42 | Q1 2025 | 2035 |
| SalisAuto logo | KSA | Filed Class 9, 42 | Q1 2025 | 2035 |
| Domain salisauto.com | Global | Owned | 2024 | annual |
| Domain salisauto.sa | KSA | Owned | 2024 | annual |
| "SalisAuto" wordmark | UAE | Not filed | Plan Q3 2026 | — |
| "SalisAuto" wordmark | EU (EUIPO) | Not filed | Plan Q4 2026 | — |
| "SalisAuto" wordmark | US (USPTO) | Not filed | Plan 2027 | — |

### 1.2 Patentable inventions (candidate inventory)

| Invention | Disclosure date | Patentability assessment | Status |
|---|---|---|---|
| ML Fraud Detection ensemble with graph features | 2025-Q3 | Likely patentable in US, uncertain KSA, weak in EU under AI-method limitations | External counsel review Q3 2026 |
| AI-recommendation reasoning chain with audit-log compliance | 2025-Q4 | Uncertain across jurisdictions; defensive publication may be preferred | Decision Q3 2026 |
| Cross-account device-fingerprint linking method | 2026-Q1 | Likely patentable | Counsel review Q3 2026 |
| ZATCA-integrated invoice anomaly detection | 2026-Q1 | Uncertain — workflow-pattern boundary | Defensive publication candidate |

### 1.3 Trade secrets (catalogued)

| Trade secret | Confidentiality marking | Access control |
|---|---|---|
| ML model architecture details | "Confidential — Trade Secret" | Engineering only, NDA-bound |
| Training dataset composition + curation method | "Confidential — Trade Secret" | Data team + senior engineering |
| Fraud-pattern detection rules | "Confidential — Trade Secret" | Engineering only |
| Customer pricing methodology | "Confidential" | Finance + commercial leadership |
| Vendor pricing terms | "Confidential" | Finance + procurement |
| Strategic 3-year plan | "Highly Confidential" | Founder + senior leadership |
| Source code | "Confidential — Trade Secret" | Engineering (PAM-controlled) |

### 1.4 Copyrighted assets

| Asset | Treatment |
|---|---|
| Source code | Automatic copyright; ©SalisAuto Tech Co. 2024- |
| Documentation, training content | Copyright + employee work-for-hire |
| Marketing content, logos | Copyright (founders work-for-hire), trademark for marks |
| Internal training videos | Copyright |

### 1.5 Licensed-in IP

| License | Use | Type | Risk |
|---|---|---|---|
| AWS service agreement | Cloud infrastructure | Commercial | Low |
| OpenAI API license | AI inference | Commercial | Vendor dependency |
| ~280 NPM packages | Frontend, backend | Various OSS | Medium (see Section 5) |
| Stripe Connect agreement | Payments | Commercial | Low |
| Twilio agreement | SMS / WhatsApp | Commercial | Low |
| Datadog license | Observability | Commercial | Low |
| Figma license | Design | Commercial | Low |

---

## 2. Trademark Risk and Brand Protection

### 2.1 Inbound trademark risk — likelihood of confusion with existing marks

Before filing "SalisAuto" and "SLIS-GMS," clearance searches were run in KSA, GCC, US, EU. Findings:

- "SalisAuto" — no direct conflict in Classes 9 (software) or 42 (SaaS). Phonetic similarity to "Saluto" (Italian non-automotive) below confusion threshold.
- "SLIS-GMS" — no conflict found.
- One Saudi domain "salisauto.sa" was registered by an unrelated party before filing; acquired through negotiation for SAR 12K.

### 2.2 Outbound trademark risk — squatters and defensive registration

Saudi domain squatting and trademark squatting are documented patterns. Defensive registration strategy:

- KSA + UAE + KSA neighbouring jurisdictions: filed or scheduled
- Top 5 expansion markets: filed before market entry, not after
- Domain portfolio includes .com, .sa, .com.sa, .ae, .io, .ai, .app
- Social-media handle squatting addressed through proactive registration on top 10 platforms

### 2.3 Watch service

External IP counsel (Al Tamimi IP team) operates a quarterly trademark watch monitoring SAIP, GCC patent office, EUIPO, USPTO publication lists for confusingly similar filings. Cost SAR 8K / year — small relative to value of catching squatters early.

### 2.4 Brand-misuse response playbook

| Trigger | Response |
|---|---|
| Cybersquat of similar domain | Cease-and-desist via counsel; UDRP filing if not resolved within 30 days |
| Confusingly similar trademark filing | Opposition within statutory window |
| Counterfeit / impersonation account on social media | Platform takedown request |
| Press impersonation / phishing using brand | Coordinate with cyber team, counsel-led takedown |

---

## 3. Patent Risk (with AI-Method Focus)

### 3.1 AI-method patentability landscape

AI-method patentability is jurisdictionally fragmented and evolving.

| Jurisdiction | AI-method posture (2026) | Implication for SalisAuto |
|---|---|---|
| US (USPTO) | Alice/Mayo test; AI methods with technical character or improvement to computer functioning are patentable; pure business methods are not | Strongest pathway for ML Fraud Detection |
| EU (EPO) | Computer-implemented inventions with technical character patentable; mathematical methods alone excluded | Narrower than US; requires technical-character framing |
| KSA (SAIP) | Software patents permissible if technical solution to technical problem; AI-specific guidance still developing | Possible but unproven path |
| UAE | Similar to KSA evolving framework | Possible |

### 3.2 Patent strategy decision tree

```
Invention identified
        |
        v
Is it material competitive differentiator? --No-> Defensive publication
        |Yes
        v
Is patent claim defensible across target jurisdictions? --No-> Trade secret
        |Yes
        v
Is invention reverse-engineerable from product? --No-> Trade secret
        |Yes
        v
Cost-benefit of filing positive (SAR 80-150K per jurisdiction)? --No-> Defensive publication
        |Yes
        v
File provisional in US (priority date) -> 12 months to convert + foreign file
```

### 3.3 Defensive publication

For inventions that are not strategic enough to patent but valuable enough to protect from being patented by competitors, defensive publication (via IP.com, Research Disclosure, or arXiv) establishes prior art. Low-cost (SAR 2-5K per disclosure), preserves freedom-to-operate.

### 3.4 Patent-troll risk

Non-Practicing Entities (NPEs) are a documented threat in the US software market. KSA NPE activity is limited but rising. Risk mitigations:

- Avoid US operations until commercial scale justifies defense cost
- Monitor for cease-and-desist communications, route to counsel within 24h
- Avoid product features that match known troll patent claims (FTO clearance for major features)
- Patent-defense insurance (RPX-style) considered at Series B

### 3.5 Freedom to Operate (FTO) discipline

Before launching a material new feature, conduct FTO search to identify any patents the feature might infringe. Documented FTO opinion provides good-faith defense and supports investor diligence. Cost SAR 20-40K per FTO opinion.

---

## 4. Trade Secret Protection Program

Trade secret protection is, for SalisAuto, more important than patent protection — most of the ML and data IP is best protected as trade secret rather than patent.

### 4.1 Trade secret legal requirements (KSA + multi-jurisdictional)

Trade secret status across jurisdictions requires:

1. Information has commercial value derived from secrecy
2. Information is not generally known or readily ascertainable
3. The owner has taken reasonable steps to maintain secrecy

The third requirement is the operational obligation that determines whether SalisAuto can enforce trade secret status. Inadequate steps = no enforceability.

### 4.2 Reasonable-steps program (NIST 800-171 + ISO 27001 mapped)

| Control category | Controls |
|---|---|
| Identification | Trade-secret register (Section 1.3); annual review |
| Marking | Confidentiality marking on documents, repos, datasets |
| Access control | Least-privilege RBAC; PAM for sensitive access |
| Confidentiality agreements | NDA at hire, on departure reaffirmation, vendor NDAs |
| Physical safeguards | Locked-office, no sensitive printing |
| Digital safeguards | Encryption at rest/transit; DLP egress; managed laptops |
| Training | Annual training on trade-secret obligations |
| Vendor management | NDA before sharing; minimum necessary disclosure |
| Departing-employee | Garden leave (senior); retrospective UEBA; reaffirmation |
| Litigation readiness | Preservation protocol; forensic chain-of-custody |

### 4.3 Trade-secret incident response

| Incident type | First-72-hour response |
|---|---|
| Suspected exfiltration by employee | Preserve all logs; counsel-led investigation; injunctive relief consideration |
| Suspected vendor disclosure | Cease-and-desist; contract enforcement review; damage assessment |
| Inadvertent public disclosure | Rapid removal; assess loss of secrecy status; ratable steps to limit damage |
| Reverse engineering by competitor | Assess legitimacy (reverse engineering can be lawful); patent / contract / unfair competition review |

### 4.4 Trade-secret-vs-patent decision criteria

| Factor | Favor patent | Favor trade secret |
|---|---|---|
| Reverse-engineerable from product | Yes | No |
| Material change cycle short | No | Yes |
| Disclosure required by regulators | No | Yes |
| Term value > 20 years | No | Yes |
| Difficult to detect infringement | No | Yes |
| Competitive landscape patent-heavy | Yes | No |

For SalisAuto's ML Fraud Detection model: trade secret preferred — model weights not exposed, frequent retraining, detection of competitor copying difficult, term value indefinite.

---

## 5. Open-Source License Risk

### 5.1 OSS license categories and risk profile

| Category | Examples | Risk profile |
|---|---|---|
| Permissive | MIT, BSD-2, BSD-3, Apache-2.0, ISC | Low — attribution only |
| Weak copyleft | LGPL, MPL-2.0, EPL | Medium — dynamic linking ok, modifications to library must be open |
| Strong copyleft | GPL-2.0, GPL-3.0, AGPL-3.0 | High — derivative works must be open |
| Network copyleft | AGPL-3.0 | Highest — SaaS use triggers copyleft |
| Special | SSPL, BSL, Elastic License | Variable — restrictions on SaaS commercial use |
| Public domain / CC0 | Public domain, CC0 | Lowest |

### 5.2 SalisAuto OSS license inventory (current ~280 packages)

| License category | Package count | Disposition |
|---|---:|---|
| MIT | 168 | Approved |
| Apache-2.0 | 51 | Approved |
| BSD-2 / BSD-3 | 32 | Approved |
| ISC | 14 | Approved |
| LGPL | 6 | Approved with conditions (dynamic link only) |
| MPL-2.0 | 3 | Approved with conditions |
| GPL-2.0 / GPL-3.0 | 0 | Prohibited |
| AGPL-3.0 | 0 | Prohibited |
| SSPL / BSL | 1 | Review case-by-case (MongoDB community edition) |
| Other / unknown | 5 | Flagged for review |

### 5.3 SBOM (Software Bill of Materials) discipline

CycloneDX SBOM generated on every build. SBOM ingested into Snyk + custom license-policy engine. Build fails if SBOM contains GPL or AGPL packages or any package on internal denylist.

### 5.4 OSS policy

The OSS policy codifies:

1. **Allowed licenses** — list maintained, default-deny on unknown
2. **Vetting workflow** — new package introduction requires PR with license stated
3. **Attribution discipline** — automated NOTICES file generation
4. **Contribution-back** — when fixes made to OSS used in production, contribution-back encouraged but not mandated; CLA review for any company-attributed contribution
5. **License-change monitoring** — quarterly review for license changes (e.g., Elastic re-license)

### 5.5 Common OSS pitfalls and mitigations

| Pitfall | Mitigation |
|---|---|
| GPL package indirectly pulled in via transitive dependency | SBOM-driven CI check on all transitive |
| Vendoring code without attribution | All vendored code must be source-marked + attributed |
| Confusing dual-licensed packages | Review case-by-case, document chosen license |
| License upgrade (BSD-3 → AGPL by re-licensor) | Quarterly watch on top-100 packages |
| Internal use of AGPL with SaaS exposure | Categorical prohibition |

---

## 6. Employee and Contractor IP Assignment

### 6.1 Employee IP assignment

Employment contracts include IP-assignment provisions assigning all work-related IP to SalisAuto. KSA-specific considerations:

- Saudi Labor Law recognizes employer ownership of work-related inventions where the employment relates to invention activity
- Best practice: explicit assignment language regardless
- "Prior IP" disclosure required at hire — employees list pre-existing IP excluded from assignment
- Moral rights (copyright author attribution) cannot be fully waived under Saudi law; practical accommodation through attribution policy

### 6.2 Contractor IP assignment

Contractors are higher-risk since default law often favors contractor ownership. SalisAuto contractor template includes:

- Express assignment of all deliverables and work product
- License-back for contractor's pre-existing tools and frameworks
- Confidentiality + non-disclosure
- Non-solicitation of customers and employees (post-engagement period)
- Audit rights for OSS used in deliverables
- Right to enforce in KSA courts

### 6.3 Off-hours invention provisions

Employees may pursue personal projects on personal time and equipment provided projects are unrelated to SalisAuto business. Disclosure-and-review process protects both employee and company.

### 6.4 Departing-employee IP reaffirmation

At departure, employee signs reaffirmation acknowledging:

- Return of all SalisAuto IP and confidential materials
- Continuing confidentiality obligations
- Non-solicitation period (jurisdiction-dependent enforceability)
- No retained materials on personal devices
- Identification of any post-departure invention claims (for resolution)

### 6.5 Open-source contributions by employees

Employees contributing to OSS projects on company time require: (a) project-by-project authorization; (b) review for any company-IP exposure; (c) Contributor License Agreement (CLA) review.

---

## 7. IP Risk Register and Quantification

### 7.1 IP risk register

| # | Risk ID | Title | L×I=R | Status |
|---|---|---|---|---|
| 1 | IP-001 | Trade-secret status loss on ML training data | 3×5=15 | Mitigating |
| 2 | IP-002 | GPL/AGPL contamination of proprietary code | 2×5=10 | Mitigated (SBOM) |
| 3 | IP-003 | Trademark squat in expansion market | 3×3=9 | Mitigating (filing plan) |
| 4 | IP-004 | Patent-troll cease-and-desist (US exposure) | 2×4=8 | Monitoring |
| 5 | IP-005 | Departing engineer claims invention ownership | 2×4=8 | Mitigating (contracts) |
| 6 | IP-006 | Vendor contractually claims joint IP | 3×3=9 | Mitigating (template) |
| 7 | IP-007 | Customer claims joint IP in custom work | 2×3=6 | Mitigated (MSA terms) |
| 8 | IP-008 | OSS license change (e.g., Elastic-style) | 3×3=9 | Monitoring |
| 9 | IP-009 | Inadequate attribution → license breach | 2×3=6 | Mitigated (automation) |
| 10 | IP-010 | Brand impersonation phishing | 3×3=9 | Mitigated (monitoring) |

### 7.2 FAIR quantification (top 3)

| Risk ID | LEF (events/yr) | Primary Loss (SAR) | Secondary Loss (SAR) | ALE (SAR/yr) |
|---|---:|---:|---:|---:|
| IP-001 | 0.05 | 800,000 | 1,500,000 | 115,000 |
| IP-002 | 0.02 | 200,000 | 800,000 | 20,000 |
| IP-005 | 0.10 | 100,000 | 300,000 | 40,000 |
| **Top 3 total ALE** | | | | **175,000** |

Top-10 estimated ALE SAR 235K/year. Anchors annual IP-program spend ceiling SAR 280K including external counsel retainer, watch service, SBOM tooling, defensive publication, and patent filings.

### 7.3 IP-risk heat map

```
                  Low Impact     Medium Impact   High Impact
High Likelihood |               | Brand monitor |              |
                |               | (010)         |              |
                |               |               |              |
Medium Likely   | Customer joint| Trademark sq  | TS loss (001)|
                | IP (007)      | (003)         | OSS contam   |
                |               | OSS change(008)| (002)        |
                |               |               | Vendor IP(006)|
                |               |               |              |
Low Likely      | Attribution   | Patent troll  | Eng claim    |
                | (009)         | (004)         | (005)        |
```

---

## 8. IP KPIs and Governance

### 8.1 IP KPIs (10 metrics)

| KPI | Definition | Target | Current (May 2026) |
|---|---|---|---|
| Trademark coverage | # jurisdictions filed (target) | 5 by 2027 | 2 (KSA filed) |
| Patent applications pending | Count | 2-4 by 2027 | 0 |
| Trade-secret register coverage | % of identified secrets marked + access-controlled | 100% | 75% |
| SBOM coverage | % of builds with SBOM | 100% | 100% |
| OSS license violations open | Count | 0 | 0 |
| IP-assignment current | % of staff with current assignment | 100% | 96% |
| Cease-and-desist response time | Hours | < 48h | n/a |
| IP-related litigation | Count active | 0 | 0 |
| Brand-watch findings actioned | % of confusing filings opposed | 100% | n/a (none to date) |
| FTO opinions on material features | % new material features with FTO | 100% | 0% (programme starting) |

### 8.2 IP governance

Quarterly IP Committee meeting: founder + external IP counsel + senior engineering. Agenda: invention disclosures, filing recommendations, watch findings, OSS findings, license-stack updates, departing-employee reviews.

### 8.3 IP audit (annual)

Annual external IP audit by IP counsel firm: portfolio review, register currency, contract compliance, OSS posture, recommendations. Report to Audit Committee.

---

## 9. Use Cases

### 9.1 Use Case 1 — Series A IP diligence
Investor counsel requests: trademark portfolio status, patent strategy, trade-secret register, employee IP-assignment coverage, OSS license summary, FTO opinions on material features, IP risk register. SalisAuto delivers within 5 business days using maintained data room. Diligence finding closed without material qualification.

### 9.2 Use Case 2 — Trademark squat in UAE
External watch reports a UAE trademark filing for "SalisAuto" by unrelated party 3 months before SalisAuto's UAE expansion. Counsel files opposition; cease-and-desist letter; bad-faith arguments referenced. Resolution: party withdraws application; mark filed by SalisAuto.

### 9.3 Use Case 3 — OSS license vetting at PR
Engineer submits PR introducing new NPM dependency. Automated check finds dependency uses MPL-2.0 (weak copyleft). PR labelled "license-review"; senior engineer + counsel review; approval with documented compliance approach (no modifications to MPL code; attribution maintained); PR merged.

### 9.4 Use Case 4 — Departing senior engineer with personal-project disclosure
Senior engineer departs voluntarily. Departure reaffirmation includes disclosure of side project the engineer wants to continue. Counsel reviews to confirm no overlap with SalisAuto business; written acknowledgement that project is unrelated, with non-compete period coverage documented for clarity. Friendly close.

### 9.5 Use Case 5 — Suspected trade-secret exfiltration
DLP alert: senior engineer downloads 14GB of training data to local laptop 3 days before notice. Counsel-led investigation; forensic preservation; engineer interview produces explanation (offline-analysis project authorized 8 months ago); evidence corroborates; documented closure with control improvement (offline-analysis authorization to require explicit time-bounded approval and immediate data deletion at expiry).

---

## 10. Related Topics

- `theme_10_risk_management/00_enterprise_risk_framework.md`
- `theme_10_risk_management/01_cybersecurity_risk.md` — overlap on data protection
- `theme_10_risk_management/03_insider_threat.md` — overlap on trade-secret leakage
- `theme_10_risk_management/08_third_party_vendor_risk.md` — vendor IP exposure
- `theme_07_data_ml_governance/*` — ML model governance overlap
- `theme_06_people_organization/*` — employment contracts

---

## 11. Sources & References

- WIPO — Trade Secret Protection: Approaches by Jurisdiction
- USPTO — Manual of Patent Examining Procedure, Sections on Alice/Mayo
- EPO — Guidelines for Examination, Part G-II-3 (Mathematical methods, AI)
- SAIP — Patent and Trademark Filing Regulations (Saudi Arabia)
- KSA Companies Law and Labor Law — IP-assignment provisions
- KSA Trade Secrets Protection Law (Royal Decree M/50 of 1404H, modernised)
- NIST SP 800-171 Rev 3 — Protecting Controlled Unclassified Information
- ISO/IEC 27001:2022 — Annex A (information security)
- OWASP Dependency Track + CycloneDX SBOM specification
- Open Source Initiative — License approvals and definitions
- FAIR Institute — Risk quantification
- Software Freedom Law Center — GPL compliance guidance
- COSO ERM 2017

---

## 12. Audiences

| Audience | Section emphasis | Action |
|---|---|---|
| Board / Audit Committee | 7, 8 | Approve programme, oversight |
| Founder / CEO | All | Sponsor, sign filings |
| General Counsel (post-hire) | 2, 3, 4, 6 | Operate the programme |
| CTO / Engineering leads | 5 (OSS), 4 (trade secrets) | Operate technical controls |
| Head of People | 6 | Operate employment IP processes |
| External IP counsel | 2, 3 | Filings, watch, opinion work |
| Investors | 1, 7, 8 | Diligence response |
| SAIP | 2, 3 | Filings counterparty |
| Customers | 1 (asset confidence) | Procurement confidence |

---

*End of Intellectual Property Risk Deep Dive.*
