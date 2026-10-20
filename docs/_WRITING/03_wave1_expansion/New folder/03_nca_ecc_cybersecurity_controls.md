# NCA Essential Cybersecurity Controls (ECC-1:2018): Full Treatment

**Regulatory authority:** National Cybersecurity Authority (NCA), the Kingdom's principal cybersecurity regulator, reporting to the King
**Primary instrument:** Essential Cybersecurity Controls (ECC-1:2018); supplemented by Critical Systems Cybersecurity Controls (CSCC-1:2019), Cloud Cybersecurity Controls (CCC-1:2020), Telework Cybersecurity Controls (TCC), Operational Technology Cybersecurity Controls (OTCC-1:2022)
**Scope:** All government entities, critical-national-infrastructure private entities, semi-government bodies; voluntary baseline for private sector
**Document audience:** CISOs, cybersecurity engineers, GRC analysts, sales engineers in security-led RFPs, internal audit
**Related canonical topic:** `_TOPIC_FULL/12_security_and_hardening.md`

---

## Executive Summary

The Essential Cybersecurity Controls (ECC-1:2018) issued by the National Cybersecurity Authority is the foundational cybersecurity-control framework in the Kingdom of Saudi Arabia. ECC mandates 114 sub-controls organized into 5 main domains, 29 sub-domains. It is mandatory for every government entity, every semi-government entity, and every private-sector entity that operates critical national infrastructure; it is a de-facto baseline for any vendor selling to those buyers. For SalisAuto, ECC compliance is the central technical-security evidence document. The five domains — Cybersecurity Governance, Cybersecurity Defence, Cybersecurity Resilience, Third-Party & Cloud Security, and Industrial Control Systems Cybersecurity — together cover policy, identity, network, application, asset, monitoring, incident, business continuity, third-party, cloud, and OT. This document walks each domain control-by-control, maps SalisAuto's existing security posture to each, identifies gaps where they exist, and provides the structure of the Compliance Evidence Pack that buyers' security committees require. It is the deepest technical document in this theme; budget 45–60 minutes for a serious read.

---

## Table of Contents

1. NCA in Context: Mandate, Scope, Enforcement
2. The ECC Structure: Domains, Sub-Domains, Controls
3. Domain 1 — Cybersecurity Governance
4. Domain 2 — Cybersecurity Defence
5. Domain 3 — Cybersecurity Resilience
6. Domain 4 — Third-Party & Cloud Cybersecurity
7. Domain 5 — Industrial Control Systems (Why It Applies, Even Here)
8. Compliance Evidence Pack — Structure and Generation
9. Self-Assessment Methodology and Maturity Levels
10. Practical Use Cases
11. Related Topics & Cross-References
12. Sources & Further Reading
13. Audiences

---

## 1. NCA in Context: Mandate, Scope, Enforcement

The National Cybersecurity Authority was established by Royal Decree A/6 dated 11/2/1439H (31 October 2017). NCA is the regulator and enforcer of cybersecurity at the national level. It coordinates with the CITC (now CST), SDAIA, SAMA, and sectoral CSIRTs.

ECC-1:2018 is NCA's central control catalog. The text begins: "The Essential Cybersecurity Controls (ECC-1:2018) is a national cybersecurity controls framework — issued by the National Cybersecurity Authority — to establish the minimum baseline of cybersecurity for organizations in the Kingdom." ECC is **mandatory** for: (a) government entities, (b) entities owned by the government, (c) entities providing services to government entities, (d) entities operating critical national infrastructure. For other entities ECC is recommended; in practice, large private-sector buyers cite ECC in their procurement requirements regardless.

Enforcement is via:

- **Self-assessment** submitted annually to NCA via the Haseen portal.
- **Third-party assessment** for critical entities, where an NCA-licensed assessor audits and issues a compliance report.
- **NCA-conducted audits**, including unannounced.
- **Penalties** under the relevant sectoral legislation; for example, the Anti-Cybercrime Law (Royal Decree M/17, 2007) provides criminal penalties; sectoral laws (banking, telecom, health) provide administrative fines.

