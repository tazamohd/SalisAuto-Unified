# PDPL Data Subject Request Audit Prep — SalisAuto / SLIS-GMS

## Executive Summary

Saudi Arabia's Personal Data Protection Law (PDPL) grants data subjects rights including access, correction, deletion, withdrawal of consent, restriction, and objection. The regulator (SDAIA) has signaled increasing willingness to audit controllers' fulfillment of these rights. This playbook prepares SalisAuto/SLIS-GMS for a focused regulator audit of data subject request (DSR) handling: process maturity, statutory timelines, evidence trails, identity verification rigor, and exception handling. Strong DSR operations are also reputational and trust assets — well-handled DSRs reduce complaint volume and regulator engagement. Current state: DSR process implemented Q3 2025, median fulfillment time 14 calendar days against 30-day statutory window. Target: audit-ready posture by Q3 2026.

## Table of Contents

1. PDPL Rights and Statutory Framework
2. DSR Operations Process
3. Evidence and Audit Trail
4. Identity Verification and Exception Handling
5. Regulator Audit Preparation
6. Metrics and Continuous Improvement
7. Use Cases

## 1. PDPL Rights and Statutory Framework

PDPL grants the following data subject rights:

| Right | Description | Statutory Window |
|---|---|---|
| Be informed | Receive privacy notice at collection | At collection |
| Access | Obtain copy of personal data | 30 days |
| Correct | Have inaccurate data corrected | 30 days |
| Destroy | Have data destroyed where permitted | 30 days |
| Withdraw consent | Withdraw consent at any time | Effective immediately |
| Restrict | Restrict certain processing | 30 days |
| Object | Object to certain processing | 30 days |
| Transfer | Receive data in structured format | 30 days |

The 30-day window may be extended once for an additional 30 days for complex requests with notification to the data subject. Refusals must be justified in writing and may be appealed to SDAIA.

SalisAuto acts as controller for: customer accounts, B2B user accounts, vehicle inspection data linked to identified individuals, garage staff data (where SalisAuto is the controller and not merely processor), driver app users.

SalisAuto acts as processor for: certain OEM-instructed processing, certain B2B-customer-instructed processing.

The DSR process distinguishes controller and processor roles. Where SalisAuto is a processor, DSRs are routed to the controller; documented intake and routing forms the evidence.

## 2. DSR Operations Process

The DSR process follows a documented end-to-end workflow:

```
   Channel: web form | email | NAFATH portal | written
        |
        v
   +-----------+
   | Intake    |  -- Logged in DSR system within 1 business day
   +-----+-----+
         |
         v
   +-----------+
   | Triage    |  -- Categorize, verify identity needed?
   +-----+-----+
         |
         v
   +-----------+
   | Verify    |  -- Identity verification per matrix
   | Identity  |
   +-----+-----+
         |
         v
   +-----------+
   | Locate    |  -- Find all data across systems
   +-----+-----+
         |
         v
   +-----------+
   | Review    |  -- Apply exceptions, third-party data review
   +-----+-----+
         |
         v
   +-----------+
   | Fulfill   |  -- Deliver response in agreed format
   +-----+-----+
         |
         v
   +-----------+
   | Close     |  -- Log, evidence retention, metrics update
   +-----------+
```

**Intake channels.** Web form, dedicated email (privacy@salisauto), NAFATH-integrated identity flow (under development), written submission. All channels feed the same DSR queue.

**Triage SLA.** All requests acknowledged within 3 business days. Triage classification within 5 business days.

**Locate.** A data map maintained by the DPO function lists all systems holding personal data. Each system has a designated DSR responder trained to extract and format data within SLA.

**Fulfill.** Standard response templates ensure consistency. Where exceptions are applied (e.g., legal hold, third-party data), they are clearly explained and grounded in PDPL provisions.

**Close.** Closure log captures: total time, exceptions applied, customer satisfaction (where surveyed), any escalation.

## 3. Evidence and Audit Trail

Auditable evidence per DSR is mandatory. The DSR file structure:

```
/dsr-records/{year}/{request-id}/
   /01-intake-record/       -- timestamp, channel, raw request
   /02-identity-verification/ -- IDV method, evidence, decision
   /03-triage-decision/     -- categorization, scope memo
   /04-system-extracts/     -- evidence of each system search
   /05-exception-decisions/ -- legal basis for any exception
   /06-response-package/    -- final response delivered
   /07-communications/      -- all related correspondence
   /08-closure-record/      -- timestamps, sign-off
```

Audit trail data points captured for every DSR:

- Request received timestamp (immutable)
- Acknowledgement sent timestamp
- Identity verification completion timestamp
- Each system search query and result timestamp
- Response delivery timestamp
- Closure timestamp
- Responder identities at each step
- Any extension applied (with notification evidence)

Retention: DSR records are retained for 5 years following closure to support regulator audit and complaint response.

