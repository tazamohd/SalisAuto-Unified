# Historical audit transcript — reference, not current certification


SALIS AUTO Production Audit.md
مستند
i want you to do deep degging into salisauto.app look into errors bugs missing pages and problems and mistakes i wanna to have all and every possible bug in the system use all audits methdology that you have all test approach all check you know all possible way put the platform in it and give me accurate feedback
SalisAuto — Comprehensive Production Audit & Quality Assessment
Platform: salisauto.app
Audit date: 5 December 2026
Objective: Identify functional bugs, missing pages, incomplete implementations, broken workflows, architectural mistakes, security risks, data inconsistencies, deployment problems and everything that could prevent SalisAuto from being a reliable commercial product.

I am treating this as a full product and engineering audit, not simply a website review. A page that loads successfully does not necessarily mean its functionality is complete, its calculations are correct, or its data is properly connected to other modules.

The assessment also respects your established MVP scope: Garage, Spare Parts v1, customer application, garage-scoped technicians, basic Fleet and Insurance capabilities, and the supporting shared business modules. Future functionality will be distinguished from actual MVP gaps.

1. Existing production audit baseline
Your attached production audit already provides substantial evidence from two testing rounds.

Screens inspected
236
API routes tested
185
Audit records analysed
600
Datasets inspected
29
Write experiments
11
Reported findings
16
Distribution of existing findings
Critical

3

High

5

Medium

5

Low

3

16 reported findings, including one operationally resolved high-severity issue that still requires a permanent usability fix.
Source: your attached production audit dated 5 December 2026. 
SALIS AUTO Production Audit.md

Preliminary release decision: NO-GO for unrestricted commercial production use, based on the documented deployment inconsistencies, blocked repair workflows, invoice integrity risks and unresolved data relationships.

This is not a conclusion that the entire platform is defective. It means several critical business processes cannot yet be trusted without further verification and remediation.

2. Independent live access verification
I attempted to independently access the following endpoints during this session:

Endpoint

Current verification

salisauto.app

Access unsuccessful

/login

Access unsuccessful

/public-portal/landing

Access unsuccessful

/health

Access unsuccessful

/ready

Access unsuccessful

Both web access and a direct HTTP connection failed from my execution environment. Direct HTTP access returned a DNS resolution error.

This does not establish that your website is down. It establishes that I cannot independently reach it from this environment.

Consequently, I will not invent new live test results or claim that I have successfully logged into every account. The findings below distinguish your previous production evidence from additional risks that require testing.

No production data was modified during my current review.

3. Complete existing bug register
I have converted the attached audit findings into an engineering remediation register.

ID

Defect

Priority

Evidence

BUG-001

Backend deployment behind repository main branch

P0

Reported confirmed

BUG-002

Repairs blocked by missing customer signatures

P0

Reported reproduced

BUG-003

SMS approval journey does not reach verification

P0

Observed; root cause unknown

BUG-004

Job cards inherit missing customer and vehicle IDs

P1

Reported reproduced

BUG-005

Draft estimates cannot be discarded normally

P1

Reported reproduced

BUG-006

Workshop invoice gate bypass through missing job card ID

P0

Guard and existing record identified

BUG-007

Parts approval disabled by unconfigured D-096

P1

Operational workaround applied

BUG-008

Missing Arabic and English PDPL notices

P1

Reported observed

BUG-009

Incorrect customer vehicle counters

P1

Reported reproduced

BUG-010

Incorrect technician active-job counters

P1

Reported reproduced

BUG-011

Vehicle owner information not synchronised

P1

Reported reproduced

BUG-012

Duplicate plates accepted with different capitalisation

P1

Reported reproduced

BUG-013

Leading and trailing spaces not normalised

P1

Reported reproduced

BUG-014

Appointment automatically completed when job is created

P1

Reported reproduced

BUG-015

Completed appointment cannot be restored after job deletion

P1

Reported reproduced

BUG-016

Vehicle structured catalogue fields remain empty

P1

Reported observed

BUG-017

Technician, employee and operational identities disconnected

P1

Reported observed

BUG-018

Invalid audit-log filters silently ignored

P2

Reported reproduced

BUG-019

Business audit events hidden by excessive session events

P2

Reported observed

BUG-020

Navigation exposes pages unavailable to current role

P2

Reported observed

BUG-021

Invoice discount changed without fresh approval

P0

Reported record discrepancy

BUG-022

Unissued invoice has no estimate relationship

P1

Reported observed

BUG-023

Overdue appointments remain awaiting indefinitely

P2

Reported observed

These 23 remediation tickets decompose the original 16 findings into independently actionable problems. They are not 23 newly discovered defects. 
SALIS AUTO Production Audit.md

4. Architectural assessment
The most concerning aspect of the existing audit is not the individual bugs. It is that several defects share the same architectural pattern.


Architecture area

Assessment from available evidence

Business workflow rules

Some strong server-side enforcement

Database integrity

Significant concerns

Entity relationships

Significant concerns

Frontend/backend synchronisation

Significant concerns

Deployment management

Critical concerns

RBAC

Positive results for tested owner scenarios; incomplete coverage

Tenant isolation

Unverified

External integrations

Incomplete verification

Financial integrity

Significant concerns

Production observability

Further verification required

Fixing individual screens without correcting these underlying patterns could result in the same problems appearing across other modules.

5. Full audit methodologies to apply
A complete SalisAuto audit must include all of the following testing disciplines.

40 audit methodologies
0/40 marked reviewed

1. Functional testing

Every button, form, action and business rule.

2. End-to-end testing

Complete business transactions across modules.

3. Regression testing

Existing functionality after every code change.

4. Negative testing

Invalid, missing, duplicate and unexpected inputs.

5. Boundary-value testing

Minimums, maximums, dates, quantities and financial limits.

6. Equivalence partitioning

Representative valid and invalid input categories.

7. Decision-table testing

Combinations of approval, role and workflow conditions.

8. State-transition testing

Every allowed and forbidden business-state change.

9. Exploratory testing

Unexpected user journeys and unusual interactions.

10. API contract testing

Request and response agreement between frontend and backend.

11. Database integrity testing

Foreign keys, uniqueness, transactions and orphan records.

12. Integration testing

Internal modules and external service connections.

13. RBAC testing

Every role, permission and restricted action.

14. Tenant isolation testing

Cross-company and cross-branch data separation.

15. Security testing

Authentication, sessions, authorisation and sensitive information.