The companion controls (CSCC, CCC, OTCC) extend ECC for higher-risk contexts; for SalisAuto, CCC is materially relevant (the platform is cloud-hosted) and CSCC applies where the customer is itself a critical entity.

## 2. The ECC Structure: Domains, Sub-Domains, Controls

ECC is structured hierarchically:

| Domain | Sub-domains | Sub-controls |
|--------|-------------|--------------|
| 1. Cybersecurity Governance | 8 | 24 |
| 2. Cybersecurity Defence | 14 | 67 |
| 3. Cybersecurity Resilience | 1 | 6 |
| 4. Third-Party & Cloud Cybersecurity | 2 | 7 |
| 5. Industrial Control Systems Cybersecurity | 4 | 10 |
| **Total** | **29** | **114** |

Each sub-control has:
- A unique identifier (e.g., 1-1-1, 2-3-2, 4-1-3).
- A normative statement of the control.
- Implementation guidance.
- An expected evidence type.

Compliance ratings per sub-control are typically:
- **Not Implemented** (0)
- **Partially Implemented** (1)
- **Largely Implemented** (2)
- **Fully Implemented** (3)
- **Not Applicable** (N/A) — only with justification.

A target maturity score (e.g., overall ≥ 2.5 across applicable controls) is set by NCA for the regulated tier.

For brevity, this document does not reproduce all 114 sub-controls verbatim — the authoritative source is NCA's ECC PDF. It does, however, walk every sub-domain and describe how SalisAuto satisfies the substantive controls within.

## 3. Domain 1 — Cybersecurity Governance

Cybersecurity Governance covers the management framework that authorizes, funds, and oversees cybersecurity. Sub-domains:

**1-1 Cybersecurity Strategy.** A documented, executive-approved cybersecurity strategy aligned with the entity's overall strategy and reviewed periodically. SalisAuto's strategy is published in the Cybersecurity Strategy Document, last reviewed Q4 2025, signed by the CEO and CISO. Mapping: Fully Implemented.

**1-2 Cybersecurity Management.** Dedicated cybersecurity function with documented roles and responsibilities; segregation from IT operations; CISO reporting line independent of CIO. SalisAuto's CISO reports to the CEO; the dedicated Security team is separate from Engineering. Mapping: Fully Implemented.

**1-3 Cybersecurity Policies and Procedures.** A documented cybersecurity policy approved by executive management, supported by detailed procedures, communicated to staff, reviewed annually. SalisAuto's Information Security Policy is published internally and externally (redacted form). Sub-policies cover acceptable use, access control, incident response, change management, backup and recovery, cryptography, vulnerability management. Mapping: Fully Implemented.

**1-4 Cybersecurity Roles and Responsibilities.** Defined RACI for cybersecurity functions. SalisAuto's matrix lives in the Cybersecurity Roles document; covered roles include CISO, Security Engineer, Application Security Reviewer, GRC Analyst, Incident Responder. Mapping: Fully Implemented.

**1-5 Cybersecurity Risk Management.** Documented risk-management methodology aligned with ISO 27005 or equivalent; risk register maintained; periodic risk assessment. SalisAuto's risk register is maintained in the GRC platform; risk assessment runs quarterly with executive review. Risks are scored using likelihood × impact and tracked to remediation. Mapping: Largely Implemented (gap: formal alignment with ISO 27005 in progress).

**1-6 Cybersecurity in Information Technology Projects.** Cybersecurity requirements integrated into every project from inception; security review at each gate. SalisAuto's SDLC requires a Security Design Review at architecture phase and a Security Test Review before release. Mapping: Fully Implemented.

**1-7 Cybersecurity Awareness and Training.** Annual awareness for all staff; role-based deeper training for technical and privileged users; phishing simulations. SalisAuto runs annual awareness, quarterly phishing simulations, and role-based training tracks. Completion is tracked centrally. Mapping: Fully Implemented.

**1-8 Cybersecurity in Human Resources.** Background checks on hire (where lawful); confidentiality agreements; clean-desk policy; off-boarding revocation. SalisAuto's HR process integrates the security off-boarding checklist; access is revoked within 24 hours of termination per the standard, immediately for involuntary terminations. Mapping: Fully Implemented.

