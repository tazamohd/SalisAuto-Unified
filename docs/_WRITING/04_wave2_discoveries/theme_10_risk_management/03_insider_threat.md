# Insider Threat Deep Dive

**Document type:** Risk category deep dive — Insider Threat
**Audience:** Board, Audit Committee, Founder/CEO, acting CISO, Head of People (HR), General Counsel, Engineering leads, External auditors, Saudi NCA
**Status:** v1.0 — May 2026
**Owner:** Founder (acting CISO) jointly with Head of People → CISO upon Q4 2026 hire
**Review cadence:** Monthly privileged-access review, quarterly Audit Committee, annual external insider-threat assessment

---

## Executive Summary

Insider threat is structurally the highest-residual cybersecurity risk for SalisAuto because the company's most valuable asset — proprietary ML models, customer data, ZATCA-regulated financial records, source code — sits on infrastructure to which employees and contractors must, by definition, have access. The 2024 Ponemon Cost of Insider Threats report places median annual cost at USD 16.2M per organization, with 56% of incidents attributable to negligent insiders, 26% to credential theft, 18% to malicious insiders. SalisAuto's lean engineering team (8 engineers, 2 with production access, 1 with full admin), Saudi labour-market dynamics (high-mobility talent pool, GCC poaching pressure), and the elevated value of trained AI models (potentially monetizable at competitors) create a heightened risk profile. This document inventories insider threat archetypes, defines the Privileged Access Management (PAM) architecture with just-in-time elevation, codifies the Segregation of Duties (SoD) matrix across critical processes, and details the departure-offboarding security checklist. Two insider risks are rated Critical: (1) departing senior engineer exfiltrating production data or model weights; (2) compromised privileged credential used by external attacker (credential-theft variant of insider threat). Annual insider-threat program investment SAR 165K covering PAM tooling (SAR 70K), UEBA / DLP licensing (SAR 55K), background-check + training (SAR 40K).

---

## Table of Contents

1. Insider Threat Definition and Taxonomy
2. Insider Threat Risk Register
3. Privileged Access Management (PAM)
4. Segregation of Duties (SoD)
5. User & Entity Behavior Analytics (UEBA) and DLP
6. Departure Offboarding Security
7. Background Checks and Trust Lifecycle
8. Insider Threat KPIs and Reporting
9. Use Cases
10. Related Topics
11. Sources & References
12. Audiences

---

## 1. Insider Threat Definition and Taxonomy

The CERT National Insider Threat Center (Carnegie Mellon) defines an insider threat as any current or former employee, contractor, or business partner who has or had authorized access and uses that access to negatively affect the confidentiality, integrity, or availability of the organization's information or systems.

### 1.1 Three insider archetypes

| Archetype | % of incidents (Ponemon 2024) | Median cost (USD) | Detection difficulty |
|---|---:|---:|---|
| Negligent insider | 56% | 505K | Medium |
| Credential theft (insider compromised) | 26% | 779K | Hard |
| Malicious insider | 18% | 715K | Very hard |

### 1.2 Negligent insider sub-types

- Phishing victim (clicks link, enters credentials)
- Misconfiguration (S3 bucket public, IAM policy too permissive)
- Accidental disclosure (wrong recipient on email, public commit of secrets)
- Bypass of policy for convenience (uses personal Dropbox, shares password)
- Patching delay (delays critical patch despite policy)

### 1.3 Malicious insider motivations

CERT's motivation model identifies four primary motivators with quantified prevalence:

| Motivation | % of malicious cases | SalisAuto exposure |
|---|---:|---|
| Financial gain (theft, fraud) | 42% | Medium (low ARR per employee) |
| Revenge (post-termination, grievance) | 31% | Medium (lean team, high stress) |
| Ideology / espionage | 8% | Low (no national-security data) |
| Business advantage (poached to competitor) | 19% | High (proprietary AI IP) |

### 1.4 Why insider risk is structurally elevated at SalisAuto

**Factor 1 — Concentration of privilege.** 1 founder + 1 senior engineer hold full AWS admin. Either could exfiltrate the entire production database in under 10 minutes if motivated.

**Factor 2 — Proprietary model value.** The 96% ML Fraud Detection model and the AI-recommendation engine have estimated market value to competitors of SAR 2-4M as IP-only acquisition. This creates rational financial motivation for exfiltration.

**Factor 3 — Saudi talent market.** Engineering compensation in KSA is rising rapidly with GCC competition. High-mobility means high-turnover risk; high-turnover means more offboarding events; each offboarding is a risk window.