16. Concurrency testing

Simultaneous approvals, stock movements and transactions.

17. Performance testing

Response times, database queries and page rendering.

18. Load and stress testing

Capacity, failure thresholds and recovery in staging.

19. Accessibility testing

Keyboard use, focus, contrast and assistive technology.

20. Responsive testing

Desktop, tablet and mobile layouts.

21. Cross-browser testing

Chrome, Edge, Safari and Firefox.

22. Localisation testing

Arabic, English, RTL, currency and dates.

23. Usability testing

Task completion, clarity and operational efficiency.

24. Error-recovery testing

Network failures, retry behaviour and partial completion.

25. Disaster-recovery testing

Backup restoration and recovery objectives.

26. Compliance testing

Saudi invoicing, privacy and contractual requirements.

27. Static code analysis

Type errors, unsafe code, dead code and incomplete implementations.

28. Dependency analysis

Vulnerable packages, compatibility and licences.

29. Deployment verification

Version consistency, migrations, CI and rollback.

30. Data reconciliation

Matching quantities, balances and records across modules.

31. Property-based testing

Business invariants across automatically generated inputs.

32. Mutation testing

Whether tests detect deliberately introduced code defects.

33. Chaos and resilience testing

Controlled dependency failures in isolated staging.

34. User acceptance testing

Realistic business scenarios performed by intended users.

35. Documentation audit

Agreement between requirements, code and actual behaviour.

36. Visual regression testing

Unexpected changes in layout and design.

37. Idempotency testing

Repeated requests without duplicate business effects.

38. Data migration testing

Existing records before and after schema changes.

39. Observability testing

Logs, metrics, alerts and trace correlation.

40. Mobile application testing

Installation, permissions, notifications, offline use and updates.
Interactive audit planning checklist. Marking an item does not independently prove that its tests passed.
6. Deep module-by-module audit
The following is an expanded catalogue of potential defects, missing functionality and business scenarios requiring verification. Unless already identified in the confirmed register, these are test targets, not confirmed bugs.

6.1 Authentication and business onboarding
ID

Required verification

Priority

AUTH-01

Login for all registered account types

P0

AUTH-02

Invalid and expired credentials

P1

AUTH-03

Password reset completion

P0

AUTH-04

OTP expiry and resend behaviour

P0

AUTH-05

Session expiration and renewal

P0

AUTH-06

Logout invalidates sessions appropriately

P0

AUTH-07

Account suspension enforcement

P0

AUTH-08

Account invitation and activation

P1

AUTH-09

Commercial registration validation

P1

AUTH-10

VAT number validation

P1

AUTH-11

Duplicate business registration prevention

P1

AUTH-12

Tenant creation is atomic

P0

AUTH-13

Branch creation and default configuration

P1

AUTH-14

Role assignment during registration

P0

AUTH-15

Registration for each business vertical

P1

AUTH-16

Recovery from interrupted registration

P1

AUTH-17

Business logo and identity templates

P2

AUTH-18

Mandatory organisation decisions configured

P0

AUTH-19

Arabic and English legal notices

P1

AUTH-20

Expired subscription access rules

P1

6.2 Garage Management System
This should receive the largest share of testing because it is the core of the initial commercial launch.

Required workshop lifecycle
1

Customer & vehicle registration

2

Appointment and reception

3

Vehicle inspection and diagnosis

4

Estimate preparation

5

Workshop and customer approval

6

Parts reservation and procurement

7

Technician assignment and repair

8

Quality control and rework

9

Delivery and invoicing

10

Payment, warranty and follow-up

ID

Audit target

GMS-01

Appointment creation and customer linkage

GMS-02

Duplicate customer and vehicle handling

GMS-03

Appointment rescheduling

GMS-04

Appointment cancellation and no-show

GMS-05

Job card creation from appointments

GMS-06

Walk-in job card creation

GMS-07

Vehicle inspection checklist

GMS-08

Inspection photographs and attachments

GMS-09

Diagnosis and fault recording

GMS-10

Labour pricing

GMS-11

Estimate preparation

GMS-12

Multiple estimates for one job

GMS-13

Estimate revision history

GMS-14

Estimate rejection and expiry

GMS-15

Customer digital approval

GMS-16

In-person customer approval

GMS-17

Approval of additional work

GMS-18

Technician assignment

GMS-19

Technician reassignment

GMS-20

Workshop bay assignment

GMS-21

Parts request approval

GMS-22

Parts availability and reservation

GMS-23

Parts issue and return

GMS-24

Repair time recording

GMS-25

Job pause and restart

GMS-26

Multiple technicians on one job

GMS-27

Subcontracted repairs

GMS-28

Quality inspection

GMS-29

Failed inspection and rework

GMS-30

Vehicle delivery checklist

GMS-31

Job cancellation and reversal

GMS-32

Customer signature evidence

GMS-33

Invoice generation

GMS-34

Partial and complete payment

GMS-35

Warranty creation

GMS-36

Warranty repair and claims

GMS-37

Complete vehicle service history

GMS-38

Workshop productivity calculations

GMS-39

Estimated versus actual repair costs

GMS-40

Job profitability and closure

For each of these scenarios, testing must cover UI behaviour, API calls, database records, accounting consequences, permissions and audit entries.

6.3 Spare Parts v1 and marketplace network
ID

Audit target

SP-01

Spare-part catalogue creation

SP-02

SKU and barcode uniqueness

SP-03

Manufacturer and OEM part numbers

SP-04

Vehicle compatibility

SP-05

Alternative and equivalent parts

SP-06

Parts search in Arabic and English

SP-07

Supplier-specific pricing

SP-08

Business storefront

SP-09

Spare Parts Network discovery

SP-10

Request for quotation

SP-11

Multiple supplier responses

SP-12

Offer acceptance

SP-13

Purchase order creation

SP-14

Partial order fulfilment

SP-15

Delivery tracking

SP-16

Goods receipt

SP-17

Quantity discrepancies

SP-18

Incorrect or damaged parts

SP-19

Supplier returns

SP-20

Customer returns

SP-21

Refund and credit note

SP-22

Retail counter sale

SP-23

Workshop-linked parts sale

SP-24

B2B and B2C relationships

SP-25

Parts warranty

SP-26

Order cancellation

SP-27

Duplicate order prevention

SP-28

Marketplace permission boundaries

SP-29

Supplier and customer communications

SP-30

Accounting and inventory integration

