# PCI DSS v4.0 Audit Prep — SalisAuto / SLIS-GMS

## Executive Summary

PCI DSS v4.0 introduces material changes vs v3.2.1 affecting scoping, control implementation flexibility (customized approach), evidence requirements, and continuous compliance expectations. SalisAuto/SLIS-GMS processes card payments through both B2C garage transactions and B2B parts marketplace settlements, with reliance on a primary acquirer and tokenization service provider. This playbook focuses on PCI DSS v4.0 audit preparation: scoping discipline, new and changed requirements, customized vs defined approaches, evidence packaging, and AOC-readiness. Target attestation: SAQ-D for service providers (where applicable) and merchant-level attestation with QSA assessment in 2026 cycle. Current state: gap assessment complete Q1 2026; remediation in flight against Q3 2026 deadline.

## Table of Contents

1. v4.0 vs v3.2.1 Key Changes
2. Scoping and CDE Definition
3. Customized vs Defined Approach
4. Evidence and Documentation Standards
5. New Requirements with Future-Dated Effective Dates
6. Audit Readiness Checklist
7. Use Cases

## 1. v4.0 vs v3.2.1 Key Changes

PCI DSS v4.0 became mandatory in March 2024 (with future-dated requirements effective March 2025). Major changes vs v3.2.1:

| Area | v3.2.1 | v4.0 |
|---|---|---|
| Approach | Defined only | Defined + Customized |
| TRA | Limited | Targeted risk analyses formal |
| MFA | Admin access | All access into CDE |
| Phishing-resistant | Not required | Required for certain access |
| Authenticated scanning | Optional | Required (4/2025) |
| Continuous compliance | Implicit | Explicit emphasis |
| E-commerce script management | Lighter | Comprehensive |
| Document everything | Variable | Standardized roles/responsibilities |

**Customized approach.** v4.0 introduces a path where the assessed entity may meet the intent of a requirement through alternative controls, supported by Targeted Risk Analysis (TRA) and continuous monitoring evidence. Each customized control requires a Controls Matrix and Targeted Risk Analysis documented per PCI SSC guidance.

**Documentation standards.** v4.0 expects that policies, procedures, roles and responsibilities are documented, assigned, and understood — not just existing on paper. Evidence increasingly includes interview confirmation and operational evidence.

**Continuous compliance.** v4.0 emphasizes that compliance is not an annual snapshot but an operational property maintained between assessments. Evidence packages should reflect daily/weekly/monthly operational activities.

## 2. Scoping and CDE Definition

Scoping is the foundation of PCI DSS audit success. The Cardholder Data Environment (CDE) includes all system components that store, process, or transmit cardholder data or sensitive authentication data, plus any system connected to or impacting the CDE.

SalisAuto scoping approach:

```
   +---------------------------------------------+
   |  CARDHOLDER DATA ENVIRONMENT (CDE)          |
   |                                             |
   |  +-----------+   +-------------+            |
   |  | Hosted    |   | Tokenization|            |
   |  | Payment   |-->| Service     |            |
   |  | Page (iFr)|   | Provider    |            |
   |  +-----------+   +-------------+            |
   +---------------------------------------------+
                |
                v
   +---------------------------------------------+
   |  CONNECTED-TO SYSTEMS                       |
   |  - Web app servers (hosting iFrame)         |
   |  - Token vault references                   |
   |  - Logging/SIEM                             |
   |  - Identity provider                        |
   +---------------------------------------------+
                |
                v
   +---------------------------------------------+
   |  OUT-OF-SCOPE (segmented)                   |
   |  - Internal corporate networks              |
   |  - Garage SLIS-GMS app (token-only)         |
   |  - B2B Parts catalog                        |
   +---------------------------------------------+
```

**SAQ eligibility.** SalisAuto leverages a hosted payment page (iFrame) and tokenization, simplifying scope significantly. However, certain SAQ-A eligibility criteria must be continuously met (script management for e-commerce, no card data touching SalisAuto systems). Independent QSA review confirms scoping annually.

**Segmentation testing.** Network segmentation isolating CDE from out-of-scope systems is tested at least every 6 months for service providers (or annually for merchants).

## 3. Customized vs Defined Approach

For each requirement, SalisAuto chose between Defined and Customized:

| Requirement Area | Approach | Rationale |
|---|---|---|
| Network controls (Req 1) | Defined | Standard segmentation |
| Vendor defaults (Req 2) | Defined | Standard hardening |
| Stored data (Req 3) | Defined | Tokenization, no PAN storage |
| Transmission (Req 4) | Defined | TLS 1.2+, HSTS |
| AV/EDR (Req 5) | Customized | Cloud-native EDR with TRA |
| Secure dev (Req 6) | Defined | SDLC + DAST + SAST |
| Access (Req 7) | Defined | RBAC + least privilege |
| Identification (Req 8) | Defined + customized MFA | Standard auth + phishing-resistant for admin |
| Physical (Req 9) | Defined | Cloud, no SalisAuto physical CDE |
| Logging (Req 10) | Customized | Cloud-native logging + extended retention TRA |
| Test sec (Req 11) | Defined | Authenticated scanning, pen test annual |
| Policies (Req 12) | Defined | Documented, assigned, trained |