**Factor 4 — Family / sponsorship pressures.** Expatriate engineers operating under sponsorship arrangements have unique pressure points (visa, family) that can be exploited by external actors.

---

## 2. Insider Threat Risk Register

| # | Risk ID | Title | L×I=R | Status |
|---|---|---|---|---|
| 1 | INS-001 | Departing senior engineer exfiltrates production data | 3×5=15 | Mitigating |
| 2 | INS-002 | Privileged credential compromise (external→insider) | 3×5=15 | Mitigating |
| 3 | INS-003 | AI model weights exfiltration | 2×5=10 | Mitigating |
| 4 | INS-004 | Negligent S3 misconfiguration → data exposure | 3×4=12 | Mitigating |
| 5 | INS-005 | Production database direct query bypass of SoD | 3×3=9 | Mitigating |
| 6 | INS-006 | Contractor over-privileged access | 4×3=12 | Mitigating |
| 7 | INS-007 | Source code leak to public GitHub | 2×4=8 | Mitigated (push protection) |
| 8 | INS-008 | Customer list exfiltration via CRM export | 3×3=9 | Mitigating |
| 9 | INS-009 | Founder single-point-of-failure (death, incapacity) | 1×5=5 | Mitigating (BCP doc) |
| 10 | INS-010 | Disgruntled employee sabotage (delete data, infra) | 2×5=10 | Mitigating |

### 2.1 Drill-down — INS-001 (Critical)

**Title:** Departing senior engineer exfiltrates production data, source code, or model artifacts.

**Description:** Engineer with admin access either (a) downloads bulk data to personal cloud storage in final week, (b) clones source-code repositories to personal device, or (c) issues database dump to local disk before laptop return.

**Inherent risk:** L=3, I=5, R=15
**Current controls:**
- GitHub audit log + repo-clone alerts
- AWS CloudTrail with S3 read-access logging
- DLP-style alerts on outbound > 1GB
- Standard offboarding checklist

**Residual risk:** L=3, I=5, R=15
**Target residual:** L=2, I=4, R=8

**Mitigation plan:**
- Q3 2026 — UEBA tooling (Datadog or Microsoft Defender for Identity)
- Q3 2026 — Pre-departure access freeze 24h before notice expiry
- Q4 2026 — Strict DLP egress monitoring on managed laptops
- Q4 2026 — Garden-leave clause in senior engineer contracts (with PDPL-compliant monitoring waiver)

### 2.2 Drill-down — INS-002 (Critical)

**Title:** Privileged credential compromise — external attacker uses stolen credential to act as insider.

**Description:** Engineer's AWS console credentials or session token stolen via phishing, malware, or supply-chain attack. Attacker operates as authentic engineer, evading insider-detection because activity matches profile.

**Inherent risk:** L=4, I=5, R=20
**Current controls:**
- MFA on all AWS accounts (mandatory)
- Hardware security keys (FIDO2) for admins
- Session-token max 4h
- Conditional access (IP allow-list when feasible)

**Residual risk:** L=3, I=5, R=15
**Target residual:** L=2, I=5, R=10

---

## 3. Privileged Access Management (PAM)

### 3.1 Privilege inventory

| Role | Headcount | Production access | AWS admin | DB direct | Secrets access |
|---|---:|---|---|---|---|
| Founder | 1 | Yes (read) | Yes | Yes | Yes |
| Senior engineer | 1 | Yes (read+write) | Yes | Yes | Yes |
| Backend engineer | 3 | Yes (read) | No | No (via JIT) | Limited |
| Frontend engineer | 2 | No | No | No | No |
| Data engineer | 1 | Yes (analytics replica) | No | No | No |
| Contractor (Q2 2026) | 1 | Time-boxed | No | No | No |

### 3.2 PAM target architecture

```
Engineer initiates elevated action
        |
        v
Request to PAM portal (Teleport / AWS SSO)
        |
        v
Justification required (ticket ID, change reference)
        |
        v
Approval workflow
   - Routine: auto-approve, log only
   - Sensitive: peer approval (must be different engineer)
   - Critical: founder approval
        |
        v
Just-in-time credential issued
   - Time-boxed (typically 1h)
   - Scope-limited (only required resources)
   - Session-recorded (for sensitive)
        |
        v
Audit log -> SIEM
```

### 3.3 PAM policy tiers

| Tier | Examples | Approval | Session recording | TTL |
|---|---|---|---|---|
| T1 Routine | Read non-PII tables | Auto-approve | No | 4h |
| T2 Sensitive | Read PII tables, modify config | Peer approve | Yes | 2h |
| T3 Critical | DROP, DELETE, secret rotation | Founder approve | Yes | 1h |
| T4 Emergency | Break-glass admin | Founder + after-action review | Yes | 30min |