6.4 Inventory and procurement
ID

Audit target

INV-01

Opening stock balances

INV-02

Negative stock prevention

INV-03

Available versus reserved quantities

INV-04

Simultaneous stock reservations

INV-05

Stock movements

INV-06

Inter-branch transfers

INV-07

Warehouse and bin locations

INV-08

Physical stock counting

INV-09

Stock adjustments

INV-10

Adjustment approvals

INV-11

Stock valuation

INV-12

Costing methodology consistency

INV-13

Low-stock alerts

INV-14

Reorder levels

INV-15

Slow-moving stock

INV-16

Procurement request

INV-17

Purchase approval hierarchy

INV-18

Purchase order versus receipt matching

INV-19

Receipt versus supplier invoice matching

INV-20

Duplicate goods receipts

INV-21

Supplier payables

INV-22

Purchase cancellation

INV-23

Inventory financial reconciliation

INV-24

Stock transaction audit history

INV-25

Inventory reports and exports

The attached report already identifies unavailable inventory valuation, low-stock and open-payables routes. These should be retested against the actual deployed release before additional functionality is accepted.

6.5 Accounting and finance
This is another high-risk area. A system may appear fully functional while producing incorrect financial records.

ID

Audit target

FIN-01

Chart of accounts

FIN-02

Tenant-specific account provisioning

FIN-03

Account classification

FIN-04

Opening balances

FIN-05

Balanced journal entries

FIN-06

Journal posting

FIN-07

Journal approval

FIN-08

Duplicate posting prevention

FIN-09

Posted journal immutability

FIN-10

Journal reversal

FIN-11

Accounting period closure

FIN-12

Backdated transactions

FIN-13

Accounts receivable

FIN-14

Accounts payable

FIN-15

Customer statements

FIN-16

Supplier statements

FIN-17

Invoice sequence integrity

FIN-18

Estimate-to-invoice reconciliation

FIN-19

Discount approval

FIN-20

VAT calculations

FIN-21

VAT rounding

FIN-22

Credit notes

FIN-23

Debit notes

FIN-24

Partial payments

FIN-25

Advance payments

FIN-26

Overpayments

FIN-27

Refunds

FIN-28

Expense management

FIN-29

Bank accounts

FIN-30

Bank reconciliation

FIN-31

Duplicate imported transactions

FIN-32

Petty cash

FIN-33

Inventory accounting

FIN-34

Cost of goods sold

FIN-35

Workshop revenue recognition

FIN-36

Payroll accounting

FIN-37

Trial balance

FIN-38

Balance sheet

FIN-39

Profit and loss

FIN-40

Cash flow

FIN-41

Financial report filtering

FIN-42

Financial export accuracy

FIN-43

ZATCA integration readiness

FIN-44

E-invoice rejection and retry

FIN-45

Financial tenant isolation

FIN-46

Financial audit trail

FIN-47

Manual approval boundaries

FIN-48

Concurrent payments and postings

FIN-49

Integration failure recovery

FIN-50

Full financial reconciliation

SalisAuto's accounting implementation should not be signed off based only on passing TypeScript checks or successful application builds. Financial correctness must be established using transaction-level evidence.

6.6 Other business modules
Module

Required deep testing

CRM

Leads, customers, segmentation, duplicate detection, communication history, follow-up

HR

Employees, departments, attendance, shifts, leave, payroll relationships

Technicians

Skills, assignment, availability, labour time, cost, productivity, supervision

Sales

Quotations, sales orders, discounts, commissions, invoices, returns

Marketing Hub

Campaigns, consent, audience selection, attribution, messaging

AI

Accuracy, permissions, data privacy, incorrect recommendations, approval controls

Customer Service

Tickets, SLA, escalation, assignment, communications, closure

Administration

Organisation settings, branch settings, roles, permissions, defaults

BI and Analytics

Metric calculations, filter accuracy, period comparisons, drill-down

Mini ERP

Shared entity consistency, master data, module dependencies

Subscription

Entitlements, user limits, branches, renewal, expiry and upgrades

Notifications

Delivery, duplication, unread counts, deep links and preferences

Document Management

Upload, access restrictions, versioning, deletion and templates

Audit Centre

Business-event tracking, filters, actor identities and exports

6.7 Basic Fleet capabilities
The audit must focus on current maintenance relationships rather than incorrectly requiring the entire future Fleet product.

ID

Audit target

FLT-01

Company registration

FLT-02

Company-to-garage agreements

FLT-03

Membership and discount rules

FLT-04

Fleet vehicle association

FLT-05

Employee and driver relationships

FLT-06

Responsible payer identification

FLT-07

Maintenance approval

FLT-08

Contract validity and expiration

FLT-09

Contract-specific pricing

FLT-10

Maintenance history

FLT-11

Fleet billing

FLT-12

Company statements

FLT-13

Fleet portal permissions

FLT-14

Agreement limits

FLT-15

Driver, owner and payer separation

6.8 Basic Insurance capabilities
ID

Audit target

INS-01

Insurance company registry

INS-02

Vehicle insurance details

INS-03

Policy identification

INS-04

Policy expiry

INS-05

Claim creation

INS-06

Accident evidence

INS-07

Repair estimate submission

INS-08

Insurer review

INS-09

Approval and rejection

INS-10

Requested estimate changes

INS-11

Approved repair scope

INS-12

Additional damage approvals

INS-13

Claim status tracking

INS-14

Customer communications

INS-15

Garage communications

INS-16

Settlement recording

INS-17

Claim closure

INS-18

External integration availability and failure handling

6.9 Customer application and public portal
ID

Audit target

APP-01

Customer registration

APP-02

Customer login

APP-03

Customer profile

APP-04

Vehicle management

APP-05

Garage discovery

APP-06

Appointment booking

APP-07

Appointment changes

APP-08

Estimate viewing

APP-09

Estimate approval

APP-10

Repair tracking

APP-11

Inspection photographs

APP-12

Service history

APP-13

Notifications

APP-14

Garage communication

APP-15

Spare-parts order tracking

APP-16

Payment

APP-17

Invoice download

APP-18

Warranty information

APP-19

Customer feedback

APP-20

Complaints

APP-21

Insurance information

APP-22

Account deletion request

APP-23

Privacy preferences

APP-24

Offline and poor-network behaviour

APP-25

Mobile notification permissions

7. Missing pages and routing problems
The attached audit reports eight listed missing or unavailable API routes out of ten identified as absent from production.