## 4. Identity Verification and Exception Handling

Identity verification (IDV) protects against unauthorized disclosure. The IDV matrix:

| Request Type | Identity Risk | IDV Requirement |
|---|---|---|
| Information request only | Low | Account auth + email confirm |
| Data access copy | Medium | Account auth + secondary factor |
| Sensitive data access | High | NAFATH or in-person + ID document |
| Destruction request | High | Same as sensitive access |
| Third-party requestor | Special | Power of attorney + IDV both parties |
| Minor's data | Special | Parental authority evidence |

IDV failures are logged. Repeated IDV failures from the same account are flagged for security review (potential account takeover attempt).

**Exception handling.** PDPL permits limited exceptions, including:

- Conflict with another data subject's rights (third-party data)
- Legal hold or regulatory retention obligation
- Disproportionate effort (narrowly construed; documented)
- Manifestly unfounded or excessive requests
- National security or public interest grounds (rare)

Every exception requires DPO review and written justification. Exception decisions are documented in the request file with citation to the specific PDPL provision.

## 5. Regulator Audit Preparation

In the event of a SDAIA audit of DSR practice, the following preparations are in place:

**Audit-ready bundle.** Within 5 business days of audit notice, the DSR team produces:

```
+----------------------------------------------+
| DSR Audit Bundle                             |
+----------------------------------------------+
| 1. DSR Policy and Procedure                  |
| 2. Roles and accountability charter          |
| 3. Data map (current version)                |
| 4. Statistical summary (last 24 months)      |
|    - Volume by type                          |
|    - Median and 95th percentile timing       |
|    - Exception rates                         |
| 5. Selected case files (regulator's choice)  |
| 6. Identity verification policy and matrix   |
| 7. Training records for DSR responders       |
| 8. Audit logs from DSR system                |
| 9. Complaint register and resolutions        |
| 10. Continuous improvement evidence          |
+----------------------------------------------+
```

**Sample case quality.** The regulator typically samples 10-20 cases. Each case file must demonstrate complete evidence per Section 3. Internal quality audits sample 5% of DSRs quarterly to confirm file completeness.

**Staff readiness.** DSR responders trained annually on PDPL provisions and SalisAuto procedure. Training records retained.

**System reliability.** DSR system audit logs are tamper-evident, with periodic verification.

## 6. Metrics and Continuous Improvement

DSR metrics reported monthly to DPO and quarterly to Risk Committee:

| Metric | Q1 2026 | Target |
|---|---|---|
| Median fulfillment time | 14 days | <21 days |
| 95th percentile fulfillment | 27 days | <30 days |
| On-time rate | 98.2% | >99% |
| Extension rate | 4.1% | <5% |
| Refusal rate | 1.8% | Documented per case |
| Complaints received | 2 | <5 per quarter |
| Repeat requests (same subject) | 6 | Monitor |

Continuous improvement loop:

- Monthly DSR ops review: trends, friction points, system issues.
- Quarterly DPO review with Risk Committee.
- Annual end-to-end DSR process audit.
- Root cause analysis on any missed deadline or complaint.

## 7. Use Cases

**Use Case A — Routine Access Request.** B2B garage staff user requests access to all personal data held. Identity verified via NAFATH-linked auth. Systems searched: account system, login logs, support ticket system, communications archive. Response delivered in 9 days, machine-readable JSON plus human-readable PDF. Closed with feedback survey. Closure record demonstrates complete process.

**Use Case B — Destruction Request With Legal Hold.** Former customer requests destruction. Account system check confirms no active legal hold. However, ZATCA-related retention obligation (5-year invoice retention) applies to invoicing records. Partial destruction executed: marketing data, optional profile fields, communication preferences destroyed. Invoicing records retained with explanation to data subject citing PDPL exception (legal obligation) and specific retention period.

**Use Case C — Suspected Account Takeover IDV Failure.** Access request submitted with valid account credentials but secondary factor fails three times. Security ops alerted. DSR placed on hold. Account contacted via verified out-of-band channel. Confirmed unauthorized; account secured; DSR ultimately fulfilled to the genuine account holder. Audit log demonstrates IDV gates worked as designed.

## Related Topics

- Theme 11 / Doc 23: PCI DSS v4.0 Audit Prep
- Theme 11 / Doc 24: ISO 27701 Audit Prep
- Theme 10 / Doc 22: Supply Chain Risk Assessment (processor relationships)
- Theme 10 / Doc 25: Risk Metrics Governance

## Sources

- Saudi PDPL and Implementing Regulations
- SDAIA Guidance documents
- ISO 27701:2019 (PIMS)
- SalisAuto DSR Procedure
- DSR System audit logs

## Audiences

- DPO
- Privacy Office
- DSR Response Team
- Legal
- CISO
- Customer Operations Leadership
- Risk Committee
- Internal Audit
