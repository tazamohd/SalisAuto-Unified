# Fraud Risk Deep Dive

**Document type:** Risk category deep dive — Fraud (Customer, Employee, Vendor)
**Audience:** Board, Audit Committee, Founder/CEO, CFO, Head of Operations, Internal Audit (when established), External auditors, SAMA Anti-Fraud Unit, ZATCA
**Status:** v1.0 — May 2026
**Owner:** Founder (acting CFO) → CFO upon Series A close, with dotted line to acting CISO
**Review cadence:** Monthly fraud-loss review, quarterly Audit Committee, annual external fraud-risk assessment

---

## Executive Summary

Fraud is the second-highest-impact risk category after cybersecurity, and the most diffuse — exposure spans customers, employees, and vendors across every revenue, expense, and data flow. SalisAuto's exposure profile is distinctive in three ways: (1) the AI-recommendation core creates novel fraud vectors (gaming AI confidence scores to extract refunds; vendor-fraud by salting parts data); (2) ZATCA e-invoicing produces dense, real-time financial telemetry that is both attack surface and detection signal; (3) the company has built proprietary ML Fraud Detection achieving 96% accuracy in pilot, which is in the process of being elevated from "monitoring tool" to "production control". This document inventories the ACFE-aligned fraud taxonomy across the three perpetrator categories, quantifies expected fraud losses under FAIR (annualised SAR 195K against revenue base SAR 12M = 1.6% leakage), defines the ML Fraud Detection integration architecture and 12 detection patterns, and codifies the investigation playbook from anomaly-trigger through forensic close-out and regulatory notification. Two fraud risks are rated Critical (R≥20): (1) systematic vendor invoice fraud through duplicate-vendor account creation and (2) collusive customer-employee refund fraud. Annual fraud-program target spend SAR 220K covering tooling (SAR 80K), external forensic retainer (SAR 60K), tip-line operation (SAR 25K), training and certification (SAR 55K).

---

## Table of Contents

1. Fraud Taxonomy and ACFE Framework
2. Customer Fraud Patterns and Detection
3. Employee Fraud Patterns and Detection
4. Vendor Fraud Patterns and Detection
5. ML Fraud Detection Architecture (96% accuracy)
6. Detection Pattern Catalogue
7. Investigation Playbook
8. Fraud KPIs and Reporting
9. Tip Line, Whistleblower, and SAMA Reporting
10. Use Cases
11. Related Topics
12. Sources & References
13. Audiences

---

## 1. Fraud Taxonomy and ACFE Framework

The Association of Certified Fraud Examiners (ACFE) Occupational Fraud and Abuse Classification System ("Fraud Tree") provides the canonical taxonomy. SalisAuto extends the tree to cover customer-perpetrated and vendor-perpetrated fraud, since the classic ACFE tree focuses on internal occupational fraud.

### 1.1 Three-perpetrator fraud universe

| Perpetrator | Fraud category | Primary loss type |
|---|---|---|
| Customer | Friendly fraud (chargebacks) | Revenue leakage |
| Customer | Refund abuse | Direct cash-out |
| Customer | Account takeover (using stolen identities) | Reputational + indemnity |
| Customer | Gaming AI confidence (manipulating inputs) | Service-level disputes |
| Employee | Asset misappropriation (ACFE) | Direct cash-out |
| Employee | Corruption (kickbacks, conflicts) | Inflated costs |
| Employee | Financial statement fraud | Reporting integrity |
| Employee | Payroll/expense fraud | Direct cash-out |
| Vendor | Duplicate vendor / shell vendor | Direct cash-out |
| Vendor | Invoice padding / pricing fraud | Cost inflation |
| Vendor | Quality fraud (substandard parts) | Indirect via warranty |
| Vendor | Kickback (with employee collusion) | Mixed |

### 1.2 ACFE benchmarks (2024 Report to the Nations)

| Benchmark | Global median | SalisAuto position |
|---|---|---|
| Median loss per fraud case | USD 145,000 | Within range |
| % revenue lost to fraud (median est.) | 5% | Target < 1% |
| Median detection lag | 12 months | Target < 90 days |
| % of frauds detected by tip | 43% | n/a (tip line nascent) |
| % perpetrators with prior conviction | 4% | n/a |
| % cases involving collusion | 47% | Design assumes 50% |