### 3.4 Break-glass procedure

Break-glass account exists for ransomware recovery, full account compromise of normal admins, founder incapacity. Credentials stored in 1Password emergency-access vault with three custodians (founder, senior engineer, Audit Committee chair). Any use triggers automatic Audit Committee notification.

---

## 4. Segregation of Duties (SoD)

### 4.1 SoD principle

No single individual should be able to (a) initiate a transaction, (b) approve it, and (c) record it without independent oversight. SoD breaks fraud opportunity and detects errors.

### 4.2 SoD matrix — top 10 critical processes

| # | Process | Initiator | Approver | Recorder | Reviewer | SoD status |
|---|---|---|---|---|---|---|
| 1 | New vendor onboarding | AP clerk | Head of Ops | Finance | CFO sample | Compliant |
| 2 | Vendor payment > SAR 50K | AP clerk | Founder | Finance | External audit | Compliant |
| 3 | New employee onboarding | HR | Founder | HR | CFO sample | Compliant |
| 4 | Payroll loading | HR | Founder | Finance | External audit | Compliant |
| 5 | Production deploy | Engineer | Senior engineer (PR review) | CI/CD | Founder weekly | Compliant |
| 6 | Database schema change | Engineer | Senior engineer | Migration | Founder | Compliant |
| 7 | Production data access | Engineer | PAM peer approval | CloudTrail | Founder monthly | Compliant |
| 8 | Customer refund > SAR 5K | Support agent | Head of Ops | Stripe | Finance daily | Compliant |
| 9 | Customer data deletion (PDPL) | Support agent | Founder | DSAR log | Counsel | Compliant |
| 10 | Model retrain to production | ML engineer | Senior engineer | MLflow | Founder | Compliant |

### 4.3 SoD violations (current known)

- **Founder authority concentration** — Founder appears as Approver across multiple processes. Mitigation: Audit Committee Chair has co-approval rights for transactions > SAR 250K (board-resolution-backed).
- **Senior engineer concentration** — Senior engineer is Approver for production-deploy AND production-data-access. Mitigation: cross-trained second engineer to take Approver role for production data when Senior engineer is Initiator. Implementation Q3 2026.

### 4.4 SoD automated enforcement

Where workflow systems (HRIS, AP automation, deployment) allow rule-based SoD enforcement, rules are encoded so that the same user-id cannot occupy both Initiator and Approver roles in a transaction. This is documented per system in the SoD register.

---

## 5. User & Entity Behavior Analytics (UEBA) and DLP

### 5.1 UEBA target architecture

UEBA models normal behaviour for each user and entity (services, devices) and alerts on deviations. SalisAuto's planned deployment uses Datadog Cloud SIEM UEBA module.

| Behavioural feature | Baseline period | Alert threshold |
|---|---|---|
| Login times | 30 days | > 3 sigma deviation |
| Geographic location | 30 days | New country |
| Data volume read | 14 days rolling | > 5 sigma |
| Database queries / hour | 14 days | > 5 sigma |
| File access pattern | 30 days | Access to never-touched repo |
| Code commit volume | 30 days | > 5 sigma (esp. pre-departure) |
| AWS API call diversity | 14 days | New service category |

### 5.2 DLP integration

DLP scans data egress for sensitive patterns. Implementation Q4 2026.

| Channel | Detection | Action |
|---|---|---|
| Email outbound | PII pattern, customer-list pattern | Quarantine, alert |
| Browser upload | File classification, > 50MB | Block, alert |
| USB / external drive | All write to unauthorised media | Block on managed laptops |
| Cloud-storage upload (personal Dropbox, Drive) | Domain block | Block at firewall |
| Print | PII pattern | Watermark + log |

### 5.3 Pre-departure behavioural watch

Carnegie Mellon CERT research finds that 70% of malicious-insider exfiltration occurs in the 60-day window before resignation announcement (with 30 days being peak). When an employee gives notice, the prior-60-day behavioural baseline is re-analyzed retrospectively for anomalies. This "retrospective analysis" is a CERT best practice.

---

## 6. Departure Offboarding Security

### 6.1 Offboarding security checklist (40 items grouped into 8 categories)

**A. Decision and timing (4 items)**
1. Founder / Head of People notified of departure
2. Type categorized: voluntary friendly / voluntary unfriendly / involuntary
3. Last working day confirmed
4. Risk tier assigned (T1 standard / T2 elevated / T3 high-risk)

