# Residual Risk Acceptance — SalisAuto / SLIS-GMS

## Executive Summary

Residual risk is the risk that remains after all reasonable controls have been applied. The residual risk acceptance process formalizes the decision to accept rather than further treat a residual risk, with explicit owner accountability, time-bounded review, and documented justification. This document defines the acceptance workflow, the authority matrix governing who can accept which residual risks, the documentation discipline required, and the periodic re-affirmation cycle. The objective is to make risk acceptance an active, accountable, evidenced decision — never an implicit drift into accepted exposure. Current portfolio: 47 actively accepted residual risks across SalisAuto/SLIS-GMS, with 11 carrying material exposure (>SAR 250K annualized loss expectation).

## Table of Contents

1. Concepts and Definitions
2. Acceptance Workflow
3. Authority Matrix
4. Documentation Standards
5. Periodic Re-affirmation
6. Risk Owner Responsibilities
7. Use Cases

## 1. Concepts and Definitions

Residual risk = Inherent risk - Risk reduction from controls. Acceptance is one of four risk treatment choices, alongside avoid, transfer, and mitigate. Acceptance is appropriate when:

- The cost of further mitigation exceeds the expected benefit,
- Further mitigation is not feasible within the strategic plan window,
- The risk falls within risk appetite as defined by the Board, or
- Accepting the risk is a deliberate trade-off enabling a higher-priority strategic objective.

Acceptance is not appropriate when: the risk exceeds risk appetite without explicit Board awareness, when controls have not been fully implemented yet (this is "pending" not "accepted"), or when the risk owner lacks authority to accept on behalf of the affected parts of the organization.

```
   Inherent Risk
        |
        v
   +-------------+
   | Controls    |
   | Applied     |
   +------+------+
          |
          v
   Residual Risk
          |
   +------+-------+
   |      |       |
   v      v       v
  Avoid Transfer Mitigate Accept (this doc)
                          |
                          v
                  Acceptance decision
                  with documented
                  rationale and owner
```

## 2. Acceptance Workflow

The acceptance workflow consists of seven steps:

**Step 1 — Identification.** Risk is identified through risk register processes, audit findings, incident reviews, or horizon scans. The risk is captured with inherent and residual scores.

**Step 2 — Treatment options.** Risk owner documents avoid/transfer/mitigate/accept options with cost-benefit. If acceptance is proposed, owner provides rationale.

**Step 3 — Sponsor review.** The functional executive sponsor reviews the proposed acceptance, ensuring (a) the assessment is complete, (b) accept is the appropriate treatment, (c) the owner has authority or escalation is correctly routed.

**Step 4 — Authority routing.** Based on the authority matrix (Section 3), the acceptance is routed to the correct approving authority.

**Step 5 — Approval decision.** Authority either approves (with optional conditions), declines (requiring alternative treatment), or escalates further.

**Step 6 — Documentation.** Approval is recorded in the Risk Acceptance Register with all required fields (Section 4).

**Step 7 — Review schedule.** A review date is set based on the risk's volatility and the acceptance's materiality. Reviews are calendared in the risk management system.

| Step | Owner | SLA |
|---|---|---|
| Identification | Risk owner | Continuous |
| Treatment options | Risk owner | 5 business days |
| Sponsor review | Functional sponsor | 5 business days |
| Authority routing | Risk team | 1 business day |
| Approval decision | Per matrix | 10 business days |
| Documentation | Risk team | 2 business days |
| Review schedule | Risk team | At documentation |

## 3. Authority Matrix

Authority to accept residual risk scales with materiality and category.

| Residual Loss Expectancy (SAR/yr) | Authority |
|---|---|
| < 50K | Risk Owner + Functional Manager |
| 50K - 250K | Department Head |
| 250K - 1M | EXCO Member (relevant function) |
| 1M - 5M | CEO + relevant EXCO members |
| > 5M | Board Audit & Risk Committee |

Additional category-specific overrides:

- **Privacy/PDPL exposure.** Any residual privacy risk with potential data subject impact >1,000 individuals requires DPO sign-off regardless of SAR amount.
- **Cyber risk.** Any residual cyber risk with potential to breach NCA ECC requires CISO sign-off and notification to Risk Committee.
- **Regulatory.** Any acceptance creating non-conformance with regulatory requirement requires Legal sign-off and may not be accepted longer than the period required to achieve conformance.
- **Reputational.** Residual risk with realistic potential for material customer trust impact requires EXCO sign-off regardless of monetary score.

Concentration check: no single risk owner may have aggregate accepted residual exposure exceeding 2x their delegated authority without EXCO review.

## 4. Documentation Standards

Each accepted residual risk requires a Risk Acceptance Record containing:

```
+------------------------------------------------------+
| RAR-2026-031                                         |
+------------------------------------------------------+
| Risk title       | Single-region IaaS dependency    |
| Risk owner       | Head of Infrastructure           |
| Sponsor          | CTO                              |
| Inherent score   | 4.2 (Impact 5, Likelihood 3)     |
| Residual score   | 3.4                              |
| Annual loss exp. | SAR 1.8M                         |
| Treatment chosen | Accept (interim)                 |
| Rationale        | Warm DR build in flight Q2-Q3'26 |
| Compensating ctl | Daily off-region backups, RPO 4h |
| Approved by      | CEO + CTO (EXCO 2026-02-15)     |
| Approval date    | 2026-02-15                       |
| Review date      | 2026-08-15 (6 mo for interim)   |
| Exit trigger     | Warm DR live (target Q3 2026)   |
| Conditions       | Monthly status to Risk Cmte     |
+------------------------------------------------------+
```

Mandatory fields:
- Risk ID and title
- Inherent and residual scores
- Loss expectancy (single point + range)
- Rationale (the *why* of acceptance)
- Compensating controls (the *what mitigates* during acceptance period)
- Approver(s) and approval date
- Review date
- Exit trigger or conditions

Optional but recommended:
- Linked risk register entry
- Linked controls in the controls catalogue
- Linked strategic initiative if acceptance is connected to strategic trade-off

The Risk Acceptance Register is stored in the GRC platform with restricted edit rights and full audit trail. Risk owners can view their own accepted risks; the Risk team and authorized executives have portfolio-level visibility.

## 5. Periodic Re-affirmation

Acceptance is never permanent. Re-affirmation cycles:

| Acceptance Type | Default Review | Maximum Without Re-affirmation |
|---|---|---|
| Interim (with exit trigger) | At trigger or 6 months | 12 months |
| Strategic (trade-off) | Annual | 18 months |
| Within-appetite operational | Annual | 24 months |
| High materiality | Semi-annual | 9 months |

Re-affirmation requires the current risk owner (or successor) to actively confirm: (a) the risk still exists in substantially the same form, (b) compensating controls remain effective, (c) the acceptance rationale remains valid, (d) loss expectancy has not materially changed. If any of these has changed, the acceptance is reopened and routed back through the workflow.

Missed re-affirmation deadlines escalate automatically: 30 days overdue to risk owner manager, 60 days overdue to sponsor, 90 days overdue to Risk Committee.

## 6. Risk Owner Responsibilities

Risk owners carry six explicit responsibilities for each accepted risk:

1. Maintain accurate assessment of the risk including any changes in likelihood, impact, or context.
2. Monitor compensating controls and report degradation immediately.
3. Track exit triggers if the acceptance is interim.
4. Re-affirm at the scheduled review date.
5. Escalate to sponsor if the risk evolves beyond accepted parameters.
6. Document any related incidents and feed lessons back to control adequacy assessment.

Risk owner role is documented in the Risk Owner Charter and confirmed annually. Risk owners receive quarterly summary of their accepted risks, reaffirmation calendar, and any escalations.

## 7. Use Cases

**Use Case A — Single-Region IaaS Acceptance.** A residual risk of SAR 1.8M annualized loss expectancy from single-region cloud dependency is accepted as interim while warm DR is built. CEO + CTO approve at EXCO. Exit trigger: warm DR live. Monthly status to Risk Committee. Successfully exited Q3 2026 when warm DR went live, RAR closed with reference to follow-on residual (now SAR 220K accepted by Head of Infrastructure).

**Use Case B — PDPL Vendor Cross-Border Data Flow.** A residual privacy risk on a specific vendor's cross-border processing of limited customer attributes is accepted with DPO sign-off, conditioned on signed Standard Contractual Clauses and quarterly review of vendor processing logs. Loss expectancy quantified at SAR 180K (regulatory exposure + remediation). Review confirms vendor compliance every 6 months.

**Use Case C — Legacy Inspection Form Workflow.** A residual operational risk on a legacy paper-form workflow used in 12% of inspections is accepted as strategic trade-off pending the planned digital inspection rollout. Loss expectancy is low (SAR 35K), acceptance is by Department Head, with exit trigger of digital rollout completion in those locations. Quarterly status confirms no incidents, rollout proceeds on plan.

## Related Topics

- Theme 10 / Doc 21: Business Continuity Risk
- Theme 10 / Doc 22: Supply Chain Risk Assessment
- Theme 10 / Doc 25: Risk Metrics Governance
- Theme 11 audit playbooks (acceptance evidence in audits)

## Sources

- SalisAuto Enterprise Risk Management Policy
- ISO 31000:2018 Risk Management
- Saudi NCA ECC Domain 1 (Cybersecurity Governance)
- Internal Risk Acceptance Register

## Audiences

- Risk Owners
- Functional Executive Sponsors
- EXCO
- Risk Committee
- Board Audit & Risk Committee
- Internal Audit
- DPO / Legal
