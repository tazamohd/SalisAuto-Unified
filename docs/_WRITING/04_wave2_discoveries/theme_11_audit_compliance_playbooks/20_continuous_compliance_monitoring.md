# Continuous Compliance Monitoring — SalisAuto / SLIS-GMS

## Executive Summary
Annual point-in-time audits do not match the velocity of modern infrastructure. Controls drift between audits — a configuration change, a new SaaS adoption, a privileged-access exception — and audit-time scrambles to re-establish evidence. Continuous compliance monitoring (CCM) platforms — Drata, Vanta, Secureframe, Tugboat, Sprinto — automate evidence collection, surface drift in near-real-time, and turn compliance from an annual project into a continuous operating discipline. This document defines SalisAuto's CCM strategy: platform-selection criteria, control-to-evidence automation mapping, the multi-framework scope (ISO 27001, NCA ECC, SOC 2, PDPL, others), the integration architecture, governance, and the change-management posture required to make CCM a force multiplier rather than another tool collecting dust.

## Table of Contents
1. The Case for Continuous Compliance Monitoring
2. Platform Landscape and Selection Criteria
3. Scope, Frameworks, and Control Mapping
4. Integration Architecture
5. Operating Model and Governance
6. Pitfalls and Anti-Patterns
7. Three Use Cases
8. Related Topics, Sources, Audiences

## 1. The Case for Continuous Compliance Monitoring
Traditional compliance is asymmetric: a short annual audit covers a year of operations. Drift happens; the audit catches a sample; gaps surface late.

**Symptoms we want to address.**
- Pre-audit scrambles to gather evidence
- Surprise findings on controls thought to be working
- Drift between audits (new tools without ISO scoping, privileged access expansion without review)
- Duplicate evidence collection for ISO 27001, NCA ECC, SOC 2, customer questionnaires
- High cost of compliance per audit

**What CCM changes.**
- Automated evidence collection from cloud, identity, ticketing, HR systems
- Continuous control testing against rules (e.g., MFA coverage, encryption-at-rest, log-retention)
- Drift alerts when a control breaks
- One-click evidence pack export for audits and customer questionnaires
- Cross-framework reuse — same automated evidence powers multiple frameworks

**Why now for SalisAuto.**
- We carry multiple frameworks (ISO 27001, NCA ECC, PDPL, customer-specific commitments)
- Cloud and SaaS footprint expanding
- Inbound customer security questionnaire volume rising
- Audit cost rising with scope
- Risk culture maturity requires real-time signal

```
COMPLIANCE MATURITY STAGES

Stage 1: Spreadsheets and folders. Annual fire-drill.
Stage 2: Document management system. Better organization, still manual.
Stage 3: Compliance platform with manual evidence upload. (Many start here.)
Stage 4: Automated evidence collection across cloud + SaaS. (CCM.)
Stage 5: Continuous control testing with drift alerts and automated remediation.

SalisAuto target: Stage 4 within 12 months, Stage 5 selected controls 24 months.
```

## 2. Platform Landscape and Selection Criteria
**Leading platforms.**

| Platform | Strengths | Considerations |
|---|---|---|
| Drata | Broad framework coverage, mature integrations, strong continuous testing | Pricing scales with employees, US-focused |
| Vanta | Largest customer base, deep AWS, good UX | Less customizable for KSA-specific frameworks out of box |
| Secureframe | Strong SOC 2 / ISO; expanding frameworks; competitive pricing | Smaller ecosystem |
| Tugboat Logic | OneTrust integration; enterprise GRC angle | Heavier UX |
| Sprinto | Mid-market, API-first | Newer; some integrations maturing |
| AuditBoard | Enterprise GRC, less startup-oriented | Heavier weight; more configuration |

**Selection criteria for SalisAuto.**
1. Framework coverage — must include ISO 27001:2022, SOC 2, ideally a customizable framework slot for NCA ECC and PDPL
2. Integrations — AWS, GCP (if used), HRIS, identity (Azure AD / Okta), endpoint, ticketing (Jira/ServiceNow), GitHub
3. Customizable controls / evidence — support our custom ECC and SAMA-CSF-aligned controls
4. Multi-region data residency (KSA / EU preferred)
5. Customer-questionnaire automation (export to CAIQ / SIG Lite / HECVAT)
6. Pricing predictable
7. Implementation timeline 60-90 days realistic
8. KSA-region support availability

**Recommended path.** Issue an RFP to top 3-4 candidates, run a 30-day POC with two of them on a defined control subset, measure evidence automation and drift detection, decide.

## 3. Scope, Frameworks, and Control Mapping
CCM covers the frameworks where we have audit obligations or customer expectations.

**In-scope frameworks.**
- ISO 27001:2022
- ISO 27701 (privacy)
- NCA ECC (custom framework in platform)
- SAMA CSF-aligned controls (custom)
- PDPL (custom)
- SOC 2 Type II (if we pursue — pending decision)
- TISAX (Theme 11) — selective controls

**Control mapping principle.** Each control mapped to:
- One or more frameworks
- Automated evidence stream
- Manual evidence backup
- Owner
- Test frequency (continuous, daily, weekly, monthly)
- Drift-alert threshold

```
CONTROL-EVIDENCE EXAMPLE

Control: MFA enforced for all privileged users
Frameworks: ISO 27001 A.9.4, NCA ECC 2-2-4, SOC 2 CC6.1, PDPL Art. 19
Evidence stream: identity provider API → coverage report
Frequency: continuous
Drift threshold: < 100%
Drift action: ticket auto-created; CISO alerted at 95%
Manual backup evidence: quarterly attestation by IAM lead
```