**B. Access freeze planning (5 items)**
5. T1 — Access removed 17:00 last working day
6. T2 — Access removed at notice acceptance, IT-supported transition
7. T3 — Access frozen at notice, separation immediate, escort to retrieve belongings
8. Backup of departing user's owned artifacts (with PDPL notice)
9. Knowledge-transfer plan documented

**C. Account & credential revocation (8 items)**
10. AWS IAM user/role disabled
11. SSO / Cognito account disabled
12. GitHub access revoked
13. Slack / email access revoked
14. SaaS application access revoked (per inventory)
15. VPN access revoked
16. PAM portal access revoked
17. Shared credentials rotated (Stripe, Twilio, OpenAI keys)

**D. Hardware return (5 items)**
18. Laptop returned and imaged (T2/T3) or wiped (T1)
19. Mobile devices returned
20. Hardware security keys (FIDO2) returned
21. Office keys / access badges returned
22. Personal-data deletion from corporate devices acknowledged

**E. Data exfiltration forensics (5 items, T2/T3 only)**
23. Retrospective UEBA analysis (60-day window)
24. GitHub clone log review
25. CloudTrail S3 read-access review
26. Email outbound large-attachment review
27. Forensic image preserved if any anomaly

**F. Legal and HR (6 items)**
28. Confidentiality reminder letter signed
29. IP assignment reaffirmation signed
30. Non-solicitation period acknowledged
31. Final paycheck and GOSI settlement processed
32. Exit interview conducted
33. Reference policy documented

**G. Knowledge transfer (4 items)**
34. Production runbook updated
35. On-call rotation updated
36. Vendor / partner contacts transferred
37. Customer relationships transferred

**H. Communications (3 items)**
38. Team notification (departure-day or day after)
39. External notification (customers, vendors) where appropriate
40. Audit Committee notification (T3 only)

### 6.2 Risk tier matrix

| Tier | Trigger | Approach |
|---|---|---|
| T1 Standard | Voluntary, friendly, no privileged access | Standard checklist, 14-day window |
| T2 Elevated | Privileged access OR notice acceptance >30 days OR unfriendly | Forensic-readiness, retrospective UEBA |
| T3 High-Risk | Termination for cause OR adverse departure OR confirmed concerning behaviour | Same-day immediate separation, full forensics, counsel-led |

### 6.3 Garden leave policy

For senior engineers and any role with privileged access, contracts include garden-leave provision: company may require notice period to be served away from systems with full pay. Garden leave reduces exfiltration risk while preserving statutory rights.

---

## 7. Background Checks and Trust Lifecycle

### 7.1 Pre-hire screening

| Check | Standard role | Privileged role |
|---|---|---|
| Identity verification (Iqama / National ID) | Required | Required |
| Right-to-work verification | Required | Required |
| Education verification | Required | Required |
| Employment-history verification (last 5 years) | Required | Required (last 10 years) |
| Criminal-record check (Saudi local) | Required | Required |
| International criminal check | Optional | Required |
| Credit check | n/a | Required for finance roles |
| Reference checks (minimum 3) | Required | Required (minimum 5) |
| Social-media open-source review | Optional | Required |

### 7.2 Trust lifecycle

```
Pre-hire screening -> Initial provisioning (least-privilege)
        |
        v
6-month probation -> Probation review -> Access tier confirmed
        |
        v
Annual cycle:
   - Re-attestation of access (manager review)
   - Refreshed background check (sensitive roles every 3 years)
   - Security training completion
   - Code-of-conduct certification
        |
        v
Trigger events that re-open trust:
   - Promotion to elevated tier
   - Discovery of policy violation
   - Reported concerning behaviour
   - External signal (lifestyle change observable)
   - Notice of departure -> Departure tier
```

### 7.3 Insider Threat Awareness training

Annual mandatory training covering: definition, motivations, indicators, reporting channels, tip-line, whistleblower protection, examples. CERT-curated content adapted for KSA context. Completion target 100%.

---

## 8. Insider Threat KPIs and Reporting

### 8.1 Insider threat KPIs (8 metrics)

| KPI | Definition | Target | Current (May 2026) |
|---|---|---|---|
| Privileged accounts | Total users with T3/T4 access | < 4 | 2 |
| PAM coverage | % privileged actions via PAM | > 95% | n/a (PAM Q3) |
| SoD violations open | Count of unresolved SoD gaps | 0 | 2 |
| Pre-departure review completion | % of T2/T3 departures with retrospective UEBA | 100% | n/a (UEBA Q3) |
| Offboarding access-removal time | Hours from termination to access fully revoked | < 4h | 6h |
| DLP alerts triaged < 24h | % of DLP alerts triaged within 24h | > 95% | n/a (DLP Q4) |
| Insider-threat training completion | % staff completed annual | 100% | 84% |
| Confirmed insider incidents | Quarterly count | tracked | 0 |