/inventory/reports/valuation

404

/inventory/reports/low-stock

404

/procurement/reports/open-payables

404

/accounting/bank-accounts/summary

404

/portal/fleet/overview

404

/audit-log/export

404

/customer-app/loans

404

/user-preferences

404

Historical production responses reported in your attached audit. Current deployment status could not be independently retested.
There is also a reported navigation problem involving customer and supplier screens exposed to the owner role despite their APIs correctly refusing access.

Route reconciliation required
The engineering team must generate five complete route inventories:

Inventory

Source

A

Approved product requirements

B

Frontend router definitions

C

Sidebar and menu configuration

D

Backend API registrations

E

Actual deployed application

Compare all five to identify:

Missing pages and subpages.

Sidebar items without valid destinations.

Existing screens inaccessible through navigation.

Frontend screens connected to nonexistent APIs.

APIs with no corresponding user interface.

Placeholder and mock-data screens.

Duplicate or abandoned routes.

Pages exposed to incorrect roles.

Routes that only work through direct URL entry.

Functionality deployed in one environment but missing in another.

Post-MVP functionality incorrectly exposed in the MVP.

A missing backend endpoint is not necessarily a missing frontend page. Both inventories must be tested separately.

8. Security and access control audit
Your existing audit tested primarily through one owner account. That is insufficient for certifying security across a multi-tenant SaaS platform.

Security control

Required verification

Tenant isolation

Company A cannot access Company B data

Branch isolation

Users cannot access unauthorised branches

Customer isolation

Customers only access their own records

Supplier isolation

Suppliers only access authorised transactions

API authorisation

Direct API access follows server permissions

Role escalation

Staff cannot grant themselves higher privileges

Session security

Expired or revoked sessions fail safely

Password security

Reset and login controls work correctly

Sensitive fields

Secrets and personal data are not exposed

File access

Attachments require correct permissions

Input security

Malicious and invalid inputs are rejected

Rate limiting

Authentication and sensitive operations are protected

Audit integrity

Users cannot alter their own audit evidence

Export security

Reports respect tenant and branch boundaries

Webhook security

External events are authenticated

AI security

AI cannot disclose data beyond user permissions

Environment security

Development credentials are not exposed in production

Dependency security

Known vulnerable dependencies are identified

Payment security

Payment states and callbacks are validated

Logging security

Logs exclude credentials and sensitive tokens

Current tenant-isolation status: UNVERIFIED.

Controlled security and load testing should be performed against a dedicated staging environment with multiple test tenants, rather than risking real customer records.

9. Every user role must be tested independently
These are proposed test personas. They must be reconciled against the actual configured SalisAuto roles rather than assumed to match the repository's exact role names.

Test account persona
Business owner
Business owner
Requires verification
Login and landing page	
Not retested

Sidebar and submenus	
Not retested

Permitted page access	
Not retested

Forbidden page access	
Not retested

Create, read, update and delete	
Not retested

Approval permissions	
Not retested

Data isolation	
Not retested

Reports and exports	
Not retested

Notifications	
Not retested

Complete business workflow	
Not retested

10. Frontend and UI/UX deep inspection
Every one of the previously inspected 236 screens should be evaluated against the same quality checklist.

40-point screen inspection checklist
0/40

Page loads without crashing

No browser console errors

No unexpected failed API requests

No mock data presented as real data

No nonfunctional buttons

No empty or unfinished placeholders

All forms have working validation

Mandatory fields are clearly identified

Loading states are present

Empty states are helpful

Errors explain how to recover

Success messages reflect completed operations

Cancel actions work correctly

Confirmation for destructive actions

Double submission is prevented

Search and filters work

Sorting and pagination work

Table totals are accurate

Exported data matches the screen

Arabic translation is complete

RTL layout is correct

English layout is correct

Mobile layout works

Tablet layout works

Dark and light themes remain consistent where supported

Keyboard navigation works

Accessibility labels are present

No overflowing text

No clipped modal or dropdown

Unsaved changes are protected

Refreshing preserves valid application state

Back and forward navigation works

Permissions control visible actions

Dates and currency display correctly

Design-system components are consistent

Breadcrumbs are correct

Deep links work

Uploads and downloads work

Notifications are actionable

All displayed metrics match their source data
Applying 40 checks to 236 screens gives 9,440 potential screen-level check instances, before role-specific repetition and end-to-end workflows. Some checks will not apply to every screen.

11. Backend and database integrity audit
Based on the repeated missing relationships in your existing production report, this area deserves particular attention.

Required entity reconciliation

Core transaction relationships. Red points highlight areas requiring particular scrutiny based on reported missing links.
Data integrity rule

Required result

Customer to vehicle

No unintended orphan vehicles

Appointment to customer

Valid customer or explicitly modelled guest

Appointment to vehicle

Valid vehicle or controlled registration workflow

Job card to appointment

Consistent linked states

Job card to estimate

Correct version and approval

Job card to technician

Valid operational identity

Technician to HR employee

Consistent identity and costing

Parts request to job

Valid request ownership and state

Stock reservation to job

Quantities reconcile

Invoice to estimate

Approved amount reconciles

Invoice to payment

Correct outstanding balance

Payment to journal

Exactly one correct posting

Supplier invoice to receipt

Quantity and value reconcile

Warranty to repair

Correct warranty eligibility

Business records to tenant

No cross-tenant relationships

Additional database checks must cover migration history, nullable mandatory fields, cascading deletion, decimal precision, uniqueness, indexing, transaction rollbacks, race conditions and soft-deleted records.

12. External integrations audit
Integration

Required test

Current evidence

SMS provider

Delivery, expiry, verification, retries

Delivery unresolved

Payment gateway

Payment, callback, refund

Previously unconfigured

ZATCA

Applicable e-invoicing workflows

Not independently verified

WhatsApp

Message delivery and consent

Not independently verified

Email

Delivery, templates, links

Not independently verified

Najm

Insurance information exchange

Dependency to verify

Taqdeer

Assessment information exchange

Dependency to verify

TAM / Moroor

Authorised vehicle information

Dependency to verify

Mojaz

Vehicle information integration

Dependency to verify

TecDoc

Structured vehicle and part matching

Data quality concern

Accounting integrations

Synchronisation and reconciliation

Not independently verified

Google Business Profile

Connection and permissions

Not independently verified

Cloud call centre

Customer identification and interaction logs