**Coverage target.** 80% of controls automated within 12 months. 100% controls have at least one automated or attested evidence source.

## 4. Integration Architecture
CCM platform value scales with integration breadth.

**Tier 1 integrations (deploy month 1-3).**
- AWS (every account in scope)
- Azure AD / identity provider
- HRIS (Workday / SAP SuccessFactors / equivalent)
- Endpoint management (Intune / Jamf)
- Ticketing (Jira / ServiceNow)
- GitHub / GitLab / Bitbucket
- SSO / IdP for the platform itself

**Tier 2 integrations (deploy month 3-6).**
- SaaS apps via SCIM / API (Slack, Google Workspace, M365, HubSpot)
- Vulnerability scanner (Qualys / Tenable / Wiz)
- SIEM (Splunk / Sentinel)
- CMDB (ServiceNow CMDB)
- Vendor management

**Tier 3 (month 6-12).**
- Custom integrations for KSA-specific tools
- Workshop operational systems where in compliance scope
- Backup and DR tools

**Architecture pattern.**
```
[Source systems] → APIs → [CCM platform] → [Control tests] → [Evidence store + dashboards]
                                                                      ↓
                                            [Drift alerts] → [Ticket/Slack/Email to owner]
                                            [Audit export] → [Auditors / customer questionnaires]
```

**Data minimization.** Platform receives metadata, not customer data. Sensitive data not necessary for compliance evidence is not fed.

## 5. Operating Model and Governance
**Ownership.** CISO accountable. GRC Manager day-to-day owner of platform. Control owners (functional leads) responsible for control health.

**Operating rhythm.**
- Daily: GRC reviews overnight drift alerts; routes to owners
- Weekly: Control owners review their controls in platform; close findings
- Monthly: Compliance Committee review of dashboards; aging-finding focus
- Quarterly: Internal Audit deep-dive sample; CISO report to ExCo
- Annually: External audit with one-click evidence export

**Metrics.**
- Automation coverage % (target 80%)
- Active drift items count
- Mean time to remediate drift
- Audit-evidence-collection cycle time (target: minutes-hours vs prior weeks)
- Customer questionnaire turnaround (target reduction vs baseline)

**Change management.**
- Control changes go through GRC review before propagation
- New systems onboarded into CCM before going live for in-scope controls
- Decommissioned systems removed
- Annual control owner reconfirmation

```
GOVERNANCE STRUCTURE

[ExCo / Audit Committee]
        │ quarterly
        ▼
[CISO]
        │
        ▼
[GRC Manager] ── operates platform
        │
        ├── [Control owners across functions]
        ├── [Internal Audit]
        └── [External Auditors] ← evidence export
```

## 6. Pitfalls and Anti-Patterns
The platform is not the program. Common failure modes:

**Set-and-forget.** Platform configured at go-live, then ignored. Drift accumulates; alerts ignored. Cure: governance cadence with named accountability.

**Over-trust automation.** A "green" platform does not mean compliance. Automated tests check what they are configured to check; gaps in coverage are silent. Cure: regular review of test coverage, not just test pass rates.

**Tool sprawl.** CCM platform plus GRC platform plus questionnaire platform plus audit tool — none integrated. Cure: pick the platform that consolidates these for our scope, accept some compromise.

**False precision.** Reporting 99.4% control compliance suggests precision that the underlying tests do not deliver. Cure: report ranges with caveats; pair with qualitative narrative.

**Implementation overrun.** Six-month rollout becomes 18 months because of integration complexity. Cure: phased scope; deliver value at each phase; don't wait for perfect.

**Ignoring drift alerts.** Alert volume overwhelms owners; alerts ignored. Cure: tune thresholds; aggregate; route to fewer owners with clear SLA.

**Vendor lock-in.** Switching CCM platforms is painful — control mappings, evidence history, integration code. Cure: ensure data portability; document the configuration.

## 7. Three Use Cases

**Use Case 1: Quarterly ISO 27001 Internal Audit.**
Internal Audit selects 30 controls to test. Pre-CCM: 2 weeks of evidence gathering across teams. Post-CCM: GRC manager exports current evidence from platform in 30 minutes; auditors verify automation and sample for false positives. Cycle time for IA: cut from 3 weeks to 5 days. Findings rate stable; rework reduced.

**Use Case 2: Real-Time Drift on MFA Coverage.**
A new SaaS app onboarded by Marketing creates 20 user accounts without SCIM provisioning; MFA coverage drops from 100% to 96% by end-of-day. CCM platform alerts GRC at next morning's review. Ticket auto-created; IAM team enforces SCIM and MFA within 24 hours; coverage restored. Without CCM: would have surfaced at annual audit, potentially as a finding.

**Use Case 3: Customer SIG Lite at 24 Hours.**
Inbound SIG Lite from a fleet customer. GRC manager pulls current evidence from CCM platform — answers are pre-populated from automated test results plus library narrative; verification takes 1 hour rather than days. Delivered at 24 hours. Customer security team impressed at speed plus quality.

## Related Topics
- Theme 11 — CAIQ, SIG Lite, HECVAT, Saudi-bank questionnaire libraries
- Theme 11 — ISO 27001, NCA ECC, SOC 2, SAMA CSF audit prep
- Theme 10 — Internal audit program
- IT — Architecture and cloud strategy

## Sources
- Drata / Vanta / Secureframe product documentation
- Gartner Continuous Controls Monitoring research
- ISO/IEC 27001:2022
- KSA NCA ECC framework

## Audiences
- Primary: CISO, GRC Manager, Internal Audit
- Secondary: Control owners (Cloud, IAM, IT Ops, HR, Procurement)
- Tertiary: External Auditors, ExCo, Audit Committee