Customized approach requires Controls Matrix (objective, control, frequency, evidence) and TRA documenting threat, likelihood, impact, and validation.

## 4. Evidence and Documentation Standards

Evidence packages organized for QSA review:

```
/pci-dss-v4-evidence/{audit-year}/
   /00-program/
      AOC-prep, scope document, QSA RFP if applicable
   /01-network/
      Network diagrams, segmentation tests, firewall reviews
   /02-systems/
      Configuration baselines, hardening evidence
   /03-data-flow/
      Cardholder data flow diagrams (per channel)
   /04-stored-data/
      Token vault attestation, key management evidence
   /05-transmission/
      TLS test results, HSTS evidence
   /06-malware/
      EDR coverage, TRA for customized approach
   /07-secure-dev/
      SDLC docs, SAST/DAST reports, code review
   /08-access/
      Access reviews, role catalogs
   /09-mfa/
      MFA enforcement evidence, phishing-resistant coverage
   /10-logging/
      Logging architecture, retention, TRA for customized
   /11-testing/
      Vulnerability scans, pen tests, segmentation tests
   /12-policy/
      Policies, training records, roles matrix
   /99-tras/
      All Targeted Risk Analyses
```

Each requirement maps to evidence categories with cross-reference index.

## 5. New Requirements with Future-Dated Effective Dates

Several v4.0 requirements became effective March 2025. SalisAuto status:

| Requirement | Topic | Status |
|---|---|---|
| 3.4.2 | PAN masking for display | Implemented |
| 5.4.1 | Anti-phishing technical controls | Implemented |
| 6.4.3 | Payment page script inventory and integrity | In flight |
| 8.3.6 | Password length/complexity standards updated | Implemented |
| 8.4.2 / 8.5.1 | MFA for all access into CDE | Implemented |
| 10.4.1.1 | Automated log review mechanisms | Implemented |
| 11.6.1 | Change detection on payment pages | In flight |
| 12.10.7 | Incident response on PAN exposure | Implemented |

Items in flight have approved remediation plans with Q2/Q3 2026 completion targets.

## 6. Audit Readiness Checklist

```
+--------------------------------------------+----+
| Item                                       | OK |
+--------------------------------------------+----+
| Scope documented and dated                 | Y  |
| Network diagrams current (<12 mo)          | Y  |
| Data flow diagrams per channel             | Y  |
| Segmentation test recent (<6 mo svc prov)  | Y  |
| Inventory: system components in CDE        | Y  |
| Inventory: payment page scripts            | P  |
| TRAs for each customized control           | Y  |
| Annual policy review evidence              | Y  |
| Annual training completion >95%            | Y  |
| Authenticated quarterly scan clean         | Y  |
| Pen test (last 12 mo) findings closed      | Y  |
| AOC from each TPSP (annual)                | Y  |
| Incident response tabletop (annual)        | Y  |
| Change detection on payment pages          | P  |
| MFA coverage 100% for CDE access           | Y  |
+--------------------------------------------+----+
   Y = ready,  P = in flight
```

QSA selection: long-term relationship with QSA firm experienced in Saudi market; lead assessor must have Cloud/Customized approach experience.

## 7. Use Cases

**Use Case A — Customized Approach for EDR.** SalisAuto applies cloud-native EDR rather than traditional signature-based AV. The Customized approach is supported by TRA documenting threats addressed by EDR, control performance metrics (mean time to detect, coverage rate), and continuous monitoring. QSA reviews TRA and confirms equivalence; approach accepted in mock assessment.

**Use Case B — E-commerce Script Integrity (Req 6.4.3 / 11.6.1).** SalisAuto's hosted payment page uses iFrame approach; however, the parent page contains scripts that must be inventoried and monitored for tamper. A script inventory tool was deployed Q1 2026 with weekly review and change detection. Evidence package shows inventory, change log, and review attestation.

**Use Case C — Service Provider AOC Validation.** Annual review of all TPSPs in CDE scope confirms current AOC. One TPSP's AOC expired during the year; immediate follow-up obtained refreshed AOC. Evidence retained including correspondence and validity confirmation.

## Related Topics

- Theme 11 / Doc 22: PDPL Data Subject Request Audit
- Theme 11 / Doc 24: ISO 27701 Audit Prep
- Theme 11 / Doc 25: ISO 20000 ITSM Audit Prep
- Theme 10 / Doc 22: Supply Chain Risk Assessment

## Sources

- PCI DSS v4.0 Requirements and Security Assessment Procedures
- PCI SSC FAQ Knowledge Base
- PCI SSC Guidance: Customized Approach
- PCI SSC Guidance: TRA
- SalisAuto Information Security Policies
- Internal gap assessment 2026

## Audiences

- CISO
- Head of Payment Operations
- Engineering Leadership (Payment + Infrastructure)
- QSA
- Internal Audit
- Risk Committee
- Acquirer relationship lead
