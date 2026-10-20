# Theme 11 — Discovered Additional Opportunities

## Executive Summary

The eight playbooks in Theme 11 cover SalisAuto's current and near-term audit/compliance commitments. This document catalogues 18 additional opportunities discovered during the theme build — playbooks that should be authored when the relevant business trigger fires (new market, new customer segment, new product line, new regulator, or scheduled maturity step). Each opportunity is described with: the trigger that justifies investing in the playbook, the standard or framework it would cover, key control overlaps with existing playbooks (to estimate effort), an estimated word count, and an indicative priority (P1 = within 12 months if trigger fires; P2 = within 24 months; P3 = backlog). Five opportunities are P1 in current planning (NCA ECC, TISAX, SAMA CSF, HIPAA-equivalent KSA, ISO 22301), reflecting the GCC enterprise pipeline. The remaining 13 are kept on the backlog for future activation.

## Table of Contents

1. NCA ECC (Saudi Essential Cybersecurity Controls)
2. SAMA Cybersecurity Framework
3. TISAX (Automotive Industry)
4. HIPAA-Equivalent KSA (Health Sector Data)
5. ISO 22301 (Business Continuity)
6. ISO 14001 (Environmental Management)
7. ISO 45001 (Occupational Health & Safety)
8. ISO 37001 (Anti-Bribery)
9. NIST CSF 2.0
10. NIST 800-53 Moderate Baseline
11. FedRAMP-Equivalent KSA
12. CMMC (Cybersecurity Maturity Model Certification)
13. C5 (Germany BSI Cloud Security)
14. ENS (Spanish National Security Scheme)
15. Cyber Essentials Plus (UK)
16. SOC 1 (Internal Control over Financial Reporting)
17. SOC 3 (Public Trust Report)
18. CIS Controls Implementation Group 2
19. Cross-Reference Matrix
20. Audiences

---

## 1. NCA ECC (Saudi Essential Cybersecurity Controls)

**Trigger:** Government tenant acquisition; or any SalisAuto-CII determination by NCA.

**Description:** The Saudi National Cybersecurity Authority's Essential Cybersecurity Controls (ECC-1:2018) define mandatory baseline controls for government entities and critical-sector organisations. Four domains: cybersecurity governance, cybersecurity defence, cybersecurity resilience, third-party and cloud computing cybersecurity. 114 controls, with Critical Systems controls (CSCC) overlay for critical national infrastructure.

**Existing overlap:** ~70% with ISO 27001 SoA + SOC 2 mapping; new work primarily in KSA-specific governance reporting and CII-classification.

**Priority:** P1 (government pipeline).

**Estimated word count:** 5,500.

## 2. SAMA Cybersecurity Framework

**Trigger:** Tenant onboarding from any Saudi-licensed financial institution (banks, insurance).

**Description:** Saudi Central Bank's Cybersecurity Framework is mandatory for SAMA-licensed entities and their critical vendors. 4 main domains: leadership & governance, risk management & compliance, operations & technology, third-party cybersecurity. ~118 controls, ~480 sub-control practices.

**Existing overlap:** ~75% with ISO 27001 + NCA ECC; SAMA-specific reporting and incident escalation paths.

**Priority:** P1 (active fintech pipeline).

**Estimated word count:** 5,000.

## 3. TISAX (Automotive Industry)

**Trigger:** Integration with any OEM dealer-management or tier-1 supplier system; co-sell with automotive parts distributors.

**Description:** Trusted Information Security Assessment Exchange — automotive-industry-specific information-security assessment maintained by ENX Association on behalf of VDA (German Automotive Industry Association). Three assessment levels (AL1 self, AL2 plausibility, AL3 on-site). Information-security label, prototype-protection label, data-protection label.

**Existing overlap:** ~80% with ISO 27001; TISAX-specific add-ons around prototype data and automotive-supplier categories.

**Priority:** P1 (potential OEM partnerships).

**Estimated word count:** 4,500.

## 4. HIPAA-Equivalent KSA (Health Sector Data)