### 8.2 Quarterly Audit Committee report

Standard report items: privileged-access changes, PAM exception requests, SoD violation status, departures (count by tier), training completion, incidents, control changes, emerging risks.

---

## 9. Use Cases

### Use Case 1 — Friendly senior-engineer departure
Senior engineer gives 60-day notice for family reasons. T2 tier. Retrospective UEBA analysis on 60-day window — no anomalies. Standard offboarding executed; access frozen on last day at 17:00; laptop returned and imaged; knowledge transfer documented in runbook; team farewell. Total elapsed time: notice→full closure 64 days.

### Use Case 2 — High-risk termination for cause
Engineer found to have violated code-of-conduct (unauthorized customer-data access for personal reasons). T3 tier. Same-day separation: 09:30 termination meeting with founder + Head of People + counsel on phone; 09:35 all access revoked; 09:45 escorted to retrieve personal items; 10:15 forensic image of laptop initiated; 10:30 Audit Committee Chair notified; full forensic review over next 10 days; civil action against former employee for misuse of confidential data filed within 30 days.

### Use Case 3 — Suspected privileged credential compromise
SIEM alert: senior engineer AWS credentials used from new IP geolocation in unusual time window. PAM portal shows no active session. Founder pages senior engineer (confirms not active); credentials immediately rotated; session tokens invalidated; CloudTrail audit reveals attacker enumerated S3 buckets but did not exfiltrate. IR plan triggered, root cause traced to phishing of senior engineer 6 hours earlier. Remediation: hardware key enforcement for all engineers tightened.

### Use Case 4 — Quarterly access re-attestation
Founder reviews access list for all employees. Three findings: (a) one frontend engineer retains data-warehouse access from prior project — revoked; (b) departed contractor (3 months ago) still in vendor system — revoked, root cause identified as missing vendor-system in offboarding checklist; (c) shared service-account credential not rotated in 6 months — rotation enforced.

### Use Case 5 — Privileged session recording review
Monthly random sampling: 5 T3 PAM sessions reviewed. One session shows engineer executed broader query than ticketed change required. Coached on minimum-necessary principle. Logged as policy reminder, not violation.

---

## 10. Related Topics

- `theme_10_risk_management/01_cybersecurity_risk.md` — overlap on credential theft
- `theme_10_risk_management/02_fraud_risk_deep_dive.md` — employee fraud overlap
- `theme_10_risk_management/08_third_party_vendor_risk.md` — contractor risk
- `theme_06_people_organization/*` — HR processes
- `theme_11_audit_compliance_playbooks/*` — audit testing of SoD
- `theme_12_dr_bcp_tabletop/*` — founder-incapacity scenarios

---

## 11. Sources & References

- CERT National Insider Threat Center — Common Sense Guide to Mitigating Insider Threats (7th Edition)
- Ponemon Institute — 2024 Cost of Insider Threats Global Report
- NIST SP 800-53 Rev 5 — Personnel Security family (PS), Access Control family (AC)
- NIST SP 800-181 — NICE Workforce Framework
- ISO/IEC 27001:2022 — Annex A controls A.5, A.6, A.8
- Saudi NCA Essential Cybersecurity Controls — Cybersecurity in HR (1-7)
- Saudi Labor Law — Notice, termination, garden leave provisions
- PDPL Article 21 — Employee monitoring lawful-basis considerations
- ACFE — Fraud Triangle / Diamond
- Gartner — PAM Magic Quadrant 2025

---

## 12. Audiences

| Audience | Section emphasis | Action |
|---|---|---|
| Board / Audit Committee | 1, 2, 8 | Approve programme, review incidents |
| Founder / CEO | All | Sponsor, hardest decisions (T3 terminations) |
| acting CISO / CISO | 3, 5, 8 | Operate technical controls |
| Head of People | 6, 7 | Operate HR-side controls |
| General Counsel | 6 (legal), 7 | Counsel terminations, NDA enforcement |
| Engineering leads | 3, 4 | PAM, SoD implementation |
| External auditors | 4, 8 | Test SoD design |
| Employees (all) | 5, 7 | Awareness, tip-line, ethics |

---

*End of Insider Threat Deep Dive.*
