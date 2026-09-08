# Certification Assessment

| | |
|---|---|
| **Audience** | Trainers, assessors, certification candidates, customer success |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_expert_curriculum_overview.md`, `../../salisauto_Training_Academy_Bundle16/03_certification_exam_blueprint.md`, `../../d/18_Learning_and_Certification/` |

## Summary

Certification exists to make a claim that is worth something: that the holder can run their part of the platform without supervision and recover from the common failure cases. The assessment is therefore scenario-based rather than recall-based, and it is possible to fail it.

## Levels

| Level | Claim | Prerequisite |
|---|---|---|
| Foundation | Can perform their own role's daily work unaided | Orientation plus one role track |
| Expert | Can configure, diagnose, and teach within their domain | Foundation plus an expert track plus four weeks of use |
| Master administrator | Can stand up and operate a tenant end to end, including multi-branch | Expert administration track plus a supervised deployment |

## Assessment structure

| Component | Weight | Form |
|---|---|---|
| Scenario tasks | 60 percent | Perform tasks in a tenant against a written brief, observed or recorded |
| Exception handling | 20 percent | Three failure cases to diagnose and resolve correctly |
| Configuration judgement | 10 percent | Explain the downstream effect of a proposed configuration change |
| Knowledge check | 10 percent | Short written questions on compliance, permissions, and retention |

Pass mark is 70 percent overall with no component below 50 percent. A candidate who scores well on tasks but cannot handle exceptions has not reached expert level, which is why the component floor exists.

## Blueprint by track

| Track | Scenario examples |
|---|---|
| Operations | Rebuild a day's schedule after two technicians call in sick; handle a job where approved and performed work diverge; close a job that failed quality control |
| Finance | Correct an invoice rejected at clearance; reconcile a payment recorded twice; run month end and explain each figure |
| Administration | Configure a second branch with its own users and stock; restrict a role that currently has too much access; restore a tenant setting after a bad change |
| Data and reporting | Build a report answering a question the owner asked in plain language; explain why two dashboards disagree |
| Enablement | Deliver a fifteen-minute onboarding segment to a new starter and answer their questions |

## Exception cases every candidate must handle

1. An estimate was approved but the technician performed a different repair. What is the correct sequence, and what must the customer see?
2. An invoice was sent with the wrong tax registration number. Correct it without deleting it.
3. A technician clocked onto the wrong job for three hours. Fix the record so payroll and job costing are both right.
4. A part was received but never put away, so stock is wrong. Reconcile without inventing a movement.
5. A user reports they cannot see a page. Determine whether it is permission, tenancy, or a defect.

## Scoring and evidence

Assessors record the observed steps, not just the outcome. A candidate who reaches the right result by a route that breaks the audit trail has not passed the item. Evidence is retained with the certification record.

## Resit and renewal

| Rule | Detail |
|---|---|
| Resit | One resit permitted after two weeks; a second failure returns the candidate to the track |
| Validity | Two years |
| Renewal | A shorter reassessment covering changes shipped since certification, rather than the full assessment |
| Revocation | Certification is tied to the individual, not the employer, and is not revoked on job change |

## Administration of the assessment

Assessments run on a training tenant where one exists. Where the assessment must run on live data, financial scenarios are performed on clearly marked test records and reversed afterwards, and the assessor confirms the reversal.

## Open items

- Whether certification is issued by SALIS AUTO alone or jointly with a training partner. `[to confirm]`
- Whether a digital badge or verifiable credential is issued alongside the certificate. `[to confirm]`
- Confirm availability of a dedicated training tenant, which affects how financial scenarios are assessed. `[to confirm]`