The ACFE Report to the Nations is the most cited fraud benchmark globally; SalisAuto uses 2024 edition as comparative anchor.

### 1.3 The Fraud Triangle and Diamond

Classic Fraud Triangle (pressure + opportunity + rationalisation) extended to Fraud Diamond (+ capability). SalisAuto's anti-fraud program addresses each vertex:

- **Pressure** — anonymous-tip Employee Assistance referral, financial-distress confidential support
- **Opportunity** — segregation of duties (Theme 10 doc 03), least-privilege RBAC, automated reconciliation
- **Rationalisation** — code-of-conduct training, ethics certification annual, tone-from-top messaging
- **Capability** — privileged-access monitoring, ML anomaly detection

---

## 2. Customer Fraud Patterns and Detection

### 2.1 Pattern C-01 — Friendly chargeback fraud

Customer purchases service, receives delivery, then disputes the charge with bank ("I didn't authorize this"). Saudi Mada and Visa/Mastercard both allow chargebacks within 120 days. SalisAuto's exposure ramps with B2C revenue mix.

| Aspect | Detail |
|---|---|
| Annual frequency (estimate) | 0.4% of card transactions |
| Average chargeback loss | SAR 850 (service value + 250 SAR fee) |
| Annual ALE (SAR) | 38,000 |
| Detection | Stripe Radar + ML model |
| Mitigation | 3DS/SCA, signed delivery confirmation, AI-recommendation audit log |

### 2.2 Pattern C-02 — Refund abuse (serial)

Customer requests refund repeatedly across multiple accounts. Cross-account linkage required to detect (email, device fingerprint, IP, Mada card BIN).

### 2.3 Pattern C-03 — Account takeover (ATO)

Stolen credentials used to access existing account; attacker harvests service history, change payment, drain stored credits. Detection by impossible-travel velocity, device-fingerprint mismatch, behavioural biometrics.

### 2.4 Pattern C-04 — AI confidence gaming

Customer crafts inspection inputs (uploads atypical photos, manipulates vehicle metadata) to push AI into low-confidence state and unlock human-review-for-free or alternate recommendation. Detection via input-anomaly scoring and historical-pattern comparison.

### 2.5 Pattern C-05 — Identity fraud at signup

Synthetic identity using stolen Iqama or National ID. Detection requires Yakeen (Saudi National Identity verification) integration, planned Q4 2026.

### 2.6 Customer fraud heat map

```
                     Low Severity    Medium Severity   High Severity
High Frequency    | Chargeback(C01)|                 |               |
                  |                |                 |               |
Medium Frequency  | Refund(C02)    | ATO(C03)        |               |
                  |                |                 |               |
Low Frequency     | AI gaming(C04) | Identity(C05)   |               |
```

---

## 3. Employee Fraud Patterns and Detection

### 3.1 Pattern E-01 — Expense reimbursement fraud

Inflated, duplicate, or fabricated expenses. ACFE median loss SAR 110K per case. Detection: receipt-image hash matching, vendor-name standardisation, mileage rate audits, manager + finance dual review > SAR 2K.

### 3.2 Pattern E-02 — Payroll fraud (ghost employee)

Fabricated employee on payroll with bank-account redirection. Detection: GOSI registration cross-check, quarterly active-employee audit, segregation between HR onboarding and Finance payroll loading.

### 3.3 Pattern E-03 — Vendor kickback (corruption)

Employee approves higher-cost vendor in exchange for personal kickback. Highest single-event severity in the employee category. Detection: vendor concentration analysis, lifestyle audit (LinkedIn, social media open-source), competitive-bid threshold enforcement.

### 3.4 Pattern E-04 — Refund issuance fraud

Customer-service employee issues refund to a friendly customer (or own controlled card). Detection: refund-velocity per employee, refund-without-ticket ratio, manager approval threshold.

### 3.5 Pattern E-05 — Data theft for monetisation