**Trigger:** Tenant onboarding from any healthcare-adjacent provider (vehicle ambulance, medical fleet).

**Description:** KSA does not have a HIPAA equivalent today but health-sector data handling falls under PDPL with NDMO's sectoral guidance. NPHIES (Saudi national health-information exchange) standards apply if integrating with health systems. Playbook would cover special-category PDPL handling for health data, NPHIES integration, encryption-at-rest with cryptographic-stamp requirements.

**Existing overlap:** ~60% with PDPL playbook; new content for NPHIES.

**Priority:** P1 (healthcare-fleet sector).

**Estimated word count:** 4,500.

## 5. ISO 22301 (Business Continuity Management)

**Trigger:** Enterprise tenant demanding standalone BCM cert; or maturity step beyond ISO 27001's BC controls (A.5.29, A.5.30).

**Description:** ISO 22301:2019 — Business Continuity Management System. Covers BIA, BC strategy, BC plans, exercises, performance evaluation. Often paired with ISO 27001 for resilience-focused enterprise customers.

**Existing overlap:** ~50% with ISO 27001 A.5.29/30 and SOC 2 Availability TSC.

**Priority:** P1 (BCM maturity step planned 2027).

**Estimated word count:** 4,500.

## 6. ISO 14001 (Environmental Management)

**Trigger:** ESG-driven enterprise tenants; Saudi green-initiative alignment.

**Description:** Environmental Management System covering aspects/impacts, life-cycle perspective, compliance obligations. SaaS environmental footprint is modest (cloud + office) but ESG buyers increasingly ask.

**Existing overlap:** ~10% with existing playbooks; mostly new work.

**Priority:** P2.

**Estimated word count:** 4,000.

## 7. ISO 45001 (Occupational Health & Safety)

**Trigger:** HR-led initiative; office-incident pattern; enterprise tenant requirement.

**Description:** Occupational Health & Safety Management System. Covers hazard identification, workplace controls, incident reporting.

**Existing overlap:** ~15% with HR policies.

**Priority:** P3.

**Estimated word count:** 3,500.

## 8. ISO 37001 (Anti-Bribery Management)

**Trigger:** Government tenant; large enterprise tenant; investor due diligence.

**Description:** Anti-Bribery Management System. Covers policies, due diligence, controls. Particularly relevant in KSA's Vision 2030 anti-corruption push.

**Existing overlap:** ~15% with code-of-conduct policies.

**Priority:** P2.

**Estimated word count:** 4,000.

## 9. NIST CSF 2.0

**Trigger:** US-based partnership; US insurance request.

**Description:** NIST Cybersecurity Framework 2.0 (Feb 2024). Six functions: Govern, Identify, Protect, Detect, Respond, Recover. Increasingly used by US insurance underwriters and US enterprise buyers.

**Existing overlap:** ~85% with ISO 27001 + SOC 2.

**Priority:** P2.

**Estimated word count:** 4,500.

## 10. NIST 800-53 Moderate Baseline

**Trigger:** US Federal-adjacent customer; precursor to FedRAMP equivalent.

**Description:** Security and Privacy Controls for Information Systems and Organizations. Moderate baseline ~300+ controls.

**Existing overlap:** ~70% with ISO 27001.

**Priority:** P3.

**Estimated word count:** 5,500.

## 11. FedRAMP-Equivalent KSA

**Trigger:** Saudi government tenant requiring NCA Cloud Cybersecurity Controls (CCC); SCCA accreditation.

**Description:** Emerging KSA government cloud accreditation programme. Aligned with NCA Cloud Cybersecurity Controls.

**Existing overlap:** ~60% with NCA ECC + ISO 27001.

**Priority:** P2.

**Estimated word count:** 5,000.

## 12. CMMC (Cybersecurity Maturity Model Certification)

**Trigger:** US Department of Defense supplier partnership.

**Description:** US DoD requirement for contractors handling CUI. Five levels.

**Existing overlap:** ~70% with NIST 800-171.

**Priority:** P3 (only if US defence customer).

**Estimated word count:** 4,500.