## 4. Domain 2 — Cybersecurity Defence

The largest domain, organized into 14 sub-domains covering technical defence.

**2-1 Asset Management.** Inventory of information assets with classification; lifecycle controls. SalisAuto maintains a CMDB-style asset inventory covering production servers, databases, network devices, third-party SaaS, employee endpoints, code repositories. Asset records carry an owner, criticality tier, and data-classification tag. Mapping: Largely Implemented (gap: real-time discovery for ephemeral cloud resources is in roadmap).

**2-2 Identity and Access Management.** Account lifecycle; password policy; MFA for privileged accounts; least privilege; access review. SalisAuto enforces:

- Username/password with bcrypt cost factor 12.
- Mandatory MFA for admin and developer roles; optional for end-users.
- Quarterly access review for all production access.
- Just-in-time elevation for sensitive operations.
- A 24-role RBAC model with documented role-to-permission matrices.

Mapping: Largely Implemented (gap: mandatory MFA being rolled out to end-user roles as a default rather than opt-in).

**2-3 Information System and Information Processing Facilities Protection.** Hardening baselines; configuration management. SalisAuto applies CIS-benchmark-derived hardening to OS images, database parameters, web-server configuration; baselines reviewed annually. Drift detection runs daily. Mapping: Fully Implemented.

**2-4 Email Protection.** Anti-spam, anti-malware, DMARC/DKIM/SPF. SalisAuto's tenant email runs with full DMARC enforcement (`p=reject`), DKIM signing, SPF strict alignment. Mapping: Fully Implemented.

**2-5 Network Security Management.** Segmentation, firewall rules, IDS/IPS, secure remote access. The production network is segmented into DMZ, application, data tiers, with egress only via NAT and explicit allow-lists. Remote access uses zero-trust VPN with MFA. IDS/IPS at the edge and inter-segment. Mapping: Fully Implemented.

**2-6 Mobile Device Security.** Endpoint management for mobile and laptop; encryption; remote wipe. All corporate laptops are enrolled in MDM with full-disk encryption; mobile phones (BYOD) use a containerized application policy; remote wipe is enforced on incident. Mapping: Largely Implemented (gap: BYOD policy enforcement is on attestation rather than agent for some classes).

**2-7 Data and Information Protection.** Classification, encryption, DLP, secure disposal. Discussed extensively in `01_pdpl_personal_data_protection.md` Section 5. Mapping: Fully Implemented.

**2-8 Cryptography.** Approved algorithms; key management. SalisAuto uses AES-256 for at-rest, TLS 1.2+ for in-transit, HMAC-SHA256 for JWT, bcrypt for password hashing. KMS-managed keys with rotation. No deprecated algorithms (no SHA-1, no MD5, no 3DES, no RC4). Mapping: Fully Implemented.

**2-9 Backup and Recovery Management.** Tested backups, off-site copies, restore drills. SalisAuto runs daily incrementals, weekly fulls, cross-region replication, quarterly tested restore drills. RTO 4 hours, RPO 1 hour for production. Mapping: Fully Implemented.

**2-10 Vulnerability Management.** Scanning, patching, prioritization. Continuous scanning via the CI pipeline (SAST, dependency scan), weekly authenticated scans of production, monthly penetration tests internally and annual externally. Vulnerabilities tracked through to remediation with SLA: Critical 24 hours, High 7 days, Medium 30 days, Low 90 days. Mapping: Fully Implemented.

**2-11 Penetration Testing.** Periodic external penetration testing by qualified parties. Annual external pen-test by an NCA-licensed assessor; remediation tracked. Mapping: Fully Implemented.

**2-12 Cybersecurity Event Logs and Monitoring Management.** Centralized logging, SIEM, alerting, correlation. SalisAuto's SIEM ingests OS, application, network, database, identity-provider, and audit-log streams; retention 12 months hot, 7 years cold (in line with PDPL Confidential-tier retention). Mapping: Fully Implemented.