Departing engineer exfiltrates customer list or proprietary model weights to sell or use at new employer. Severity catastrophic. Linkage to Insider Threat document (Theme 10 doc 03).

### 3.6 Pattern E-06 — Financial statement manipulation

Pre-Series A pressure to inflate ARR via aggressive revenue recognition. Detection: external audit, ARR-reconciliation between accounting and CRM, cohort-retention sanity check, ZATCA invoice cross-match.

### 3.7 Employee fraud detection effectiveness matrix

| Pattern | Manual detection | Automated detection | ML detection (96% model) |
|---|---|---|---|
| E-01 Expense | Slow (90+ days) | Medium (30 days) | Fast (< 7 days) |
| E-02 Ghost employee | Slow | Medium | n/a — quarterly cross-check |
| E-03 Kickback | Very slow (12+ months) | Slow (180 days) | Medium (90 days) — pattern-based |
| E-04 Refund | Medium | Fast | Very Fast |
| E-05 Data theft | Slow | n/a | Real-time (DLP + behavioural) |
| E-06 Statement fraud | Audit cycle | n/a | n/a — control-based |

---

## 4. Vendor Fraud Patterns and Detection

### 4.1 Pattern V-01 — Duplicate vendor

Same legal entity created twice with slight variation (e.g., "Al Mansoor Parts" vs "Al-Mansoor Parts Co") to bypass purchase-limit controls. Detection: fuzzy-match against CR number, IBAN, address, phone; quarterly duplicate-vendor sweep.

### 4.2 Pattern V-02 — Shell vendor (often with employee collusion)

Vendor exists only on paper; controlled by employee or relative; receives payments for non-existent services. Detection: site-visit verification for new vendors over SAR 50K, ZATCA CR lookup, bank-IBAN cross-reference against employee bank records (with HR consent under PDPL).

### 4.3 Pattern V-03 — Invoice padding

Real vendor charges 10-20% above contracted rates, hoping AP won't catch. Detection: contract-rate-aware AP automation, monthly price-variance reports.

### 4.4 Pattern V-04 — Duplicate invoice submission

Same invoice submitted twice across two AP cycles. Detection: invoice-number hash match plus PDF perceptual hash.

### 4.5 Pattern V-05 — Quality fraud (counterfeit/substandard parts)

Vendor supplies counterfeit OEM parts at OEM prices. Critical in automotive context — counterfeit safety parts can lead to bodily injury liability. Detection: serial-number verification, vendor inspection audits, customer-reported defect rates per vendor.

### 4.6 Pattern V-06 — Bid rigging

Vendors collude across competitive bids to share business. Detection: bid-pattern analysis over time, statistical analysis of bid-spread distributions.

### 4.7 Vendor fraud risk register

| Risk ID | Pattern | L×I=R | Status |
|---|---|---|---|
| FRD-V01 | Duplicate vendor | 4×4=16 | Mitigating (sweep monthly) |
| FRD-V02 | Shell vendor | 3×5=15 | Mitigating (site verification) |
| FRD-V03 | Invoice padding | 4×3=12 | Mitigating (rate validation) |
| FRD-V04 | Duplicate invoice | 3×3=9 | Mitigated (hash check) |
| FRD-V05 | Quality fraud | 2×5=10 | Mitigating (audit programme) |
| FRD-V06 | Bid rigging | 2×4=8 | Open (analytics planned) |

---

## 5. ML Fraud Detection Architecture (96% accuracy)

SalisAuto's proprietary ML Fraud Detection system, in pilot since Q4 2025, achieves 96% accuracy (precision 94%, recall 91%, F1 0.925) on the labelled internal fraud dataset of 14,200 transactions including 380 confirmed fraud cases.

### 5.1 Model architecture

