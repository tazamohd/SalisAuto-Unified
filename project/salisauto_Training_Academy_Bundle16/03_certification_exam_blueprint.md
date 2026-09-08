# Certification Exam Blueprint

| | |
|---|---|
| **Audience** | Assessors, trainers, certification candidates, HR leads |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_curriculum_map.md`, `../a/09_Expert_Training/04_certification_assessment.md`, `../d/18_Learning_and_Certification/` |

## Summary

The assessment blueprint: what is tested, how it is weighted, what the scenarios look like, and how results are decided. The design principle is that certification must be failable, because a credential nobody fails certifies nothing.

## Levels

| Level | The claim | Prerequisite |
|---|---|---|
| Foundation | Performs their own role's daily work unaided | Orientation plus one role track |
| Expert | Configures, diagnoses, and teaches within their domain | Foundation, an expert track, four weeks of use |
| Master administrator | Stands up and operates a tenant end to end, including multi-branch | Expert administration track plus a supervised deployment |

## Weighting

| Component | Weight | Form |
|---|---|---|
| Scenario tasks | 60 percent | Perform tasks in a tenant against a written brief, observed or recorded |
| Exception handling | 20 percent | Three failure cases to diagnose and resolve |
| Configuration judgement | 10 percent | Explain the downstream effect of a proposed change |
| Knowledge check | 10 percent | Short written questions on compliance, permissions, retention |

Pass mark: 70 percent overall, with no single component below 50 percent. The component floor exists because a candidate who performs tasks well but cannot handle exceptions is not yet operating unsupervised.

## Scenario blueprint by track

| Track | Representative scenarios |
|---|---|
| Operations | Rebuild a day's schedule after two technicians call in sick; handle a job where approved and performed work diverge; close a job that failed quality control |
| Finance | Correct an invoice rejected at clearance; reconcile a payment recorded twice; run month end and explain each figure |
| Administration | Configure a second branch with its own users and stock; reduce a role that has too much access; recover a tenant setting after a bad change |
| Data and reporting | Build a report answering a question the owner asked in plain language; explain why two dashboards disagree |
| Enablement | Deliver a fifteen-minute onboarding segment to a new starter and answer their questions |

## The five exception cases

Every candidate handles these, regardless of track:

1. An estimate was approved but the technician performed different work. What is the correct sequence, and what must the customer see?
2. An invoice was sent with the wrong tax registration number. Correct it without deleting it.
3. A technician clocked onto the wrong job for three hours. Fix the record so payroll and job costing are both right.
4. A part was received but never put away, so stock is wrong. Reconcile without inventing a movement.
5. A user reports they cannot see a page. Determine whether it is permission, tenancy, or a defect.

These five are chosen because each has a wrong answer that looks right, and the wrong answer damages the audit trail.

## How answers are scored

Assessors record the route, not only the outcome. A candidate who reaches the right result by deleting a record rather than cancelling it has not passed that item, however correct the final state looks. Evidence of the observed steps is retained with the certification record.

## Knowledge check topics

Compliance obligations and what the platform does about them; who may delete what and why cancellation is preferred; retention periods, including the five-year invoice requirement; how tenant isolation works at a level sufficient to answer a customer's question; and where to find the answer when you do not know it.

## Administration

Assessments run on a training tenant where one exists. Where they must run on live data, financial scenarios use clearly marked test records and are reversed afterwards, with the assessor confirming the reversal.

## Resit and renewal

| Rule | Detail |
|---|---|
| Resit | One, after two weeks. A second failure returns the candidate to the track |
| Validity | Two years |
| Renewal | Shorter reassessment covering what has changed since certification |
| Portability | Tied to the individual, not the employer; not revoked on job change |

## Why it is designed to be failable

A certification that everyone passes tells a garage owner nothing about whether their new hire can be trusted with the invoicing. The value of the credential to the holder and to the employer comes entirely from the possibility of failure, which is why the exception component carries a floor and why route matters as much as result.

## Open items

- Confirm whether a digital badge or verifiable credential is issued alongside the certificate `[to confirm]`.
- Confirm training tenant availability, which determines how financial scenarios are assessed `[to confirm]`.