**2-13 Cybersecurity Incident and Threat Management.** Documented incident-response plan; named CSIRT; runbooks; tabletop drills. SalisAuto's plan covers a 5-phase response (Detect → Contain → Eradicate → Recover → Lessons-Learned); tabletop drills quarterly. NCA reporting channels are pre-configured. Mapping: Fully Implemented.

**2-14 Physical Security.** Datacenter physical controls. SalisAuto's production runs on AWS and Oracle in the Kingdom; physical controls inherited from the cloud provider's ISO 27001 / SOC 2 controls. Office physical security covered separately. Mapping: Fully Implemented (via inheritance, documented with cloud-provider attestations).

## 5. Domain 3 — Cybersecurity Resilience

Sub-domain 3-1 — Cybersecurity Aspects of Business Continuity Management. The 6 sub-controls require:

- A Business Continuity Plan (BCP) covering cybersecurity events.
- A Disaster Recovery Plan (DRP) with documented procedures.
- Recovery Time / Recovery Point Objectives.
- Periodic testing.
- Plans aligned with business-impact analysis.
- Documentation of dependencies on third parties.

SalisAuto's BCP/DRP is published; quarterly tabletop and annual full DR exercises (failover to alternate region) are executed; lessons captured and fed back to the plan. RTOs/RPOs are tier-segmented (Tier 1 services: RTO 1 hour; Tier 2: 4 hours; Tier 3: 24 hours). Discussed in detail in Theme 12 (DR/BCP Tabletop). Mapping: Fully Implemented.

## 6. Domain 4 — Third-Party & Cloud Cybersecurity

**4-1 Third-Party Cybersecurity.** Vendor risk management; contractual cybersecurity terms; ongoing monitoring. SalisAuto's vendor-risk program covers initial assessment, contractual security addenda flowing down ECC-equivalent terms, annual re-attestation, incident-notification clauses, right-to-audit clauses. Vendors are tiered by criticality; Tier 1 vendors receive on-site or assisted audit. Mapping: Largely Implemented (gap: continuous-monitoring telemetry from vendors is partial).

**4-2 Cloud Computing and Hosting Cybersecurity.** Shared-responsibility documentation; cloud configuration baselines; cloud-specific monitoring; data-residency. SalisAuto's cloud usage is centrally documented in the Cloud Security Architecture document; AWS and Oracle workloads are governed by Infrastructure-as-Code with policy-as-code (e.g., AWS Config, Oracle Cloud Guard); data-residency is enforced. The companion Cloud Cybersecurity Controls (CCC-1:2020) extends ECC for cloud and has additional sub-controls; SalisAuto's compliance against CCC is documented separately. Mapping: Fully Implemented for ECC scope.

## 7. Domain 5 — Industrial Control Systems (Why It Applies, Even Here)

ICS controls (5-1 through 5-4) cover SCADA, PLC, and OT environments. For most SalisAuto deployments, ICS does **not** apply directly. However:

- A garage that operates **diagnostic-equipment networks** with shop-floor sensors and IoT-enabled lifts, smoke detectors, and cameras can be argued into ICS scope by an aggressive auditor.
- A garage that is itself part of a critical infrastructure operator (e.g., maintaining vehicles for a power utility, an oil company, an airport ground-handling operator) may inherit ICS scope from the parent's risk perimeter.

Where in scope, the controls require:
- 5-1 Network segmentation between IT and OT — typically a one-way diode or strictly enforced firewall.
- 5-2 Vendor remote-access controls — multi-step approval, time-bound, recorded.
- 5-3 Asset inventory of OT devices.
- 5-4 OT-specific monitoring and incident-response runbook.

SalisAuto's integration to shop-floor diagnostic tooling runs through a brokered API tier; in deployments where ICS scope is asserted, the API tier is segregated into a dedicated VLAN and access is brokered through a privileged-access management tool. Mapping: Conditional, scoped at deployment.

## 8. Compliance Evidence Pack — Structure and Generation

NCA's expected evidence model is artefact-heavy. The Compliance Evidence Pack (CEP) is the bundle SalisAuto provides to security buyers. The CEP structure:

```
/CEP-{tenant}-{year}/
  /00-Cover/
    Cover_letter_signed.pdf
    Executive_summary.pdf
    Document_register.xlsx
  /01-Governance/
    Cybersecurity_Strategy.pdf
    Information_Security_Policy.pdf
    Risk_Register_extract.pdf
    Cybersecurity_Roles_RACI.pdf
    Annual_Training_Completion_Report.pdf
    Phishing_Simulation_Results.pdf
  /02-Defence/
    Asset_Inventory_extract.csv
    Access_Review_Q3.pdf
    Hardening_Baselines.pdf
    Vulnerability_Scan_Summary.pdf
    Penetration_Test_Letter.pdf
    SIEM_Coverage_Map.pdf
    Cryptography_Configuration.pdf
  /03-Resilience/
    BCP_DRP.pdf
    DR_Test_Report.pdf
    RTO_RPO_Targets.pdf
  /04-ThirdParty_Cloud/
    Vendor_Risk_Register.pdf
    Cloud_Architecture.pdf
    Data_Residency_Attestation.pdf
    AWS_Riyadh_ISO27001.pdf
    Oracle_Cloud_KSA_Attestation.pdf
  /05-ICS/
    ICS_Applicability_Assessment.pdf
    (where applicable) ICS_Controls_Mapping.pdf
  /99-Appendices/
    ECC_Self_Assessment.xlsx
    Glossary.pdf
    Reviewer_Annotations.pdf
```

The pack is generated by the Compliance Module's "Evidence Pack" workflow. The pack is **time-windowed** — every artefact is dated and applies to the period stated in the cover letter; audit logs cover the period; screenshots are dated; signatures are dated. The cover letter is signed by the CISO and, for Tier C and D buyers, also by the CEO.

Buyers' security committees use the pack as input to their own ECC self-assessment or as evidence of vendor compliance.

## 9. Self-Assessment Methodology and Maturity Levels

NCA's self-assessment template is a workbook with 114 rows. Each row records:

- The sub-control reference.
- The implementation rating (0 to 3).
- The evidence reference (file path in the pack, document name).
- The owner (CISO function).
- Compensating controls, if rating < 3.
- Remediation plan, if rating < 3.
- Target rating and date.

The composite maturity score is computed as the weighted average across all applicable sub-controls. NCA does not publish a fixed pass mark, but typical expectations are:

- Government entities: average ≥ 2.5 across all applicable controls.
- Critical infrastructure: average ≥ 2.8.
- Private-sector recommended: ≥ 2.0.

SalisAuto's own self-assessment, as of the current document version, is at **2.7** — Largely Implemented with three sub-controls at Partially Implemented (1) and two at Largely Implemented (2), each with a documented remediation plan.

## 10. Practical Use Cases

**Use Case 1 — Government fleet contract requires ECC attestation.**

A government ministry tenders a 3-year vehicle-fleet maintenance contract. The tender requires "the SaaS vendor underpinning the maintenance management to demonstrate ECC compliance at a minimum maturity of 2.5." SalisAuto's account team requests the Compliance Evidence Pack from the Compliance module; the pack generates within 30 minutes; the CISO signs the cover letter; the pack is delivered with the bid response. The bid passes the technical evaluation; commercial negotiation begins.

**Use Case 2 — Mid-deal NCA self-assessment request.**

A multi-branch insurance-network customer asks SalisAuto for its current ECC self-assessment, broken down by sub-control. The Compliance module exports the self-assessment workbook; the GRC analyst spends two hours preparing context comments for the four sub-controls at 1 or 2. Delivery within 24 hours. The customer's CISO accepts the response.

**Use Case 3 — Quarterly maturity uplift.**

The Cybersecurity Strategy targets an overall maturity of 2.85 by year-end. The GRC analyst monitors which sub-controls are below target and creates quarterly uplift workstreams: one to fully document the ISO 27005 alignment for risk management (1-5), one to deploy mandatory MFA for end-user roles (2-2), one to extend BYOD agent enforcement (2-6). Each uplift is tracked through to closure, evidence is captured, and the self-assessment is re-rated.