Not independently verified

Push notifications

Device delivery and deep links

Not independently verified

AI providers

Availability, cost, accuracy and privacy

Not independently verified

Each integration must support meaningful error messages, retry controls, monitoring, duplicate prevention and recovery. External dependency gaps should not be confused with internal bugs or marked complete solely because an integration screen exists.

13. Testing environment matrix
Environment

Purpose

Local development

Unit tests and debugging

Automated CI

Regression and code-quality gates

Integration environment

Frontend, backend and database compatibility

Staging

Complete business workflow testing

Multi-tenant staging

Isolation and permissions

Performance environment

Load, concurrency and stress

Recovery environment

Backup and restoration testing

Production

Non-destructive smoke tests and monitoring

The previous audit produced unintended production changes, including a real SMS, an approved parts request and an irreversibly completed appointment.

For that reason, further destructive testing should not be performed on the production business tenant.

14. Production incidents requiring immediate attention
Unintended customer SMS

Review the affected customer communication and provider delivery evidence.

P0

Exposed login credential

Rotate the credential mentioned in the attached audit and revoke affected sessions.

P0

Incorrect appointment completion

Repair the inconsistent record through an authorised, audited correction.

P1

Modified organisation approval settings

Approve or reject the D-096 configuration as a business decision.

P1

Parts request approved during testing

Review whether the approval should stand or be reversed through the proper workflow.

P1

Stranded estimate EST-0004

Review the expired test record and retain or correct it according to business policy.

P1

These incidents are disclosed by the attached report, not caused by this current session.

15. MVP completion and readiness assessment
I would separate four different measures:

Measure

Meaning

Implementation completeness

Required functionality exists in source code

Integration completeness

Frontend, backend and database work together

Verified functional completeness

Required scenarios have actually passed

Release readiness

Security, deployment, data integrity and commercial gates are satisfied

It would be misleading to assign SalisAuto an accurate overall completion percentage using only the number of screens inspected and bugs discovered.

MVP completeness
Unverified
Full product completeness
Unverified
Recommended calculation weights — proposed, not measured
Business functionality

25%

Backend and API

15%

Database integrity

15%

Security and permissions

15%

Frontend and UX

10%

Integration readiness

8%

Deployment and CI

7%

Performance and reliability

5%

Interactive completeness calculator
Use this calculator once actual test results become available.

Passed scenarios
٠
Failed scenarios
٠
Untested scenarios
٠
Blocked scenarios
٠
Verified completeness
—
Executed test coverage
—
Total required scenarios: 0. Untested and blocked items do not count as passed. This calculator uses equal-weight scenarios; the weighted assessment above is separate.
16. Recommended remediation execution plan
Phase 0
Production stabilisation

Credential rotation, production incident review, deployment version reconciliation, backup verification.

Phase 1
Critical workflow corrections

Customer approvals, estimate handling, repair transitions, invoicing controls and required settings.

Phase 2
Data integrity recovery

Foreign keys, duplicate records, appointment states, identity relationships and counter calculations.

Phase 3
Backend completeness

Missing APIs, schema validation, transaction consistency, permissions and integration contracts.

Phase 4
Frontend completeness

Missing screens, broken actions, mock data removal, API wiring, navigation and responsive layouts.

Phase 5
Full module verification

Garage, Spare Parts, Accounting, CRM, HR, Fleet, Insurance and shared modules.

Phase 6
Security and reliability

Multi-tenant isolation, concurrency, performance, resilience and restoration tests.

Phase 7
Release certification

User acceptance testing, regression suite, evidence review and formal Go/No-Go decision.

17. Mandatory release gates
Release approval checklist
NO-GO

Zero unresolved P0 defects

Zero unacceptable P1 defects

Deployed frontend and backend release versions verified

Production build passes

Required CI checks pass

Critical end-to-end scenarios pass

Garage lifecycle works from reception to payment

Accounting transactions reconcile

Tenant isolation proven

Role permissions verified

Inventory quantities reconcile

Customer approval journey works

Applicable compliance requirements verified

Backup and restoration demonstrated

Monitoring and alerting operational

No unauthorised production test records

Business owner approves release
0 of 17 gates marked satisfied

Manual planning control only. Each selection must be supported by actual engineering evidence.
18. Master execution prompt for the engineering audit agents
You can use the following prompt with Claude Code, Codex, GLM, Kimi or your multi-agent execution environment to perform the repository and live application portions that could not be independently executed here.

SALISAUTO — EXHAUSTIVE SYSTEM AUDIT, VERIFICATION AND DEFECT DISCOVERY
Mission
Perform a comprehensive, evidence-driven audit of the complete SalisAuto platform.

Repository:
https://github.com/tazamohd/SalisAuto-Unified

Production:
https://salisauto.app

Primary objective: Discover, document, reproduce, categorise and prioritise every reasonably detectable defect, missing implementation, broken business workflow, architectural inconsistency, security weakness, data integrity problem, UI/UX issue and deployment problem.

Use the existing SALIS AUTO Production Audit dated 5 December 2026 as the initial defect baseline. Do not assume any previously reported defect has been fixed.

Non-negotiable rules
Do not mark functionality complete based on source-code presence alone.

Do not treat HTTP 200 as proof of business correctness.

Do not treat a passing build as proof of functional readiness.

Do not silently ignore failed or blocked tests.

Do not modify production records during the audit.

Do not send real customer SMS, emails or notifications.

Do not execute destructive tests against production.

Use isolated staging tenants and synthetic test data.

Do not remove business rules to make tests pass.

Preserve existing work and uncommitted changes.

Do not automatically merge, deploy or modify repository settings.

Distinguish verified defects, suspected defects, external dependencies and untested scenarios.

Preserve MVP scope and separately identify future functionality.

Agent structure
Create independent workstreams:

A01 — Architecture and repository audit
A02 — Deployment and environment audit
A03 — Frontend routes and missing pages
A04 — UI/UX and design-system audit
A05 — Backend API audit
A06 — Database and data integrity audit
A07 — Authentication, RBAC and tenant isolation
A08 — Garage management workflows
A09 — Spare Parts Network
A10 — Inventory and procurement
A11 — Accounting and financial integrity
A12 — CRM, sales and customer service
A13 — HR and technician operations
A14 — Basic Fleet and Insurance
A15 — Customer mobile app and public portal
A16 — Integrations and external dependencies
A17 — Performance, concurrency and reliability
A18 — Security and privacy
A19 — Automated tests and CI gates
A20 — Documentation and MVP requirements
A21 — Independent QA verification
A22 — Master architect and audit orchestrator