## 13. C5 (Germany BSI Cloud Security)

**Trigger:** German enterprise tenant.

**Description:** Cloud Computing Compliance Criteria Catalogue issued by Germany's BSI. Often requested by German enterprise.

**Existing overlap:** ~80% with ISO 27001 + SOC 2.

**Priority:** P3.

**Estimated word count:** 4,500.

## 14. ENS (Spanish National Security Scheme)

**Trigger:** Spanish public-sector tenant.

**Description:** Esquema Nacional de Seguridad. Spanish public-sector cloud accreditation.

**Existing overlap:** ~75% with ISO 27001.

**Priority:** P3.

**Estimated word count:** 4,000.

## 15. Cyber Essentials Plus (UK)

**Trigger:** UK enterprise or UK public-sector tenant.

**Description:** UK NCSC baseline. Cyber Essentials (self-assessment) and Cyber Essentials Plus (audited).

**Existing overlap:** ~90% with ISO 27001.

**Priority:** P3.

**Estimated word count:** 3,000.

## 16. SOC 1 (Internal Control over Financial Reporting)

**Trigger:** Tenant uses SalisAuto data as input to their financial statements (typically larger enterprises).

**Description:** AICPA framework for service organisations affecting customer ICFR. Reports primarily relied on by customer auditors.

**Existing overlap:** ~40% with SOC 2 control library; new ICFR-specific controls.

**Priority:** P2.

**Estimated word count:** 4,500.

## 17. SOC 3 (Public Trust Report)

**Trigger:** Marketing decision to publish a trust signal publicly.

**Description:** SOC 3 is a public abridged version of SOC 2. Same audit work; differently-packaged report.

**Existing overlap:** ~95% with SOC 2.

**Priority:** P2.

**Estimated word count:** 3,000.

## 18. CIS Controls Implementation Group 2

**Trigger:** Internal maturity step; insurance discount.

**Description:** CIS Critical Security Controls v8, IG2 baseline. 18 control families.

**Existing overlap:** ~85% with ISO 27001 + NIST CSF.

**Priority:** P2.

**Estimated word count:** 4,000.

---

## 19. Cross-Reference Matrix

| Opportunity | Priority | Existing Overlap % | Est. Word Count | Trigger Active? |
|-------------|----------|-------------------|------------------|------------------|
| NCA ECC | P1 | 70 | 5,500 | Government pipeline |
| SAMA CSF | P1 | 75 | 5,000 | Fintech pipeline |
| TISAX | P1 | 80 | 4,500 | OEM partnership |
| HIPAA-equivalent KSA | P1 | 60 | 4,500 | Healthcare fleet |
| ISO 22301 | P1 | 50 | 4,500 | BCM maturity 2027 |
| ISO 14001 | P2 | 10 | 4,000 | ESG demand |
| ISO 37001 | P2 | 15 | 4,000 | Government scrutiny |
| NIST CSF 2.0 | P2 | 85 | 4,500 | US insurance |
| FedRAMP-equivalent KSA | P2 | 60 | 5,000 | Gov cloud need |
| SOC 1 | P2 | 40 | 4,500 | Enterprise tenant |
| SOC 3 | P2 | 95 | 3,000 | Marketing |
| CIS IG2 | P2 | 85 | 4,000 | Maturity step |
| ISO 45001 | P3 | 15 | 3,500 | HR safety |
| NIST 800-53 Mod | P3 | 70 | 5,500 | US gov |
| CMMC | P3 | 70 | 4,500 | US defence |
| C5 | P3 | 80 | 4,500 | German tenant |
| ENS | P3 | 75 | 4,000 | Spain tenant |
| Cyber Essentials+ | P3 | 90 | 3,000 | UK tenant |

**Total opportunity word count:** ~78,000 words (18 playbooks).

**P1 subset:** 24,000 words (5 playbooks).

---

## 20. Audiences

- Compliance officer (primary).
- CISO, CFO, DPO (sponsors).
- Sales operations (deal-trigger awareness).
- Board / strategic planning (priority decisions).