**Use Case 4 — Vendor pen-test finding feeds the CEP.**

The annual NCA-licensed third-party pen-test identifies one Medium-severity finding (a server-side request forgery via image-fetch endpoint). The finding is remediated within 7 days. The CEP is updated to reflect the new clean pen-test letter. The pen-test letter, the remediation note, and the regression-test evidence are filed under `/02-Defence/Penetration_Test_Letter.pdf` and `/Appendices/Pentest_Remediation_Log.pdf`.

**Use Case 5 — Incident triggers NCA notification.**

A security incident is detected at 03:14 (sustained credential-stuffing campaign against the API tier). The 5-phase response engages; containment achieved by 04:30 (IP blocks, rate-limit tightening, password reset for accounts with confirmed compromise). At 09:00 the CISO classifies the event as Medium-severity, with no evidence of successful account takeover. For a non-critical entity, NCA notification is not mandatory; however, customer notification clauses in enterprise contracts may apply. The CISO communicates with affected customers within 24 hours per contractual obligation, with PDPL notification streams running in parallel for any personal-data implications.

## 11. Related Topics & Cross-References

**Within this theme:**
- `00_theme_overview.md` — regulator map; placement of NCA among other Saudi regulators.
- `01_pdpl_personal_data_protection.md` — TOMs overlap with ECC controls.
- `05_sama_central_bank_requirements.md` — SAMA Cyber Security Framework partially overlaps with ECC for SAMA-regulated entities.

**Canonical topic files:**
- `_TOPIC_FULL/12_security_and_hardening.md` — internal security architecture detail.
- `_TOPIC_FULL/13_the_24_roles.md` — RBAC documentation.
- `_TOPIC_FULL/10_integrations.md` — third-party integrations subject to vendor-risk management.
- `_TOPIC_FULL/23_operations_runbooks.md` — runbooks underpin many ECC controls.

**Other themes:**
- Theme 11 (Audit & Compliance Playbooks) operationalizes evidence-pack assembly.
- Theme 12 (DR/BCP Tabletop) feeds Domain 3 controls.
- Theme 3 (DevOps Engineering) covers the SDLC required by 1-6 and 2-10.

**Sources in `_ORGANIZED/`:**
- `security_compliance/authentication_and_rbac.md`.
- `security_compliance/security_audit_and_hardening.md`.
- `security_compliance/compliance_flows_and_guide.md`.

## 12. Sources & Further Reading

- **ECC-1:2018** — National Cybersecurity Authority, "Essential Cybersecurity Controls", 2018; primary document.
- **CSCC-1:2019** — Critical Systems Cybersecurity Controls.
- **CCC-1:2020** — Cloud Cybersecurity Controls.
- **TCC-1:2021** — Telework Cybersecurity Controls.
- **OTCC-1:2022** — Operational Technology Cybersecurity Controls.
- **DCC-1:2022** — Data Cybersecurity Controls.
- **NCA Haseen portal** documentation.
- **ISO/IEC 27001:2022** — Information Security Management Systems.
- **ISO/IEC 27002:2022** — Information Security Controls.
- **NIST SP 800-53 Rev. 5** — referenced for cross-mapping.
- **NIST Cybersecurity Framework v2.0** — referenced for cross-mapping.
- SalisAuto internal: `12_security_and_hardening.md`, `security_compliance/security_audit_and_hardening.md`.

## 13. Audiences

- **CISOs** at prospective customers — primary readers.
- **Security engineering and GRC** at customer organizations.
- **Internal SalisAuto Security and Compliance** — primary maintainers.
- **NCA-licensed assessors** auditing customer environments that include SalisAuto.
- **Sales engineers** answering ECC-mapped questionnaires.
- **Internal audit at customer organizations** — verifying ECC compliance.
- **Executive sponsors at customers** — for whom the Compliance Evidence Pack cover letter is the primary read.
- **Board and audit committee briefings** at large customers, where NCA compliance status is a standing agenda item.