```
Transaction stream (Kinesis)
        |
        v
Feature engineering pipeline (Lambda)
   - Velocity features (last 24h, 7d, 30d)
   - Network features (device, IP, BIN)
   - Behavioural features (typing, navigation)
   - Content features (recommendation diff, photo metadata)
        |
        v
Ensemble model (production)
   - Gradient Boosted Trees (XGBoost) — 60% weight
   - Isolation Forest (anomaly score) — 25% weight
   - Graph Neural Network (relationship features) — 15% weight
        |
        v
Scoring (0-1, threshold 0.65 for review, 0.85 for block)
        |
        v
   Decision: APPROVE / REVIEW / BLOCK
        |
        v
Feedback loop (analyst labels) -> Weekly retrain
```

### 5.2 Feature importance (top 10)

| # | Feature | Importance | Category |
|---|---|---:|---|
| 1 | 24h transaction velocity | 0.18 | Velocity |
| 2 | Device-fingerprint mismatch | 0.13 | Network |
| 3 | Refund-to-purchase ratio (account lifetime) | 0.11 | Behavioural |
| 4 | IP geolocation vs billing-address distance | 0.09 | Network |
| 5 | Time since account creation | 0.08 | Behavioural |
| 6 | Stripe Radar risk score | 0.07 | External signal |
| 7 | AI recommendation confidence score | 0.06 | Content |
| 8 | Photo EXIF anomaly | 0.05 | Content |
| 9 | Account-network degree (shared device) | 0.05 | Graph |
| 10 | Recommendation→refund time delta | 0.04 | Behavioural |

### 5.3 Production deployment plan

| Phase | Status | Disposition |
|---|---|---|
| Pilot (shadow mode) | Q4 2025 — complete | n/a |
| Pilot (review-only) | Q1 2026 — complete | Reviews routed to human |
| Limited production (block enabled) | Q2 2026 — current | 5% of traffic with block authority |
| Full production | Q3 2026 — planned | 100% with block authority |
| Continuous improvement | Q4 2026 onward | Active learning + adversarial testing |

### 5.4 Model governance

- Weekly retrain with 30-day window
- Monthly drift monitoring (PSI, KL-divergence on feature distributions)
- Quarterly external review by independent ML auditor
- Annual full-model audit including bias and explainability (SHAP)
- All model decisions logged with feature-vector hash for forensic replay
- Customer-facing decisions reviewable upon request (PDPL Article 21 — automated-decision rights)

---

## 6. Detection Pattern Catalogue

The pattern catalogue codifies 12 detection rules that operate in parallel with ML scoring.

| # | Pattern | Logic | Trigger | False positive rate |
|---|---|---|---|---:|
| 1 | Velocity — purchase | > 5 purchases in 24h same account | Review | 3% |
| 2 | Velocity — refund | > 2 refunds in 30d same account | Review | 7% |
| 3 | Cross-account device | Same device fingerprint, > 3 accounts | Review | 4% |
| 4 | Impossible travel | > 800 km in 1h between logins | Review | 1% |
| 5 | Card BIN risk | Mada/Visa BIN on AML watchlist | Block | 0.2% |
| 6 | Vendor concentration | Vendor > 25% of spend in category | Audit | 10% |
| 7 | Vendor IBAN match employee | New vendor IBAN matches employee bank | Block | 0.5% |
| 8 | Duplicate invoice hash | Invoice PDF hash match prior 12 months | Block | 0.1% |
| 9 | Expense receipt OCR mismatch | OCR amount differs from submitted | Review | 5% |
| 10 | Refund without ticket | Refund issued absent support ticket | Review | 2% |
| 11 | After-hours admin login | Admin role login outside 06:00-22:00 KSA | Alert | 8% |
| 12 | Recommendation-refund time | Refund within 1h of AI recommendation | Review | 6% |

---

## 7. Investigation Playbook

The fraud investigation playbook is invoked any time a Tier-1 fraud signal fires (ML score > 0.85, or any pattern with FP rate < 1%, or any tip-line submission).

### 7.1 Five-phase investigation lifecycle

**Phase 1 — Triage (0-24h).** Acting CFO or designee opens case in case-management system. Initial review of signal, account, transaction history. Decision: dismiss, monitor, or escalate.

**Phase 2 — Preservation (24-72h).** All relevant logs, files, communications, and database snapshots preserved under forensic chain-of-custody. AWS S3 immutable bucket used. If employee subject, computer image taken (laptop returned under pretext).