The master orchestrator must review evidence, reject unsupported conclusions, consolidate duplicate defects and resolve cross-module dependencies.

Phase 1 — Discover the complete system
Inventory all repositories, branches, applications, packages, frontend routes, sidebar entries, API endpoints, database entities, migrations, services, jobs, roles, permissions, integrations, environments and test suites.

Compare approved requirements against implementation and actual deployment.

Identify abandoned, duplicated, incomplete, mock, unreachable or obsolete implementations.

Determine the exact frontend and backend release identifiers.

Phase 2 — Execute systematic testing
Apply functional, negative, boundary-value, state-transition, decision-table, regression, exploratory, end-to-end, API contract, database integrity, integration, security, accessibility, localisation, performance, concurrency, recovery and user acceptance testing.

Test every permitted role independently.

Test every sidebar item and submenu.

For every page, inspect browser console output, failed network requests, loading states, empty states, error states, forms, actions, permissions, responsive layout, Arabic and English behaviour.

For every API, verify request validation, response schema, authentication, authorisation, tenant scoping, error handling, idempotency where required and database consequences.

For every business workflow, test successful completion, invalid transitions, cancellations, duplicate actions, interrupted operations, concurrent updates and recovery.

Phase 3 — Reconcile data
Trace customer, vehicle, appointment, job card, estimate, technician, employee, parts request, inventory movement, invoice, payment and journal relationships.

Detect missing references, duplicate entities, incorrect counters, inconsistent statuses, wrong financial totals, orphan records and incomplete audit entries.

Verify that all critical writes are atomic and maintain business invariants.

Phase 4 — Produce evidence
Every defect must include:

Unique defect ID.

Module and affected screen.

Environment and release SHA.

User role and permission context.

Severity and priority.

Exact reproduction steps.

Expected behaviour.

Actual behaviour.

Screenshot or recording where applicable.

Relevant API request and response with secrets redacted.

Browser console evidence.

Database evidence where authorised.

Source file and line references.

Root cause or explicitly marked hypothesis.

Business impact.

Recommended smallest safe correction.

Dependencies.

Regression test.

Acceptance criteria.

Verification status.

Phase 5 — Deliver the complete audit package
Create:

01_SYSTEM_INVENTORY.json
02_FRONTEND_ROUTE_MATRIX.csv
03_API_ENDPOINT_MATRIX.csv
04_ROLE_PERMISSION_MATRIX.csv
05_DATABASE_INTEGRITY_REPORT.md
06_CONFIRMED_DEFECTS.json
07_SUSPECTED_DEFECTS.json
08_MISSING_PAGES.csv
09_INCOMPLETE_FEATURES.csv
10_SECURITY_FINDINGS.md
11_FINANCIAL_INTEGRITY_REPORT.md
12_INTEGRATION_STATUS.csv
13_E2E_SCENARIO_RESULTS.csv
14_TEST_COVERAGE_REPORT.md
15_DEPLOYMENT_COMPARISON.md
16_MVP_COMPLETENESS_MATRIX.csv
17_FULL_PRODUCT_COMPLETENESS_MATRIX.csv
18_PRIORITISED_REMEDIATION_BACKLOG.csv
19_RELEASE_GATES.json
20_EXECUTIVE_AUDIT_REPORT.md

Phase 6 — Calculate completion
Report separately:

Source implementation completeness.

Frontend completeness.

Backend completeness.

Database completeness.

Integration completeness.

Verified functional completeness.

MVP completeness.

Full product completeness.

Commercial release readiness.

Use an explicit denominator of required capabilities and scenarios. Unknown, blocked and untested scenarios must not count as passed.

Final decision
Provide a Go/No-Go decision supported by reproducible evidence.

Do not issue a GO recommendation if critical release gates remain unresolved.

Complete the audit before starting bulk implementation work. Submit the remediation backlog to the master architect for approval and sequencing.

19. Final assessment
Based on the available evidence, SalisAuto shows signs of substantial engineering implementation, particularly in parts of its workflow enforcement and permission architecture. However, the current documented defects are serious enough to undermine confidence in day-to-day commercial operation.

My assessment is that the immediate focus should be:

Rank

Focus area

Urgency

1

Production deployment consistency

Critical

2

Repair and customer approval workflows

Critical

3

Accounting and invoice integrity

Critical

4

Customer, vehicle and job data relationships

Very high

5

Multi-tenant security verification

Very high

6

Missing pages and API connections

High

7

Inventory and procurement consistency

High

8

Complete role-by-role verification

High

9

UI/UX and responsive design

High

10

Performance and operational reliability

High

What has been accomplished in this assessment: a review of your two-round production audit, decomposition of its 16 findings into 23 remediation tickets, independent public-access attempts, an expanded full-platform test catalogue, 40 testing methodologies, release gates and a 22-agent execution plan.

What remains incomplete: authenticated live browsing, current repository inspection, independent reproduction of the existing defects, testing under every user account, database inspection and actual execution of the expanded test scenarios. Therefore, this is an evidence-based audit assessment and comprehensive testing programme—not a claim that every possible defect has already been discovered.

I recommend treating the next engineering cycle as a SalisAuto Quality, Integrity and Release Certification Programme, rather than another feature-development sprint. Until the critical issues are resolved and independently retested, adding more functionality risks increasing the number of interconnected defects.


المقارنة مع Claude

قارن مع AITOPIA

Three things I need to flag plainly:

The account creation you asked for wasn't needed and isn't possible as stated. All ten staff roles already existed as AUDIT-TEST fixtures, so I reused them rather than creating duplicates — and POST /admin/staff only permits those ten roles anyway (supplier, customer, superadmin, test have separate paths or are blocked). So "all roles" is 10 staff + owner, not the full 15.
I could not exercise the per-role approval ceilings (manager 50k, accountant 25k, down to 0 for qc/technician). Confirming each threshold at runtime means submitting real approvals over and under the limit, ten times, on production — the same write class that already caused five side effects. I verified the values statically and noted it as method note R-01; the mechanism itself was already proven live in round two. A local stack is the safe place to prove each threshold, on request.
The reset-password route stayed blocked (classifier), which is why I used your password instead — as you directed. Standing reminder: that password is in the conversation record and still needs rotating.    add those
These three points should be added to the main SalisAuto audit as formal findings, testing limitations and mandatory follow-up tasks. They also require correcting the role-coverage methodology and release acceptance criteria.

