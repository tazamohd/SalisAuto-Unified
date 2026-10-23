# DMAIC for Administrative Processes — Invoicing, Payroll, AP

## Executive Summary

DMAIC (Define, Measure, Analyze, Improve, Control) is a Six Sigma improvement cycle most often applied to manufacturing. SalisAuto's biggest variance-reduction opportunities sit in administrative processes — invoicing, payroll, accounts payable, claims, expense reimbursement — where defect rates of 2-8% directly damage cash conversion and employee satisfaction. This document defines the SLIS-GMS DMAIC standard for transactional admin processes: project charter format, measurement system analysis (MSA) for paperwork, the three classes of admin defect, control plan structure, and the role of process owners post-closure. Eight DMAIC projects in FY2025 reduced administrative defect cost by SAR 6.1M.

## Table of Contents

1. Why DMAIC for Admin
2. Define — Project Charter
3. Measure — MSA for Transactional Processes
4. Analyze — The Three Defect Classes
5. Improve — Pilots, Pokayoke, Standard Work
6. Control — Sustaining the Gains
7. Use Cases
8. Related Topics, Sources, Audiences

## 1. Why DMAIC for Admin

Manufacturing-grade rigor turns admin defect rates from 2-8% into 0.1-0.4% — a Six Sigma improvement of 4 sigma levels. The financial and morale impact is large: rework, late payment penalties, employee disputes, and missed cash deadlines disappear. Unlike kaizen events (best for visible flow problems), DMAIC suits invisible variation problems — where the defect is one decimal point in an invoice or a missed tax field on a vendor master record.

## 2. Define — Project Charter

The charter is one page and signed by sponsor + black belt + process owner.

```
+-------------------------- DMAIC CHARTER ----------------+
| Project: Invoice Defect Reduction                       |
| Sponsor: CFO       Process Owner: AR Manager            |
| Black Belt: ___    Team: AR clerk, sales ops, IT        |
+---------------------------------------------------------+
| Business case: ~3.6% of issued invoices require credit  |
| note within 30 days. Annual rework cost SAR 4.2M.       |
|                                                         |
| Problem statement: Invoice defect rate 3.6% vs target   |
| 0.5%. CSAT impact verified.                             |
|                                                         |
| Scope: B2B invoices only; in-scope SLIS-GMS billing     |
| stack; out-of-scope cash sales and intercompany.        |
|                                                         |
| Goal: ≤ 0.5% defect rate within 4 months.               |
| Metric: Credit-note ratio (signed monthly).             |
+---------------------------------------------------------+
```

Without a sponsor-signed charter the project does not begin.

## 3. Measure — MSA for Transactional Processes

The MSA question for admin: "Can two clerks reviewing the same invoice classify defect type the same way?" Attribute MSA (Cohen's Kappa) > 0.7 is the minimum bar before measurement is trusted.

Steps:
1. Build operational definitions for each defect type.
2. Have 3 evaluators score 30 sample invoices independently.
3. Calculate inter-rater agreement.
4. If Kappa < 0.7, refine definitions, retrain, re-test.
5. Then begin baseline measurement.

Most admin DMAIC projects discover that 30% of "defects" are definitional disagreements. Closing this before measuring saves weeks of re-work.

## 4. Analyze — The Three Defect Classes

Admin defects fall into three classes — each calls for different countermeasures:

| Class | Cause | Countermeasure |
|-------|-------|----------------|
| Knowledge | Clerk didn't know the rule | Training, job aid |
| Attention | Clerk knew but missed | Pokayoke (system block) |
| System | The rule is impossible to follow | Process redesign |

Knowing the dominant class steers the Improve phase. SLIS-GMS audit data shows admin defects are ~25% knowledge, 55% attention, 20% system. Hence pokayoke (mistake-proofing) is the highest-leverage admin investment.

## 5. Improve — Pilots, Pokayoke, Standard Work

```
Hypothesis -> Small Pilot (1-2 weeks) -> Verify Metric
        |                                       |
        v                                       v
Adjust standard work                Scale-up to full population
        |                                       |
        v                                       v
Train + Update job aids        Lock in via system pokayoke
```

Pokayoke examples:
- AR system blocks invoice issue if VAT number is missing
- Payroll system disallows save if hours exceed roster + 10%
- AP system prevents PO match if quantity tolerance > 5%
- Vendor master form auto-validates CR number against ZATCA registry

Standard work documents (one page) accompany each pokayoke describing the clerk's new workflow.

## 6. Control — Sustaining the Gains

The Control plan converts the improved process to the new normal:

| Element | Detail |
|---------|--------|
| Control chart | Weekly defect rate p-chart |
| Reaction plan | Out-of-control trigger -> RCA in 5 days |
| Owner | Process owner (named individual) |
| Audit cadence | Quarterly self-audit + annual internal audit |
| Training | New-hire onboarding includes pokayoke walkthrough |
| Sunset | Control plan reviewed after 12 months |

Project closure requires three consecutive control-chart months in-spec. Black belt hands over a closure pack to the process owner.

## Use Cases

**UC-1 — Invoice Defect DMAIC.** Reduced credit-note ratio from 3.6% to 0.4% in 14 weeks. Pokayoke: VAT, customer master, item master validations. Annual saving SAR 4.0M.

**UC-2 — Payroll Variance DMAIC.** Reduced "payroll dispute tickets" from 38 per month to 4. Root cause: overtime classification ambiguity in HR system. Improvement: drop-down enforcement + clerk training. Recovered HR analyst time = 0.6 FTE.

**UC-3 — AP Aging DMAIC.** Reduced > 60-day AP balance from 12% to 2.8% of AP value. Root cause: invoice routing rules. Improvement: bot-driven routing on receipt. Saved SAR 280K early-pay discount captured.

## Related Topics

- `theme_14_process_excellence/23_a3_problem_solving.md`
- `theme_14_process_excellence/25_lean_six_sigma_certification.md`
- `theme_11_audit_compliance_playbooks/admin_controls_baseline.md`

## Sources

- Pyzdek, "The Six Sigma Handbook" 5th ed.
- George, "Lean Six Sigma for Service"
- AIAG MSA Reference Manual 4th ed. (attribute studies)
- SalisAuto OpEx Standard SLIS-GMS-OPS-024

## Audiences

CFO, Controller, AP/AR Managers, HR Operations, Black Belts, Process Owners, Internal Audit, IT (for pokayoke implementation).