**Phase 3 — Analysis (3-21 days).** Forensic accountant (external retainer with Crowe KSA) engaged for cases > SAR 50K. Pattern verification, link analysis, financial reconstruction, witness interviews under counsel supervision.

**Phase 4 — Disposition (variable).** Findings memorialized in report. Possible outcomes: (a) unfounded — case closed; (b) policy violation — disciplinary action via HR; (c) civil claim — recovery action through Saudi courts; (d) criminal referral — to Public Prosecutor.

**Phase 5 — Post-mortem (within 30 days of disposition).** Root-cause analysis, control gaps identified, control improvements deployed, lessons-learned shared with Audit Committee.

### 7.2 Case-management roles

| Role | Responsibility |
|---|---|
| Case sponsor | Founder/CEO (or CFO post-Series A) |
| Lead investigator | Acting CFO or external forensic accountant |
| Legal counsel | Al Tamimi & Co (external retainer) |
| HR liaison | Head of People (when employee subject) |
| IT/Security liaison | Senior engineer / acting CISO |
| Communications | Founder (external comms only with case sponsor approval) |

### 7.3 Documentation discipline

Every case generates a structured case file with: incident summary, evidence inventory, chain-of-custody log, interview records, financial loss calculation, root-cause analysis, control recommendations, disposition memo. Retained 10 years.

### 7.4 Regulatory notification thresholds

| Trigger | Notify | Within |
|---|---|---|
| Fraud > SAR 500K with employee | SAMA Anti-Fraud Unit (if licensed) | 7 days |
| Customer data implicated | NCA + Data Subject (PDPL Article 27) | 72 hours |
| ZATCA invoice manipulation | ZATCA | 7 days |
| Material to financial statements | External auditor | Promptly |

---

## 8. Fraud KPIs and Reporting

### 8.1 Fraud-program KPIs (10 metrics)

| KPI | Definition | Target | Current (May 2026) |
|---|---|---|---|
| Fraud loss as % of revenue | Total confirmed losses / GMV | < 0.5% | 0.7% |
| ML model precision | TP / (TP+FP) | > 92% | 94% |
| ML model recall | TP / (TP+FN) | > 90% | 91% |
| Mean detection time | Days from event to flag | < 14 days | 18 days |
| Mean investigation time | Days from flag to disposition | < 21 days | 25 days |
| Tip-line submissions | Quarterly count | tracked | n/a (launch Q3) |
| Repeat fraud rate | % accounts with > 1 confirmed fraud | < 5% | 3% |
| Vendor master cleanliness | % duplicate vendors found in sweep | < 1% | 0.6% |
| Refund-without-ticket rate | % refunds lacking ticket | < 2% | 1.4% |
| Recovery rate | SAR recovered / SAR lost | > 30% | 22% |

### 8.2 Board dashboard layout

```
+--------------------------------------------------+
| FRAUD PROGRAMME DASHBOARD - Q1 2026             |
+--------------------------------------------------+
| Loss % of revenue:    0.7%  (target < 0.5%)  Y |
| ML precision:          94%  (target > 92%)   G |
| ML recall:             91%  (target > 90%)   G |
| Detection time:       18d   (target < 14d)   Y |
| Investigation time:   25d   (target < 21d)   Y |
| Recovery rate:        22%   (target > 30%)   R |
| Open cases:            14                       |
| Confirmed losses Q1: SAR 78,200                 |
| Recovered Q1:        SAR 17,200                 |
+--------------------------------------------------+
```

G = green, Y = yellow, R = red

---

## 9. Tip Line, Whistleblower, and SAMA Reporting

### 9.1 Tip-line architecture

ACFE data: 43% of frauds detected via tip. SalisAuto launches confidential tip-line Q3 2026 via Navex EthicsPoint (Arabic + English) with anonymity option, web + phone + email channels. Reports routed to General Counsel (when appointed) plus Audit Committee Chair, with founder bypass option.

### 9.2 Whistleblower protection

Saudi Labour Law and Anti-Bribery Law provide qualified protections for good-faith reporters. SalisAuto policy commits to: (a) no retaliation; (b) confidentiality of reporter identity to extent legally possible; (c) independent investigation; (d) reporter feedback on investigation outcome.