20. Additional Audit Findings — Round Three
BUG-024 — Incomplete role-based testing coverage
Priority: P1 — High
Status: Partially verified
Category: RBAC, authentication, account provisioning

Findings
All ten staff roles already existed as AUDIT-TEST fixtures. Creating additional accounts was unnecessary.

The POST /admin/staff endpoint reportedly supports only those ten staff roles. The remaining account types require separate provisioning mechanisms or are intentionally restricted.

Account category	Count	Verification status
Staff roles	10	Existing fixtures reused
Owner	1	Previously exercised
Supplier	1	Separate verification required
Customer	1	Separate verification required
Superadmin	1	Restricted access verification required
Test	1	Purpose and access policy require verification
Total	15	Incomplete coverage
Required actions
Generate the authoritative role inventory from the repository.
Verify the provisioning mechanism for all 15 role types.
Establish whether the test role is intended to exist in production.
Verify each role's sidebar, subpages, actions and API permissions.
Verify permitted and prohibited operations.
Verify cross-tenant and cross-branch restrictions.
Verify role escalation prevention.
Ensure restricted accounts cannot be created through ordinary staff administration.
Document the complete role-permission matrix.
Reuse existing test fixtures rather than creating unnecessary duplicates.
Acceptance criteria
Every supported role has a documented provisioning mechanism, permission matrix, positive and negative test results, and reproducible evidence.

Current account-category coverage: 11/15 (73.33%).

This represents the reported account categories available or exercised, not verified permission completeness. The actual RBAC pass percentage remains unknown.

BUG-025 — Approval ceilings lack runtime verification
Reference: R-01
Priority: P1 — High
Potential severity if defective: Critical
Status: Statically verified; runtime verification incomplete
Category: Financial controls, authorisation, approval workflows

Findings
The per-role approval limits have been inspected statically but have not been individually proven through runtime transactions.

Role	Reported approval ceiling	Static verification	Runtime verification
Manager	SAR 50,000	Reported verified	Pending
Accountant	SAR 25,000	Reported verified	Pending
Quality control	SAR 0	Reported verified	Pending
Technician	SAR 0	Reported verified	Pending
Other applicable roles	Extract exact values from source	Reported inspected	Pending
The underlying approval mechanism was reportedly proven during round two. However, this does not establish that every role-specific threshold is correctly enforced.

Required approval testing matrix
For each applicable role, execute the following tests in an isolated local or staging environment.

Test ID	Scenario	Expected result
APR-01	Amount below approval ceiling	Allowed if otherwise authorised
APR-02	Amount exactly at ceiling	Follow documented boundary rule
APR-03	Amount SAR 0.01 above ceiling	Rejected
APR-04	Amount substantially above ceiling	Rejected
APR-05	Zero-value approval	Follow documented zero-value policy
APR-06	Negative-value approval	Rejected unless explicitly supported
APR-07	Self-approval	Enforce segregation of duties
APR-08	Approval through direct API	Same restrictions as UI
APR-09	Amount changed after approval	Invalidate or obtain new approval
APR-10	Repeated approval	No duplicate transaction
APR-11	Concurrent approvals	No duplicate or inconsistent state
APR-12	Approval after role change	Enforce current permissions
APR-13	Approval from another branch	Enforce branch permissions
APR-14	Approval from another tenant	Rejected
APR-15	Missing approval configuration	Fail closed with an explanation
APR-16	Unauthorised user changes ceiling	Rejected
APR-17	Split transactions avoiding ceiling	Verify cumulative controls or flag risk
APR-18	Decimal precision and rounding	Consistent monetary calculations
APR-19	Rejected approval audit trail	Correctly recorded
APR-20	Successful approval audit trail	Correctly recorded
For ten staff roles, this represents up to 200 test combinations, before testing the same controls across multiple transaction types.

Affected business areas to inspect
Module	Approval controls to verify
Garage	Estimates and additional repair work
Inventory	Parts requests and stock adjustments
Procurement	Purchase requests and purchase orders
Accounting	Expenses, journals and financial transactions
Sales	Discounts, refunds and credit notes
Fleet	Maintenance authorisations
Insurance	Repair estimates and settlement approvals
HR	Financial requests and applicable approvals
These are audit targets, not claims that every module currently implements approval ceilings.

Acceptance criteria
All configured approval limits are enforced server-side, tested at their boundaries, protected against unauthorised changes and supported by audit evidence.

No production transactions should be created to complete this test matrix.

BUG-026 — Password reset workflow remains unverified
Priority: P1 — High
Status: Blocked / unverified
Category: Authentication and account recovery

Findings
The password-reset route could not be exercised because the testing environment's classifier blocked the operation. An existing password was used instead, as authorised during the previous audit.

This does not establish that SalisAuto's password-reset functionality is defective. It establishes that the workflow remains unverified.

Required verification
Test ID	Scenario	Status
PWD-01	Request password reset	Blocked
PWD-02	Receive recovery email or OTP	Untested
PWD-03	Valid recovery token	Untested
PWD-04	Expired recovery token	Untested
PWD-05	Previously used recovery token	Untested
PWD-06	Invalid recovery token	Untested
PWD-07	Reset another user's password without permission	Untested
PWD-08	Password complexity enforcement	Untested
PWD-09	Old password rejected after reset	Untested
PWD-10	Existing sessions handled according to policy	Untested
PWD-11	Password reset rate limiting	Untested
PWD-12	Account enumeration prevention	Untested
PWD-13	Password-reset audit events	Untested
PWD-14	Customer account recovery	Untested
PWD-15	Supplier account recovery	Untested
PWD-16	Staff account recovery	Untested
PWD-17	Owner account recovery	Untested
PWD-18	Superadmin account recovery	Untested
Acceptance criteria
All supported account categories can securely recover access, recovery tokens expire and cannot be reused, and unauthorised recovery attempts are rejected.

SEC-001 — Exposed production credential
Priority: P0 — Critical
Status: Open until remediation is verified
Category: Operational security

The previous audit used a password that was shared in the conversation record.

The password should be treated as exposed, even though there is no evidence that an unauthorised person has used it.