### 9.3 SAMA / Nazaha coordination

For frauds touching financial-services scope (when SalisAuto holds insurance brokerage license) or anti-corruption scope (any kickback case), coordination with SAMA Anti-Fraud Unit and Nazaha (Saudi Anti-Corruption Authority) is required. Counsel-led notification with privilege preservation.

---

## 10. Use Cases

### Use Case 1 — Friendly chargeback dispute
B2C customer disputes SAR 1,200 transaction 90 days post-delivery. Compelling-evidence package assembled (AI-recommendation audit log + customer email accepting recommendation + technician signed completion) submitted to Stripe within 7 days. Won 78% of cases in pilot. Annual savings vs default-loss: SAR 22K.

### Use Case 2 — Suspected refund-issuance fraud by support agent
ML model flags agent issuing refunds at 3.2x peer rate. Acting CFO opens case; data preserved; forensic-accounting review identifies 8 refunds to single recipient over 60 days totalling SAR 14K. Recipient identified as agent's relative. Disposition: termination for cause, civil recovery action filed, Public Prosecutor notification.

### Use Case 3 — Duplicate vendor discovery
Monthly vendor-master sweep identifies two vendor records with same CR number but different IBAN. Investigation confirms second record created by AP clerk with redirection to clerk-controlled IBAN. Total exfiltration SAR 38K over 4 months. Disposition: termination, civil recovery, control improvement (CR-uniqueness enforced in vendor-creation workflow with manager approval).

### Use Case 4 — AI-confidence-gaming pattern
Pattern catalogue rule 12 fires: customer issues refund within 1 hour of AI recommendation across 4 transactions. Analysis shows customer is uploading similar photos in different sessions, downloading recommendation, claiming dissatisfaction. Disposition: account closure, refund recovery, ML model retrained with new feature.

### Use Case 5 — Quarterly Audit Committee fraud review
CFO presents quarterly fraud dashboard, open cases, control improvements deployed, ACFE benchmark comparison, ML model performance, tip-line submissions, regulatory notifications. 30-minute briefing with Audit Committee Chair Q&A.

---

## 11. Related Topics

- `theme_10_risk_management/00_enterprise_risk_framework.md`
- `theme_10_risk_management/01_cybersecurity_risk.md` — overlap (ATO, credential theft)
- `theme_10_risk_management/03_insider_threat.md` — overlap (employee fraud)
- `theme_10_risk_management/08_third_party_vendor_risk.md` — overlap (vendor fraud)
- `theme_07_data_ml_governance/*` — ML Fraud Detection model governance
- `theme_11_audit_compliance_playbooks/*` — external audit interaction

---

## 12. Sources & References

- ACFE Report to the Nations 2024 — Occupational Fraud Benchmarks
- ACFE Fraud Examiners Manual 2025
- COSO ERM 2017 — Risk-response disposition
- FAIR Institute — Quantification methodology
- IIA Standard 1210.A2 — Fraud audit skills
- Saudi Anti-Bribery Law (Royal Decree M/36)
- Saudi Labor Law Article 80 (whistleblower protection)
- SAMA Anti-Fraud Bulletin 2024
- ZATCA E-Invoicing Implementing Regulation
- PDPL Article 21 (automated-decision rights)
- ISO 37001:2016 — Anti-bribery management systems

---

## 13. Audiences

| Audience | Section emphasis | Action |
|---|---|---|
| Board / Audit Committee | 1, 8 | Approve programme, review KPIs |
| Founder / CEO | All | Sponsor, sign disciplinary actions |
| CFO | 2-4, 7-8 | Operate the program |
| Head of Operations | 2-4 | Embed detection in operations |
| External auditors | 5, 7 | Test design, walk-through |
| SAMA / ZATCA / Nazaha | 7, 9 | Receive notifications |
| Employees (all) | 9 | Tip-line awareness, code-of-conduct training |
| Customers | 2 | Transparency on AI-decision review rights |

---

*End of Fraud Risk Deep Dive.*