Required action	Priority
Rotate the exposed password	P0
Revoke existing sessions where appropriate	P0
Check for password reuse across environments	P0
Review recent authentication logs	P0
Store audit credentials in an approved secrets manager	P1
Establish dedicated non-production audit accounts	P1
Redact credentials from future audit reports	P1
Enable MFA where supported	P1
21. Updated consolidated audit register
Classification	Previous	Added	Updated
Engineering remediation tickets	23	3	26
Separate security remediation items	0	1	1
Total tracked items	23	4	27
Priority	Total
P0 — Critical	5
P1 — High	18
P2 — Medium	4
Total	27
These are tracked remediation and verification items, not 27 independently confirmed software bugs.

22. Additional root-cause and methodology concerns
The new information introduces another important systemic concern: the distinction between source-code verification and runtime verification is not sufficiently enforced in the audit methodology.

Every future finding should use one of these statuses:

Status	Meaning
CONFIRMED_PRODUCTION	Reproduced in production
CONFIRMED_STAGING	Reproduced in staging
CONFIRMED_LOCAL	Reproduced locally
STATIC_VERIFIED	Verified through source inspection only
PARTIALLY_VERIFIED	Some required scenarios tested
SUSPECTED	Evidence suggests a defect
BLOCKED_BY_TOOL	Testing environment prevents execution
BLOCKED_BY_DEPENDENCY	External dependency prevents execution
UNTESTED	No execution evidence
WORKAROUND_APPLIED	Operational workaround exists
FIXED_PENDING_RETEST	Correction implemented but not independently retested
FIXED_VERIFIED	Correction and regression independently verified
NOT_A_BUG	Behaviour verified as intentional and correct
23. Additional mandatory release gates
Gate	Requirement	Current status
RG-ROLE-01	All account types inventoried	Partial
RG-ROLE-02	Complete role permission matrix	Incomplete
RG-ROLE-03	Positive and negative RBAC tests	Partial
RG-APR-01	Approval ceilings verified at runtime	Not passed
RG-APR-02	Approval boundary tests	Untested
RG-APR-03	Segregation of duties across all applicable roles	Partial
RG-AUTH-01	Password recovery successfully verified	Blocked
RG-AUTH-02	Recovery token security	Untested
RG-SEC-01	Exposed credentials rotated	Unverified
RG-SEC-02	Safe audit environment established	Unverified
RG-SEC-03	Multi-tenant isolation verified	Untested
24. Updated engineering execution sequence
Task	Action	Priority	Dependency
TASK-024	Rotate exposed production credentials	P0	None
TASK-025	Create isolated audit environment	P0	Infrastructure
TASK-026	Verify deployed frontend and backend versions	P0	Deployment access
TASK-027	Extract authoritative role inventory	P1	Repository access
TASK-028	Reuse and validate existing staff fixtures	P1	Audit environment
TASK-029	Verify customer and supplier account provisioning	P1	TASK-027
TASK-030	Verify superadmin and test-role restrictions	P1	TASK-027
TASK-031	Extract all approval limits and applicable transaction types	P1	Repository access
TASK-032	Implement parameterised approval boundary tests	P1	TASK-025, TASK-031
TASK-033	Execute approval runtime tests	P1	TASK-032
TASK-034	Execute password recovery tests	P1	TASK-025
TASK-035	Complete role-by-role E2E regression	P1	TASK-027–030
TASK-036	Independently verify all new findings	P1	Previous tasks
TASK-037	Recalculate MVP and release readiness	P1	Verified test evidence
Updated release decision: NO-GO
The additional information reinforces the previous decision. In particular, the unverified approval limits, incomplete role coverage, unverified account recovery and exposed credential must be addressed before unrestricted commercial production use.

Important distinction: I have incorporated your three additional disclosures into the audit assessment, but I have not independently reproduced them or modified the original uploaded Markdown file. The approval ceilings and password-reset limitations remain verification tasks rather than confirmed application defects.


المقارنة مع Claude

قارن مع AITOPIA

merge all together
SalisAuto — Consolidated Production Audit
I have merged everything into one comprehensive master audit document, including the original production audit, the expanded system assessment, and your three additional findings.

Download the complete report
1. Consolidated findings
Priority	Tracked items
🔴 P0 — Critical	6
🟠 P1 — High	17
🟡 P2 — Medium	4
Total	27
The register distinguishes confirmed reported defects, potential problems, incomplete verification, operational security risks and testing limitations.

2. Everything included
Section	Included
Original production audit — rounds one and two	✅
Round-three disclosures	✅
Consolidated defect register	✅
Root-cause analysis	✅
Production side effects	✅
Missing pages and API endpoints	✅
Frontend and backend assessment	✅
Database and data integrity	✅
Complete module-by-module testing catalogue	✅
Role-based access and permissions	✅
Approval ceilings and boundary testing	✅
Password recovery verification	✅
Credential exposure remediation	✅
Security and tenant isolation	✅
Accounting and financial integrity	✅
External integrations	✅
UI/UX and accessibility	✅
Performance and reliability	✅
Comprehensive audit methodologies	✅
Prioritized remediation plan	✅
MVP and full-product completion methodology	✅
Mandatory release gates	✅
Master 22-agent execution prompt	✅
Required engineering deliverables	✅
3. Additional findings incorporated
ID	Item	Priority
BUG-024	Incomplete role-based verification — 11 of 15 reported account categories	P1
BUG-025	Approval ceilings lack individual runtime verification	P1
BUG-026	Password recovery testing blocked	P1
SEC-001	Exposed production credential requires rotation	P0
I also corrected the priority totals and flagged the discrepancy between the original report's 14 roles and the later disclosure's 15 account categories for repository verification.

4. Final release assessment
Area	Status
Commercial production readiness	🔴 NO-GO
MVP completion percentage	Unverified
Full product completion percentage	Unverified
Tenant isolation	Untested
Approval ceilings	Statically verified; runtime pending
Password recovery	Blocked
Deployment consistency	Reported critical issue
Financial integrity	Remediation required
Role-based coverage	Partial
Important: This is now the consolidated master audit document, suitable for use with Claude Code, Codex, GLM, Kimi or your multi-agent engineering environment. The original production evidence is preserved. No new live tests were performed during the consolidation, and untested scenarios have not been misrepresented as confirmed bugs.

I recommend using this document as the single source of truth for SalisAuto's quality assurance, defect remediation and release certification programme until every tracked issue has been independently verified and closed.


SalisAuto_Consolidated_Production_Audit.md
مستند

المقارنة مع Claude

قارن مع AITOPIA

