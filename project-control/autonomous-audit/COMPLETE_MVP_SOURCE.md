SalisAuto — Complete MVP Execution Plan
Objective: Complete SalisAuto as a fully functional, integrated, tested, secure and commercially launch-ready SaaS platform, not simply a collection of completed frontend screens.

The plan divides the remaining work by product section, frontend, backend, database, integrations, mobile applications, testing, infrastructure and business launch readiness.

The primary repository is SalisAuto-Unified, with the existing implementation preserved and improved rather than rebuilding from scratch.
1. Finalize the MVP scope
Product section	MVP scope	Priority
Garage Management System	Complete	P0
Spare Parts Management	Complete V1	P0
SalisSpareParts Network	Core B2B marketplace	P0
Customer mobile application	Complete core journeys	P0
Business registration and onboarding	Complete	P0
Accounting and Finance	Operational MVP	P0
Inventory	Operational MVP	P0
Procurement	Operational MVP	P0
Administration and permissions	Complete core controls	P0
CRM	Operational MVP	P1
Technicians management	Garage-scoped	P1
Fleet management	Contracts and maintenance only	P1
Insurance management	Claims and repair workflows only	P1
HR	Basic operations	P1
Sales	Basic operations	P1
Customer Service	Operational MVP	P1
BI and Reporting	Essential reports	P1
Marketing Hub	Basic capabilities	P2
AI section	Selected practical features	P2
Standalone mechanics marketplace	Future	P3
Full fleet management	Post-MVP	P3
Full insurance platform	Post-MVP	P3
Rental platform	Future	P3
Important: 100% MVP completion does not mean 100% completion of the entire SalisAuto product vision. These must remain two separate measurements.
2. Current situation — where to start
Based on the available November 23 audit and December 1 finance review, the biggest problem is no longer simply creating screens. It is ensuring that the existing screens, backend, database and business workflows operate together correctly.
November 23 audit baseline — historical, not current live verification35.5%
Evidence-adjusted MVP readiness estimate
301/303
MVP screens classified DONE
50
Ownership items
0/25
Recorded sign-offs
Release gates
● 5 Passed● 2 Failed● 7 Uncheckable
Last documented launch decision
NO-GO
The critical historical blockers include database data-loss protection, backup restoration, incomplete server test execution, unverified production workflows, unresolved ownership and finance PR verification.

The December 1 finance review also identified PRs #254, #276 and #277 for review. Their current merge readiness has not been independently verified.

My recommendation: freeze unnecessary feature expansion and organize the project into the following 15 execution workstreams.
Part A — Technical completion
3. Master technical workstreams
ID	Workstream	Priority	Responsible
W01	Repository consolidation	P0	Tech Lead
W02	Architecture and documentation	P0	Architect
W03	Database and data models	P0	Backend
W04	Backend and APIs	P0	Backend
W05	Frontend and dashboard	P0	Frontend
W06	UI/UX and design system	P1	Designer + Frontend
W07	Business workflow integration	P0	Full Stack
W08	Mobile applications	P0	Mobile / Full Stack
W09	External integrations	P0/P1	Backend
W10	Security and tenant isolation	P0	Backend + Tech Lead
W11	Testing and quality assurance	P0	QA + Developers
W12	Cloud and DevOps	P0	Tech Lead
W13	Performance and scalability	P1	Full Stack
W14	Compliance and legal readiness	P0	Management + Backend
W15	Commercial launch readiness	P1	Management + Marketing
4. Repository and architecture
Complete this before allowing developers or AI agents to make extensive changes.
Repository completion checklist
0/10
[ ] Audit all SalisAuto-Unified branches and open PRs
[ ] Compare local, GitHub and deployed versions
[ ] Preserve unmerged and uncommitted work
[ ] Identify duplicate implementations and legacy code
[ ] Review accounting PRs #254, #276 and #277
[ ] Resolve merge conflicts and required CI checks
[ ] Define the canonical application architecture
[ ] Update the capability and module registry
[ ] Establish protected main and staging branches
[ ] Create a verified release baseline
Exit criteria: One authoritative repository, known deployment commit, documented architecture, no unresolved critical conflicts and a reproducible build.
5. Frontend completion plan
Mahmoud, as the incoming Senior Frontend Engineer joining on December 15, can take ownership of this workstream.
ID	Task	Required result
FE-01	Screen inventory	Every MVP screen mapped to module and role
FE-02	Routing	All routes and sidebar links functional
FE-03	API integration	All transactional screens use real APIs
FE-04	Forms	Validation, submission and error handling
FE-05	CRUD operations	Create, read, update and authorized deletion
FE-06	Data tables	Search, filter, sort, pagination and export
FE-07	Dashboard	Real KPIs instead of static numbers
FE-08	Permissions	Role-based navigation and actions
FE-09	State management	Consistent application and session state
FE-10	Loading states	Skeletons and progress indicators
FE-11	Error states	Recoverable errors and retry actions
FE-12	Empty states	Useful instructions and next actions
FE-13	Responsive design	Desktop, tablet and mobile web
FE-14	Localization	Arabic RTL and English LTR
FE-15	Notifications	Real operational notifications
FE-16	Documents	Preview, print and download
FE-17	User settings	Functional profile and preferences
FE-18	Accessibility	Keyboard navigation and readable interfaces
FE-19	Component cleanup	Remove unnecessary duplicate components
FE-20	Frontend testing	Component and browser regression tests
Frontend definition of done
Every MVP screen must pass all six stages before being marked complete.
6. Backend completion plan
ID	Task	Priority
BE-01	Inventory all existing API endpoints	P0
BE-02	Map every frontend action to an endpoint	P0
BE-03	Implement missing endpoints	P0
BE-04	Complete business logic and service layers	P0
BE-05	Standardize API request/response contracts	P0
BE-06	Implement server-side validation	P0
BE-07	Enforce tenant isolation	P0
BE-08	Enforce role-based permissions	P0
BE-09	Implement workflow status transitions	P0
BE-10	Complete financial calculations	P0
BE-11	Implement approval workflows	P0
BE-12	Prevent duplicate transactions	P0
BE-13	Implement transaction rollback	P0
BE-14	Complete audit logging	P0
BE-15	Complete file upload and storage	P1
BE-16	Implement background jobs	P1
BE-17	Complete notifications service	P1
BE-18	Implement reporting queries	P1
BE-19	Implement webhooks and retry handling	P1
BE-20	Standardize API error handling	P0
BE-21	Generate API documentation	P1
BE-22	Complete unit and integration tests	P0
Exit criteria: No required MVP business operation depends on mock responses, hardcoded values or frontend-only business logic.
7. Database completion plan
ID	Task	Priority
DB-01	Audit all existing tables and schemas	P0
DB-02	Map tables to MVP capabilities	P0
DB-03	Identify missing fields and relationships	P0
DB-04	Standardize tenant identifiers	P0
DB-05	Validate foreign keys and constraints	P0
DB-06	Resolve duplicate data models	P0
DB-07	Review all pending migrations	P0
DB-08	Protect financial transaction integrity	P0
DB-09	Implement transaction numbering	P0
DB-10	Complete business onboarding seed data	P0
DB-11	Implement indexes and query optimization	P1
DB-12	Separate development, staging and production	P0
DB-13	Implement automated backups	P0
DB-14	Perform actual restoration tests	P0
DB-15	Test migration data-loss protection	P0
DB-16	Implement retention and archival policies	P1
The previous RB-11 data-loss and RB-12 restoration failures should receive immediate attention.
8. UI/UX and design completion
Section	Deliverables
Design system	Colors, typography, spacing, icons, tokens
Components	Buttons, forms, cards, tables, modals
Navigation	Consistent sidebars across all business roles
Garage operations	Fast interfaces suitable for workshop environments
Spare parts	Search, catalogue and purchasing experience
Mobile	Customer-first simplified experience
Accounting	Readable financial data and approval interfaces
Dashboards	Consistent KPI visualization
Localization	Complete Arabic and English layouts
Documents	Invoice, quotation, job card and receipt templates
Branding	Tenant-specific logos and document identities
Accessibility	Contrast, readable fonts and keyboard support
The designer should work one sprint ahead of the frontend developer, while the frontend developer uses approved components instead of creating a new design for every screen.
Part B — Product completion per section
9. Garage Management System
P0 — Core product
Capability	Frontend	Backend / Database
Customer management	Customer profiles and history	Customer records and relationships
Vehicle management	Vehicle profiles, VIN, service history	Vehicle ownership and records
Appointments	Calendar and booking forms	Availability and booking engine
Vehicle reception	Check-in interface	Reception records
Vehicle inspection	Digital inspection checklist	Inspection results and evidence
Diagnosis	Diagnosis interface	Findings and recommended work
Estimation	Estimate builder	Labor, parts and tax calculations
Customer approval	Approval interface	Approval history and notifications
Job cards	Workshop job board	Work orders and task lifecycle
Technician assignment	Assignment and scheduling board	Assignment rules and availability
Labor tracking	Timer and progress controls	Time entries and labor cost
Spare parts request	Request and selection interface	Inventory reservation and RFQ
Repair execution	Progress board	Status transitions
Quality control	Inspection and approval forms	Quality records and sign-off
Invoicing	Invoice preview and creation	Accounting and ZATCA integration
Payments	Payment and receipt interface	Payment allocation and reconciliation
Vehicle delivery	Delivery checklist	Handover and closure records
Warranty	Warranty management	Warranty rules and claims
Feedback	Customer rating and comments	Feedback records
Workshop reporting	Operational dashboard	Reporting and KPI calculations
Mandatory garage workflow
The entire workflow must be tested with actual records, not simply by opening the relevant screens.
10. Spare Parts Management V1
P0 — Core product
Capability	Frontend	Backend / Database
Parts catalogue	Searchable product catalogue	SKU, OEM and aftermarket records
Compatibility	Vehicle compatibility search	Fitment relationships
Suppliers	Supplier management	Supplier profiles and terms
Warehouses	Warehouse dashboard	Location and stock records
Stock movements	Transfer and adjustment screens	Inventory movement ledger
Purchase orders	PO creation and approval	Procurement workflow
Goods receiving	Receiving interface	Stock receipt and cost updates
Pricing	Price lists and discounts	Pricing rules
Sales orders	Order management	Order lifecycle
Quotations	Digital offer interface	Quote records and expiry
Returns	Return management	Reversal and inventory adjustments
Storefront	Business-specific online shop	Catalogue publishing
Delivery	Shipment tracking	Fulfillment status
Finance	Invoices and supplier balances	Receivables and payables
Reporting	Stock and sales dashboards	Inventory valuation and KPIs
11. SalisSpareParts Network
This is the B2B connection between garages and spare-parts businesses, separate from each business's own storefront.
Task	Required result
Network discovery	Garages discover registered suppliers
RFQ	Garage submits requested parts
Distribution	Eligible suppliers receive requests
Offers	Suppliers respond with price and availability
Comparison	Garage compares multiple offers
Approval	Authorized buyer approves an offer
Order	Purchase and sales orders are linked
Fulfillment	Supplier confirms and prepares order
Delivery	Both parties track delivery
Disputes	Record returns and disagreements
Legal records	Preserve offers, acceptance and agreements
Financial records	Record invoices and outstanding balances
12. Customer mobile application
Section	Required features
Authentication	Registration, login, recovery
Profile	Personal information and preferences
My vehicles	Add and manage vehicles
Insurance	Policy information and expiry
Garage discovery	Search and view garage profiles
Appointments	Book, reschedule and cancel
Estimates	View and approve estimates
Repair tracking	Real-time or refreshed repair status
Communication	Messages and service notifications
Documents	Estimates, invoices and inspection reports
Payments	Supported payment methods
Service history	Previous maintenance and repairs
Warranty	Warranty information
Membership	Company agreements and discounts
Feedback	Rate services and submit complaints
Arabic and English	Complete localization
Technical completion must include production API connectivity, push notifications, secure token storage, Android and iOS testing, crash reporting and store-submission preparation.
13. Business registration and onboarding
Step	Implementation requirement
1. Business type	Garage, spare parts, fleet company or insurer
2. Company registration	CR, VAT and company information
3. Verification	Automated where supported, manual otherwise
4. Tenant creation	Isolated business workspace
5. Branches	Branch setup and configuration
6. Employees	Invitations and account creation
7. Permissions	Role and access assignment
8. Branding	Logos and transaction templates
9. Business settings	Operational preferences
10. Finance settings	Chart of accounts, taxes and numbering
11. Subscription	Plan assignment and entitlement rules
12. Integrations	Optional external connections
13. Activation	Business readiness checklist
Onboarding must create an operational tenant without requiring a developer to manually populate the database.
14. Accounting and Finance
P0 — High-risk workstream
Capability	MVP requirement
Chart of accounts	Tenant-specific account structure
Journal entries	Balanced debit and credit entries
General ledger	Complete posting history
Accounts receivable	Customer outstanding balances
Accounts payable	Supplier outstanding balances
Invoicing	Sales and service invoices
Credit notes	Correct adjustments and reversals
Expenses	Expense recording and approval
Cash and bank	Manual transactions and reconciliation
Payments	Payment recording and allocation
Tax	VAT calculations and reporting
Cost centers	Basic branch and operational cost tracking
Trial balance	Accurate account balances
Financial statements	P&L and balance sheet
Period management	Closing and controlled adjustments
Audit trail	Traceable financial changes
Permissions	Separation of accounting responsibilities
Duplicate prevention	Idempotent financial operations
Finance PR completion sequence
PR	Required action	Current verification
#254	Review F1-01–F1-05, migrations, posting, numbering and account resolution	Historical scope known
#276	Establish scope, dependencies, checks and functional risks	Unknown
#277	Establish scope, dependencies, checks and functional risks	Unknown
Safe finance merge process
1. Establish PR scope and dependencies.
2. Resolve actual merge blockers.
3. Validate migrations against staging data.
4. Test journal posting and transaction integrity.
5. Test tenant isolation and permissions.
6. Test duplicate handling and manual approvals.
7. Obtain technical and accounting sign-off.
8. Merge in verified dependency order.
Keep live bank feeds outside the current MVP. Do not merge finance PRs solely because their descriptions report passing tests.
15. Inventory and Procurement
Inventory	Procurement
Stock balances	Purchase requests
Warehouse locations	Approval workflow
Stock reservations	Supplier RFQs
Stock transfers	Offer comparison
Stock adjustments	Purchase orders
Cycle counts	Goods receiving
Inventory valuation	Supplier invoices
Reorder levels	Purchase returns
Damaged stock	Supplier performance
Movement history	Purchase reporting
Integration requirement: Every purchase, sale, repair-related parts consumption and return must update inventory and finance consistently.
16. Fleet — basic MVP
Capability	Required scope
Company profiles	Register corporate customers
Company vehicles	Register and manage vehicles
Drivers	Link drivers and employees
Contracts	Company-to-garage maintenance agreements
Memberships	Discounts and service benefits
Responsible payer	Company, driver, owner or other authorized party
Maintenance requests	Submit vehicle service requests
Approvals	Company authorization for repairs
Service history	Vehicle maintenance records
Invoicing	Corporate and individual billing
Reporting	Maintenance expenses and vehicle status
Exclude advanced telematics, route optimization, full rental operations and comprehensive fleet tracking from this release.
17. Insurance — basic MVP
Capability	Required scope
Policy records	Insurer, policy ID, type and expiry
Claims intake	Register claim and vehicle details
Accident evidence	Upload documents and photographs
Garage quotation	Repair estimate submission
Insurer review	Review and request modifications
Approval	Approve or reject authorized repairs
Repair tracking	Monitor garage repair status
Settlement	Record settlement and payment status
Closure	Final documentation and claim closure
Communication	Insurer, customer and garage communication
The integration work should pursue Najm, Taqdeer, TAM and Moroor, subject to official access and agreements. Do not present simulated integrations as production connections.
18. Technician management
Capability	MVP requirement
Technician profile	Specialty, experience and qualifications
Scheduling	Shifts and availability
Assignment	Jobs and individual repair tasks
Time tracking	Actual hands-on working hours
Productivity	Completed jobs and utilization
Labor cost	Technician hourly cost
Revenue	Income attributable to technician work
Supervision	Supervisor observations
Quality	Inspection and rework records
Training	Knowledge base and development
Reporting	Technician performance dashboards
Keep this within the garage workspace. The standalone technician marketplace remains future scope.
19. Remaining shared modules
Module	Complete for MVP	Defer until later
Mini ERP	Branches, operations, approvals and business settings	Advanced enterprise ERP
CRM	Contacts, leads, customer history and follow-ups	Advanced automation
HR	Employees, roles, attendance and shifts	Comprehensive HR/payroll suite
Sales	Leads, quotations, orders and basic targets	Advanced forecasting
Marketing Hub	Campaign records, templates and basic analytics	Full omnichannel automation
AI	Practical assistance with human review	Autonomous financial and operational decisions
Customer Service	Tickets, complaints, messages and history	Advanced omnichannel contact center
Administration	Tenants, users, permissions, subscriptions and audit	Nonessential enterprise customization
BI & Analytics	Operational, financial and management dashboards	Advanced predictive analytics
Part C — Integration and infrastructure
20. External integrations
Integration	Priority	MVP approach
ZATCA	P0	Compliant invoicing according to applicable requirements
Payment gateway	P0	Supported Mada/card payments and payment status
Email	P0	Transactional messages
SMS / OTP	P0	Authentication and notifications
Push notifications	P0	Mobile customer updates
File storage	P0	Secure documents and vehicle images
Najm	P1	Official access or controlled manual workflow
Taqdeer	P1	Official access or controlled manual workflow
TAM	P1	Subject to authorized access
Moroor	P1	Subject to authorized access
Mojaz	P1	Vehicle history, subject to access
Google Business Profile	P2	Optional business connection
Accounting software	P2	Selected integration adapters
Cloud call center	P2	Optional connection
Social media	P2	Selected business account connections
External dependencies should have a named owner, access requirements, expected delivery date, approved fallback and test evidence.
21. System architecture
Target logical architecture. Preserve existing implementation where it satisfies these requirements.
22. Cloud and DevOps
Area	Completion requirement
Development	Reproducible local setup
Staging	Separate environment and test database
Production	Stable cloud deployment
GitHub	Protected branches and required checks
CI	Automated build, lint, typecheck and tests
CD	Controlled staging and production deployments
Secrets	Secure environment variable management
Database	Managed production PostgreSQL
Storage	Secure object storage
Monitoring	Application and infrastructure monitoring
Error tracking	Frontend and backend error reporting
Backups	Automated database backups
Recovery	Tested restoration procedure
Rollback	Documented deployment rollback
Domain	Correct DNS and SSL configuration
Deployment verification	Confirm deployed commit and health
23. Security and compliance
Security area	Required verification
Authentication	Login, recovery and session management
Authorization	Server-side role enforcement
Tenant isolation	No cross-company data access
Financial security	Controlled posting and approvals
API security	Validation, rate limits and access control
File security	Authorized access to private documents
Data protection	Saudi PDPL applicability and requirements
Tax compliance	Applicable ZATCA requirements
Audit logs	Traceable sensitive operations
Secrets	No credentials exposed in repository
Dependencies	Vulnerability scanning
Recovery	Tested backup and incident response
Part D — Testing and verification
24. Testing plan
Testing layer	Responsibility
Unit tests	Individual developers
Component tests	Frontend
API tests	Backend
Database tests	Backend
Integration tests	Full Stack
End-to-end tests	QA
Role and permission tests	QA + Backend
Tenant isolation tests	QA + Backend
Financial integrity tests	QA + Accounting reviewer
Migration tests	Backend + DevOps
Backup and recovery tests	DevOps
Mobile device tests	Mobile developer + QA
Performance tests	Full Stack
User acceptance testing	Management + Pilot customers
25. Mandatory end-to-end scenarios
Manual scenario verification tracker0/27
0%
Business onboarding
0/4
[ ] Register garage and activate tenant
[ ] Register spare-parts business
[ ] Invite employees and assign permissions
[ ] Verify tenant isolation
Garage
0/5
[ ] Booking to vehicle delivery
[ ] Estimate approval and rejection
[ ] Technician assignment and labor tracking
[ ] Parts reservation and consumption
[ ] Invoice, payment and warranty
Spare parts
0/4
[ ] Purchase order to stock receipt
[ ] Sales order to delivery
[ ] Garage RFQ to supplier fulfillment
[ ] Return and financial reversal
Finance
0/5
[ ] Balanced journal posting
[ ] Duplicate transaction prevention
[ ] Customer and supplier settlement
[ ] VAT invoice and credit note
[ ] Financial statements and reconciliation
Fleet & insurance
0/4
[ ] Company maintenance contract
[ ] Corporate repair approval and billing
[ ] Insurance claim to repair authorization
[ ] Settlement and claim closure
Mobile & infrastructure
0/5
[ ] Customer booking and approval
[ ] Mobile repair tracking and notifications
[ ] Arabic and English workflows
[ ] Production deployment and rollback
[ ] Backup and restoration
 Copy verification results
This is a manual planning tracker, not an automated test result. Mark scenarios passed only after recording supporting evidence.
Part E — Team and execution schedule
26. Team structure and ownership
Team member	Main ownership
CEO / Product Owner	Scope, priorities, commercial decisions
Tech Lead / Architect	Architecture, PR review and integration
Mahmoud	Frontend completion and dashboard quality
Backend developer	APIs, database and security
Rashed	Proposed garage and operational workflows
Montsir	Proposed spare-parts network and shared modules
UI/UX designer	Design system, mobile and documents
QA owner	Independent verification and release evidence
DevOps owner	Cloud, CI/CD, backups and monitoring
Accounting reviewer	Financial integrity and acceptance
Marketing team	Website, collateral and launch campaigns
Riyadh sales team	Pilot garages and customer onboarding
Rashed and Montsir's allocations are proposed rather than confirmed. QA, mobile, DevOps and accounting review responsibilities need explicit assignment, even if existing team members cover multiple roles.
27. Proposed 12-week execution schedule
Start preparation immediately, with the full frontend workstream beginning around Mahmoud's December 15 joining date.
December 2026 – February 2027
Workstream
1
2
3
4
5
6
7
8
9
10
11
12
Repository
Database
Backend
Frontend
UI/UX
Garage
Spare parts
Finance
Mobile app
Fleet/insurance
Shared modules
Integrations
Security
DevOps
QA & E2E
Pilot launch
Parallel workstreams, not sequential development. The schedule is a proposed target pending a fresh repository audit and team capacity confirmation.
Sprint	Dates	Main deliverables
Sprint 0	Dec 4–10	Repository audit, baseline, release gates
Sprint 1	Dec 11–17	Database repair, finance PR review, onboarding
Sprint 2	Dec 18–24	Frontend/API mapping, garage backend
Sprint 3	Dec 25–31	Garage complete workflow, inventory
Sprint 4	Jan 1–7	Spare parts, procurement, RFQ
Sprint 5	Jan 8–14	Network fulfillment, finance integration
Sprint 6	Jan 15–21	Accounting verification, mobile workflows
Sprint 7	Jan 22–28	Fleet, insurance, technicians
Sprint 8	Jan 29–Feb 4	Shared modules, frontend completion
Sprint 9	Feb 5–11	Integration, security, complete regression
Sprint 10	Feb 12–18	Pilot garages, UAT, defect correction
Sprint 11	Feb 19–25	Final sign-offs and release decision
Target launch candidate: February 26, 2027, subject to passing all release criteria. This is a planning target, not a verified delivery commitment.
28. AI agent execution structure
Based on your multi-agent development approach, separate agents by responsibility rather than allowing every agent to modify the entire application.
Agent	Responsibility
Agent 00 — Architect	Plan, review and accept or reject work
Agent 01 — Repository	Branches, conflicts and code inventory
Agent 02 — Database	Schemas, migrations and integrity
Agent 03 — Backend	API and business logic
Agent 04 — Frontend	Screens, components and API wiring
Agent 05 — Garage	Garage workflows
Agent 06 — Spare Parts	Catalogue, procurement and network
Agent 07 — Finance	Accounting implementation
Agent 08 — Mobile	Customer application
Agent 09 — Shared Modules	CRM, HR, sales and administration
Agent 10 — Integrations	External services
Agent 11 — Security	Permissions and vulnerabilities
Agent 12 — QA	Independent testing
Agent 13 — DevOps	CI/CD and infrastructure
Agent 14 — Documentation	Capability registry and evidence
Every agent should have an isolated branch or worktree, an explicit file ownership boundary, assigned tasks, acceptance criteria and required tests. The architect must review changes before integration.
Part F — Completion measurement
29. MVP completion calculator
Do not measure completeness by counting screens alone.

The following proposed weights account for the technical layers required to make the MVP operational.
Interactive planning calculator — enter verified percentagesWeighted readiness
100% requires all applicable layers to be complete and verified.
Frontend
(15% weight)0%
Backend & APIs
(20% weight)0%
Database
(10% weight)0%
Business workflows
(20% weight)0%
Mobile application
(10% weight)0%
Integrations
(5% weight)0%
Testing & QA
(10% weight)0%
Security & compliance
(5% weight)0%
DevOps & deployment
(5% weight)0%
Copy readiness report
The calculator starts at zero because current verified percentages for each technical layer are unavailable. This does not mean the existing implementation is zero percent complete.

The full-product completeness percentage should be calculated separately using a complete capability registry that includes all post-MVP and future verticals.
30. Task completion rules
Every development task should have the following fields.
Field	Example
Task ID	GMS-BE-001
Module	Garage
Capability	Estimate approval
Layer	Backend
Priority	P0
Owner	Backend developer
Dependency	Customer and vehicle records
Status	In progress
Acceptance criteria	Authorized approval persists correctly
Test evidence	Integration and E2E test results
Repository evidence	PR and commit
Deployment evidence	Staging build
Reviewer	Architect / QA
Closure	Accepted after verification
Use the statuses DONE, NEEDS OWNERSHIP FIX, MVP GAP, EXTERNAL DEPENDENCY, POST-MVP, FUTURE and UNKNOWN/TENTATIVE.

Only mark a task DONE when its acceptance criteria and evidence requirements are satisfied.
31. Final Go/No-Go release gates
Release decision
NO-GO
0 of 14 proposed release conditions manually confirmed[ ] Canonical repository and release commit confirmed
[ ] All applicable P0 capabilities verified
[ ] Production build and mandatory CI checks passed
[ ] Backend and database test suites passed
[ ] All mandatory end-to-end scenarios passed
[ ] No unresolved critical or high-severity release defects
[ ] Tenant isolation and permissions verified
[ ] Financial integrity and accounting sign-off
[ ] Applicable ZATCA and legal requirements satisfied
[ ] Database backup and restoration verified
[ ] Migration data-loss protection verified
[ ] Customer mobile release requirements satisfied
[ ] Pilot customer acceptance completed
[ ] Management release approval recorded
14 release conditions remain unconfirmed.
Part G — What to do immediately
32. First seven days
Day	Main assignment	Expected output
Day 1	Audit repository and deployments	Verified project baseline
Day 2	Audit frontend, routes and capabilities	Screen-to-API matrix
Day 3	Audit backend and database	Missing endpoint and schema register
Day 4	Review finance PRs and CI failures	Merge-blocker and risk register
Day 5	Fix release infrastructure and recovery blockers	Testable staging environment
Day 6	Execute garage and spare-parts workflows	Evidence-backed defect register
Day 7	Assign all remaining tasks	Approved sprint backlog
33. Master execution prompt for Claude Code / GLM
Use this prompt to initiate the implementation program with your development agents.
SalisAuto — MVP Completion Program
Act as the principal software architect and delivery manager for SalisAuto-Unified.

Your objective is to complete the existing SalisAuto MVP without unnecessarily rebuilding existing functional implementations.
Approved scope
- Garage Management System.
- Spare Parts Management V1.
- SalisSpareParts B2B Network.
- Customer mobile application.
- Unified business registration and onboarding.
- Basic Fleet maintenance contracts and memberships.
- Basic Insurance claims and repair authorization.
- Garage-scoped technician management.
- Shared Mini ERP, CRM, HR, Accounting, Sales, Marketing Hub, AI, Customer Service, Administration, BI, Procurement and Inventory capabilities required for the MVP.
Exclude full Fleet, full Insurance, standalone technician marketplace and Rental from the current release.
Phase 1 — Discovery
Audit the canonical repository, branches, open PRs, documentation, frontend screens, backend endpoints, database schemas, integrations, test suites, CI/CD and deployed environments.

Review finance PRs #254, #276 and #277 without assuming their current merge readiness.

Preserve all existing work. Do not delete, overwrite, merge or discard unreviewed changes.
Phase 2 — Capability mapping
For every MVP capability, identify:
- Frontend screen and route.
- Backend endpoint and service.
- Database tables and relationships.
- Required roles and permissions.
- Workflow dependencies.
- Integration dependencies.
- Test coverage.
- Current verification status.
- Missing implementation.
- Assigned owner.
- Acceptance criteria.
Distinguish implemented code from verified working behavior.
Phase 3 — Execution planning
Generate a prioritized backlog separated into:
1. Repository and architecture.
2. Database.
3. Backend.
4. Frontend.
5. UI/UX.
6. Garage.
7. Spare Parts.
8. Finance.
9. Customer mobile application.
10. Fleet and Insurance.
11. Shared modules.
12. Integrations.
13. Security.
14. Testing.
15. DevOps and deployment.
Assign P0–P3 priorities, dependencies, owners and sprint targets.
Phase 4 — Implementation
Use separate agents and isolated worktrees for independent workstreams.

Resolve release blockers before expanding features.

Replace mock or incomplete MVP implementations with functional data-backed workflows.

Require server-side validation, tenant isolation, permissions, transaction integrity, audit trails, error handling and automated tests.

Do not merge changes without architect review.
Phase 5 — Verification
Execute actual end-to-end business scenarios across all applicable roles.

Verify database persistence, approvals, financial effects, inventory movements, notifications, permissions and error handling.

Record PASS, FAIL or UNVERIFIED for every scenario.

Do not mark any capability DONE without supporting evidence.
Phase 6 — Reporting
Maintain the following project-control records:
- MVP_CAPABILITY_MATRIX.json
- FRONTEND_API_MAPPING.json
- BACKEND_GAPS.json
- DATABASE_GAPS.json
- DEFECTS.json
- BLOCKERS.json
- RELEASE_GATES.json
- SPRINT_BACKLOG.json
- OWNERSHIP_MATRIX.json
- DECISION_LOG.md
- MVP_COMPLETENESS_REPORT.md
- FULL_PRODUCT_COMPLETENESS_REPORT.md
Reuse existing equivalent project-control files rather than creating competing sources of truth.

Report verified MVP readiness separately from full-product completeness.

The final release decision must be NO-GO whenever any mandatory release condition is failed or unverified.

Begin with discovery and produce the evidence-backed execution backlog before undertaking broad implementation.
34. Final recommended execution order
01
Stabilize
Repository, CI, database, backups and finance PRs
02
Complete technical foundations
Backend, APIs, permissions and frontend wiring
03
Complete revenue-generating products
Garage, spare parts, network and accounting
04
Connect the customer experience
Mobile app, onboarding and notifications
05
Complete supporting operations
Fleet, insurance, technicians and shared modules
06
Verify the entire platform
E2E, security, performance and compliance
07
Pilot and launch
Real customers, acceptance, fixes and final release
The most important management decision is to stop treating frontend completion as product completion. Each section must work vertically from the user interface through the API, business logic, database, permissions and related modules, ending with independently verified business outcomes.

This plan uses the established SalisAuto scope and available historical audit findings. The proposed assignments, weights, sprint dates and release target are planning decisions, not confirmed commitments. A fresh repository and deployed-system audit is still required to turn this master plan into an exact remaining-work backlog without duplicating work that has already been completed.
✕قارن مع AITOPIA

LETS CONVERT IT TO STEP BY STEP TASKS IN PROMPT
SalisAuto — Step-by-Step MVP Implementation Prompts
We will convert the master plan into 60 independent execution prompts, organized into 12 phases.

Each prompt should be executed as a separate task in Claude Code, GLM, Codex or another coding agent. This allows us to control implementation, avoid conflicting changes, review results and verify completion before proceeding.

The objective is to complete the existing platform, not rebuild it.
1. Master execution roadmap
Implementation task tracker0/60
0%
1. Repository & discovery
0/5
0102030405
2. Architecture & project control
0/5
0607080910
3. Database
0/5
1112131415
4. Backend & APIs
0/5
1617181920
5. Frontend & UI/UX
0/5
2122232425
6. Garage Management System
0/5
2627282930
7. Spare Parts & Network
0/5
3132333435
8. Accounting & Finance
0/5
3637383940
9. Mobile & Onboarding
0/5
4142434445
10. Fleet, Insurance & Shared Modules
0/5
4647484950
11. Integrations, Security & DevOps
0/5
5152535455
12. Testing & Production Release
0/5
5657585960
Copy progress report
Mark a task complete only after its implementation and acceptance evidence have been reviewed. The tracker measures task completion, not verified product readiness.
2. Master instruction — Prompt 00
Send this instruction to the coding agent before starting any individual task.
MASTER INSTRUCTION — SALISAUTO MVP COMPLETION
Act as a senior software architect, full-stack engineer, QA engineer and technical delivery manager responsible for completing SalisAuto-Unified.
Objective
Complete the existing SalisAuto MVP to production-ready standards. Preserve all working implementations and avoid unnecessary rebuilding.
Approved MVP scope
- Garage Management System.
- Spare Parts Management V1.
- SalisSpareParts B2B Network.
- Customer mobile application.
- Unified business registration and onboarding.
- Garage-scoped technician management.
- Basic Fleet maintenance contracts and memberships.
- Basic Insurance claims and repair workflows.
- Required shared modules: Mini ERP, CRM, HR, Accounting, Sales, Marketing Hub, AI, Customer Service, Administration, BI, Procurement and Inventory.
Full Fleet, full Insurance, standalone technician marketplace and Rental remain outside the current MVP.
Mandatory execution rules
1. Read existing architecture, documentation, project-control files and repository instructions before modifying code.
2. Inspect the actual implementation before deciding that something is missing.
3. Reuse existing components, services, schemas and architecture wherever appropriate.
4. Never replace working functionality unnecessarily.
5. Never discard uncommitted or unmerged work.
6. Use isolated branches or worktrees.
7. Do not introduce mock data into production workflows.
8. Enforce tenant isolation and server-side permissions.
9. Do not perform destructive database migrations.
10. Do not expose secrets or customer information.
11. Do not modify unrelated modules.
12. Do not merge or deploy without authorization.
13. Add or update automated tests for every implementation change.
14. Do not claim completion without evidence.
15. Stop and report any unresolved critical dependency.
Required execution procedure for every task
A. Discover and inspect the current implementation.

B. Identify what is complete, partial, missing, broken or unverified.

C. Define the smallest safe implementation plan.

D. Implement the required changes within the assigned scope.

E. Run relevant typechecks, builds and tests.

F. Verify actual business behavior and database persistence.

G. Update existing project-control documentation.

H. Produce an evidence-backed completion report.
Required final report
- Task ID and title.
- Initial condition.
- Findings.
- Changes implemented.
- Files modified.
- Database changes.
- API changes.
- Frontend changes.
- Tests executed.
- Passed and failed tests.
- Unverified scenarios.
- Remaining blockers.
- Dependencies.
- Security implications.
- Acceptance criteria results.
- Branch and commit references.
- Recommended next task.
Classify every capability using DONE, NEEDS OWNERSHIP FIX, MVP GAP, EXTERNAL DEPENDENCY, POST-MVP, FUTURE or UNKNOWN/TENTATIVE.

Do not automatically proceed to the next task until the current task has been reviewed and accepted.
PHASE 01 — Repository discovery and recovery
Tasks 01–05 · P0 · Architect / Repository Agent
Task 01 — Complete repository audit
TASK-01: COMPLETE REPOSITORY AUDIT

Perform a comprehensive, non-destructive audit of SalisAuto-Unified.
1. Identify the current branch, HEAD commit and remote repositories.
2. Inspect all local and remote branches.
3. Identify uncommitted, untracked, unpushed and unmerged work.
4. Identify duplicate implementations, abandoned branches and conflicting changes.
5. Inspect open pull requests and their dependencies.
6. Compare the local repository with GitHub and the deployed production version.
7. Identify the canonical frontend, backend, mobile and database implementations.
8. Identify legacy applications and archived code.
9. Locate all existing project-control and architecture documentation.
10. Produce a repository recovery and consolidation plan.
Do not modify, delete, merge, reset or discard existing work.

Acceptance criteria:
- All accessible repository states are documented.
- Valuable unmerged work is identified.
- Canonical implementation is identified.
- Unresolved conflicts and risks are recorded.
- A safe next-action plan is available.
Task 02 — Branch and PR consolidation
TASK-02: BRANCH AND PULL REQUEST CONSOLIDATION

Use the accepted TASK-01 audit.
1. Classify branches as active, completed, duplicated, abandoned or unknown.
2. Identify valuable changes not included in the canonical branch.
3. Review open PR dependencies, conflicts and required checks.
4. Identify changes that must be preserved.
5. Establish the safest integration sequence.
6. Separate functional defects from infrastructure-only CI failures.
7. Prepare isolated integration branches where necessary.
8. Document conflicts and proposed resolutions.
Do not merge, delete branches or rewrite shared history without approval.

Acceptance criteria: Every relevant branch and PR has a documented disposition, dependency and integration recommendation.
Task 03 — Existing project documentation audit
TASK-03: DOCUMENTATION AND PROJECT-CONTROL AUDIT

Locate and inspect all existing architecture documents, capability registries, sprint backlogs, task boards, release gates, audit reports and decision logs.

Compare documented requirements against actual implementation.

Identify outdated, duplicated, contradictory and missing documentation.

Preserve historical decisions while establishing one authoritative source for each project-control category.

Produce a documentation repair plan with file paths, owners and priorities.

Do not create competing sources of truth.

Acceptance criteria: Every important project-control document is identified, classified and assigned a maintenance responsibility.
Task 04 — Development environment recovery
TASK-04: DEVELOPMENT ENVIRONMENT RECOVERY

Inspect and repair the development environment.

Verify runtime versions, package managers, lockfiles, dependencies, environment variables, database connectivity, migrations, seed scripts and application startup.

Resolve reproducible setup failures.

Verify that frontend, backend and mobile development environments can start independently where applicable.

Document installation, configuration and startup commands.

Never use production credentials or modify production data.

Acceptance criteria: A clean checkout can be configured, built and started using documented instructions.
Task 05 — Establish release baseline
TASK-05: ESTABLISH VERIFIED RELEASE BASELINE

Run the existing application builds, typechecks, lint checks, unit tests, integration tests, E2E tests and release gates.

Record exact commands, environment, commit SHA, exit codes and results.

Classify every result as PASS, FAIL or UNVERIFIED.

Investigate failed or uncheckable release gates, particularly database data-loss protection and backup restoration.

Create or update the authoritative baseline, defect and blocker records.

Do not change tests merely to obtain passing results.

Acceptance criteria: A reproducible baseline exists with all mandatory checks classified and every failure assigned a follow-up task.
PHASE 02 — Architecture and project control
Tasks 06–10 · P0 · Architect
Task 06 — Architecture mapping
TASK-06: COMPLETE SYSTEM ARCHITECTURE MAPPING

Map the actual SalisAuto architecture, including frontend applications, backend services, API layers, database schemas, authentication, authorization, tenant isolation, storage, integrations, mobile applications and deployment infrastructure.

Identify module boundaries, shared services, duplicate implementations, circular dependencies and technical debt.

Compare actual architecture with approved MVP requirements.

Recommend the smallest necessary architectural corrections.

Produce architecture diagrams and a module dependency matrix.

Acceptance criteria: Every major component has an identified location, responsibility, dependency and owner.
Task 07 — Complete MVP capability matrix
TASK-07: BUILD THE AUTHORITATIVE MVP CAPABILITY MATRIX

Inventory every required capability across all approved SalisAuto MVP modules.

For every capability, record:
- Capability ID.
- Module and submodule.
- User role.
- Frontend route.
- Backend endpoint.
- Business service.
- Database tables.
- Permissions.
- Dependencies.
- Implementation status.
- Verification status.
- Test evidence.
- Owner.
- Acceptance criteria.
- Priority.
Distinguish screen existence from functional implementation.

Separate MVP, post-MVP and future capabilities.

Acceptance criteria: Every required MVP capability has a traceable implementation and verification record, including explicitly identified gaps.
Task 08 — Frontend-to-backend mapping
TASK-08: FRONTEND-TO-BACKEND TRACEABILITY AUDIT

Inspect every MVP screen, sidebar section, subsection, form, button and transactional action.

Map each action to its API endpoint, service, database operation and permission requirement.

Identify mock data, hardcoded values, missing endpoints, disconnected forms, broken navigation, incomplete actions and unsupported workflows.

Classify each finding by severity and module.

Produce a complete frontend-to-backend mapping and implementation backlog.

Acceptance criteria: No required transactional frontend action remains without an identified backend implementation or documented gap.
Task 09 — Ownership and dependencies
TASK-09: RESOLVE MODULE OWNERSHIP AND DEPENDENCIES

Audit ownership of every module, capability, shared component, API service and database domain.

Identify capabilities with unclear ownership, duplicated responsibilities or conflicting implementations.

Assign proposed responsible developers and reviewers.

Define safe file boundaries for parallel agents.

Create a dependency graph showing which tasks can execute independently and which require prerequisite completion.

Acceptance criteria: Every MVP capability has an accountable owner or an explicit unresolved ownership decision.
Task 10 — Final implementation backlog
TASK-10: GENERATE THE EVIDENCE-BACKED MVP IMPLEMENTATION BACKLOG

Consolidate TASK-01 through TASK-09 findings.

Create a prioritized backlog containing only verified gaps, necessary improvements and unresolved verification tasks.

Classify tasks as P0 release blocker, P1 required MVP, P2 non-blocking improvement or P3 deferred scope.

Break large tasks into independently testable implementation units.

Assign owners, dependencies, estimated effort, acceptance criteria and evidence requirements.

Calculate verified MVP readiness separately from full-product completeness.

Acceptance criteria: The remaining implementation backlog is actionable, deduplicated, prioritized and traceable to actual repository evidence.
PHASE 03 — Database completion
Tasks 11–15 · P0 · Database Agent
Task 11 — Database schema completion
TASK-11: COMPLETE MVP DATABASE SCHEMAS

Audit all existing database schemas against the accepted capability matrix.

Identify missing tables, columns, relationships, constraints, indexes and inconsistent data models.

Complete only the database structures required by approved MVP capabilities.

Preserve existing records and backward compatibility where necessary.

Generate reviewed migrations and schema tests.

Acceptance criteria: Every required MVP business entity has a valid, tested persistence model.
Task 12 — Tenant isolation and data integrity
TASK-12: DATABASE TENANT ISOLATION AND INTEGRITY

Audit tenant identifiers, branch relationships, foreign keys, uniqueness constraints and data-access patterns.

Identify cross-tenant access risks and orphaned records.

Implement missing isolation and integrity controls.

Test with multiple tenants, branches and user roles.

Verify that authorized B2B interactions expose only explicitly permitted records.

Acceptance criteria: Unauthorized cross-tenant reads and writes are rejected, and database integrity tests pass.
Task 13 — Migration safety
TASK-13: DATABASE MIGRATION SAFETY

Review all pending and historical migrations.

Identify destructive operations, incompatible changes, duplicated migrations and migration ordering problems.

Implement safe migration strategies with appropriate backups and recovery procedures.

Test migrations against representative non-production datasets.

Verify record counts, financial balances and relationships before and after migration.

Acceptance criteria: Mandatory migration and data-loss protection gates pass without unexplained data loss.
Task 14 — Backup and restoration
TASK-14: DATABASE BACKUP AND DISASTER RECOVERY

Inspect existing backup configuration and recovery documentation.

Implement or repair automated backup procedures.

Perform an actual restoration into an isolated environment.

Verify restored records, financial balances, tenant relationships and application functionality.

Document recovery time, recovery point, operational responsibilities and restoration commands.

Acceptance criteria: A verified backup restoration succeeds and the restoration release gate passes.
Task 15 — Seed data and database performance
TASK-15: DATABASE SEEDING AND PERFORMANCE

Complete safe, repeatable development and staging seed data for every MVP business type and required user role.

Verify onboarding creates necessary tenant configuration and financial defaults.

Audit slow queries, missing indexes and inefficient database access.

Implement justified performance improvements.

Ensure demonstration data cannot accidentally populate production tenants.

Acceptance criteria: Seed procedures are repeatable, required test accounts work and critical database queries meet documented performance targets.
PHASE 04 — Backend and API completion
Tasks 16–20 · P0 · Backend Agent
Task 16 — Complete missing APIs
TASK-16: COMPLETE MISSING MVP API ENDPOINTS

Use the approved frontend-to-backend mapping.

Identify required endpoints that are missing, incomplete, mocked or disconnected.

Implement the missing endpoints using existing architectural conventions.

Complete request validation, response contracts, pagination, filtering, error handling and API documentation.

Add endpoint-level tests.

Acceptance criteria: Every required MVP frontend action has a functional, documented and tested backend endpoint or an explicitly approved exception.
Task 17 — Business logic and workflow engine
TASK-17: COMPLETE BACKEND BUSINESS LOGIC

Audit business rules currently implemented in frontend components, incomplete services or mock handlers.

Move authoritative business decisions into appropriate backend services.

Implement valid workflow state transitions, approvals, cancellations, reversals and business validations.

Reject unauthorized or invalid state transitions.

Test normal, exceptional and concurrent operations.

Acceptance criteria: Critical business workflows cannot bypass backend validation or approval rules.
Task 18 — Authentication and authorization
TASK-18: COMPLETE AUTHENTICATION AND AUTHORIZATION

Audit login, registration, session management, account recovery, employee invitations and role assignment.

Verify all required roles and permissions.

Implement missing server-side authorization checks.

Verify access control for every sensitive API endpoint and business operation.

Test expired sessions, unauthorized access, privilege escalation and cross-tenant access.

Acceptance criteria: Authentication and authorization tests pass for all approved MVP roles.
Task 19 — Transactions and duplicate prevention
TASK-19: TRANSACTION INTEGRITY AND IDEMPOTENCY

Audit operations that affect finance, inventory, purchases, sales, job cards, payments and approvals.

Implement atomic transactions where required.

Prevent duplicate submissions, duplicate postings, double payments and inconsistent stock movements.

Implement appropriate rollback, concurrency and idempotency controls.

Test repeated requests, interrupted transactions and concurrent updates.

Acceptance criteria: Critical transactions remain consistent during failure, retry and concurrent execution.
Task 20 — Backend services and testing
TASK-20: COMPLETE SHARED BACKEND SERVICES

Audit and complete notification services, document generation, file uploads, storage access, background jobs, webhooks, audit logging, reporting queries and centralized error handling.

Implement appropriate retry and failure handling.

Add unit and integration tests for all modified services.

Run the complete backend test suite and typecheck.

Acceptance criteria: Required shared services operate reliably and mandatory backend checks pass.
PHASE 05 — Frontend and UI/UX completion
Tasks 21–25 · P0/P1 · Frontend and Design Agents
Task 21 — Navigation and screen completion
TASK-21: COMPLETE FRONTEND ROUTES AND NAVIGATION

Audit every approved MVP dashboard, sidebar, section, subsection and route for all business types and user roles.

Repair broken navigation, inaccessible pages, incorrect redirects and missing screen implementations.

Remove duplicate navigation entries where justified.

Ensure role-based navigation reflects actual server-side permissions.

Acceptance criteria: Every required MVP screen is accessible to its authorized role and no mandatory navigation path is broken.
Task 22 — Remove mocks and connect real APIs
TASK-22: FRONTEND REAL API INTEGRATION

Use the accepted frontend-to-backend mapping.

Identify hardcoded records, mock services, simulated transactions, static KPIs and disconnected forms.

Replace them with actual API integrations.

Implement loading, empty, success, error and retry states.

Verify data persistence after refresh and subsequent login.

Do not hide missing backend functionality behind fake success messages.

Acceptance criteria: All required transactional screens operate on real persisted data.
Task 23 — Forms, tables and user interactions
TASK-23: COMPLETE FRONTEND INTERACTIONS

Audit every form, button, modal, table, filter, search field, dropdown, approval action, export and print function.

Implement missing functionality and consistent validation.

Prevent duplicate submissions and unauthorized actions.

Complete pagination, sorting, filtering and supported bulk operations.

Verify frontend and backend validation agree.

Acceptance criteria: All required user interactions produce their intended verified result.
Task 24 — Design system and localization
TASK-24: UI/UX AND DESIGN SYSTEM COMPLETION

Audit the existing SalisAuto design system.

Standardize typography, spacing, colors, icons, components, tables, forms, modals and dashboard patterns.

Preserve the approved brand identity.

Complete Arabic RTL and English LTR layouts.

Repair responsive behavior across desktop, tablet and mobile web.

Improve accessibility, keyboard navigation and error messaging.

Acceptance criteria: All mandatory screens follow the approved design system and work in both supported languages.
Task 25 — Complete frontend verification
TASK-25: FRONTEND QUALITY AND REGRESSION TESTING

Execute browser tests across every approved business type and user role.

Verify all sidebar sections, routes, forms, tables, approvals, document previews and dashboard KPIs.

Test responsive layouts, localization, loading states and error recovery.

Repair confirmed defects.

Run frontend typecheck, production build and relevant regression tests.

Acceptance criteria: Mandatory frontend checks pass and all required screens have documented functional evidence.
PHASE 06 — Garage Management System
Tasks 26–30 · P0 · Garage Agent
Task 26 — Customers, vehicles and reception
TASK-26: COMPLETE GARAGE CUSTOMER AND VEHICLE RECEPTION

Complete the full frontend, backend and database implementation for customer profiles, vehicle profiles, ownership, VIN information, service history, appointments, reception, check-in and initial inspection.

Verify customer categories, company memberships and responsible payer relationships.

Complete document and photograph attachments.

Test new and returning customer journeys.

Acceptance criteria: A garage can register a customer and vehicle, book an appointment, receive the vehicle and record its initial condition.
Task 27 — Inspection, diagnosis and estimation
TASK-27: COMPLETE INSPECTION AND ESTIMATION WORKFLOWS

Complete digital inspection checklists, diagnosis findings, recommended repairs, labor estimates, spare-parts estimates, discounts, tax calculations and quotation generation.

Implement estimate revisions, customer approvals, rejections and partial approvals where required.

Preserve approval history and supporting evidence.

Connect notifications and customer-facing approval interfaces.

Acceptance criteria: An inspected vehicle can receive a valid repair estimate that the authorized customer can approve or reject.
Task 28 — Job cards and workshop operations
TASK-28: COMPLETE JOB CARD AND WORKSHOP OPERATIONS

Complete job-card creation from approved estimates.

Implement repair tasks, technician assignment, shift availability, labor tracking, progress updates, parts requests, parts reservations and consumption.

Implement supervisor controls, delays, reassignment, additional work approvals and quality inspection.

Connect job status to customer notifications.

Acceptance criteria: An approved repair can progress through assignment, execution and quality approval using actual persisted operational records.
Task 29 — Invoicing, delivery and warranty
TASK-29: COMPLETE GARAGE FINANCIAL CLOSURE AND DELIVERY

Connect completed repair jobs to invoicing, VAT calculations, payment recording, accounting entries, receipts and customer balances.

Implement vehicle delivery checklists, handover records, warranty issuance and customer feedback.

Verify cancellation, refunds and financial reversals.

Coordinate with the finance agent before changing shared accounting logic.

Acceptance criteria: A completed repair can be invoiced, paid, delivered and closed with consistent finance, inventory and service-history records.
Task 30 — Garage complete E2E verification
TASK-30: VERIFY COMPLETE GARAGE BUSINESS LIFECYCLE

Execute the full garage workflow:

Customer registration → Vehicle registration → Appointment → Reception → Inspection → Diagnosis → Estimate → Customer approval → Job card → Technician assignment → Parts reservation → Repair → Quality control → Invoice → Payment → Delivery → Warranty → Feedback.

Test all participating roles, including customer, receptionist, service advisor, technician, supervisor, cashier and manager.

Test rejection, cancellation, missing stock, additional work, partial payment and warranty return.

Record actual database and financial effects.

Acceptance criteria: All mandatory garage scenarios pass with evidence and no unresolved critical defects.
PHASE 07 — Spare Parts and B2B Network
Tasks 31–35 · P0 · Spare Parts Agent
Task 31 — Catalogue and inventory
TASK-31: COMPLETE SPARE PARTS CATALOGUE AND INVENTORY

Complete parts catalogue, SKU management, OEM references, aftermarket references, categories, brands, vehicle compatibility, pricing and supplier relationships.

Complete warehouses, locations, stock balances, reservations, transfers, adjustments and inventory movement history.

Implement search, filtering and authorized catalogue publishing.

Acceptance criteria: A spare-parts business can manage its catalogue and stock accurately across authorized locations.
Task 32 — Procurement and suppliers
TASK-32: COMPLETE PROCUREMENT WORKFLOWS

Complete supplier management, purchase requests, approval workflows, RFQs, supplier quotations, purchase orders, goods receiving, purchase returns and supplier invoice relationships.

Ensure inventory quantities and financial records update consistently.

Test partial receiving, rejected items, duplicate receipts and purchase cancellation.

Acceptance criteria: The complete purchase-to-stock workflow operates with verified inventory and accounting effects.
Task 33 — Spare parts sales and storefront
TASK-33: COMPLETE SPARE PARTS SALES AND STOREFRONT

Complete each spare-parts business's independent storefront, catalogue publishing, customer discovery, quotations, sales orders, stock reservation, invoicing, payments, fulfillment, delivery and returns.

Implement appropriate B2B and B2C pricing and access rules.

Connect sales transactions to inventory and finance.

Acceptance criteria: A spare-parts business can publish products, receive orders, fulfill sales and process returns through a complete data-backed workflow.
Task 34 — SalisSpareParts B2B Network
TASK-34: COMPLETE SALISSPAREPARTS NETWORK

Implement or complete cross-business discovery, garage parts requests, supplier RFQs, supplier offers, offer comparison, buyer approvals, order creation, fulfillment and delivery tracking.

Preserve digital offer, acceptance, contractual and transaction records.

Enforce explicit cross-tenant sharing permissions.

Connect accepted offers to the garage purchasing workflow and supplier sales workflow.

Acceptance criteria: Two independent tenants can complete a controlled B2B parts transaction without exposing unrelated private business records.
Task 35 — Spare parts complete E2E verification
TASK-35: VERIFY SPARE PARTS AND NETWORK WORKFLOWS

Execute complete procurement, stock receiving, catalogue publishing, sales, garage RFQ, supplier offer, purchase approval, fulfillment, delivery and return scenarios.

Verify stock quantities, inventory valuation, reservations, supplier balances, customer balances and financial reversals.

Test multiple warehouses, suppliers, garages and spare-parts tenants.

Acceptance criteria: Mandatory spare-parts and network scenarios pass with consistent operational and financial records.
PHASE 08 — Accounting and Finance
Tasks 36–40 · P0 · Finance Agent
Task 36 — Finance PR audit and integration
TASK-36: ACCOUNTING PR REVIEW AND SAFE INTEGRATION

Review finance PRs #254, #276 and #277 and any subsequent relevant accounting PRs.

Verify current status, scope, base branches, changed files, dependencies, conflicts, reviews, required checks, permissions and migration risks.

Distinguish actual merge blockers from infrastructure-only CI failures.

Review journal posting, account resolution, numbering, tenant seeding, duplicate handling and manual approval controls.

Produce the smallest safe integration sequence.

Do not merge without authorization.

Acceptance criteria: Each finance PR has an evidence-backed merge-readiness decision and documented remaining actions.
Task 37 — Accounting foundation
TASK-37: COMPLETE CORE ACCOUNTING FOUNDATION

Complete tenant-specific chart of accounts, journal entries, general ledger, account resolution, posting rules, transaction numbering, fiscal periods, cost centers and opening balances required for the MVP.

Enforce balanced debit and credit entries.

Implement controlled posting, reversals, permissions and audit trails.

Verify tenant finance configuration during onboarding.

Acceptance criteria: Core accounting operations produce balanced, traceable and tenant-isolated financial records.
Task 38 — Receivables, payables and payments
TASK-38: COMPLETE RECEIVABLES, PAYABLES AND PAYMENTS

Complete customer invoices, supplier invoices, accounts receivable, accounts payable, expenses, payment recording, payment allocation, credit notes, refunds and outstanding balances.

Implement manual cash and bank transactions and reconciliation.

Prevent duplicate payments and duplicate postings.

Maintain approval and audit requirements.

Do not introduce live bank feeds into the MVP.

Acceptance criteria: Customer and supplier balances remain accurate across invoices, payments, adjustments and reversals.
Task 39 — Financial reporting and tax
TASK-39: COMPLETE FINANCIAL REPORTING AND TAX

Complete trial balance, general ledger reports, profit and loss, balance sheet, receivables aging, payables aging, cash reporting and VAT reporting required by approved MVP scope.

Verify calculations against known accounting test datasets.

Complete applicable ZATCA invoicing requirements in coordination with the integration agent.

Acceptance criteria: Financial reports reconcile with underlying journal entries and applicable tax calculations are verified.
Task 40 — Accounting complete verification
TASK-40: VERIFY ACCOUNTING AND FINANCIAL INTEGRITY

Execute end-to-end accounting tests covering garage invoices, spare-parts sales, procurement, stock consumption, expenses, payments, refunds, credit notes, manual reconciliation and financial reporting.

Test duplicate requests, failed transactions, unauthorized approvals, cross-tenant access, period restrictions and migration safety.

Verify every financial event is traceable to its originating business transaction.

Require qualified accounting review before release acceptance.

Acceptance criteria: All mandatory financial integrity tests pass and accounting sign-off is recorded.
PHASE 09 — Customer mobile app and onboarding
Tasks 41–45 · P0 · Mobile and Onboarding Agents
Task 41 — Mobile application foundation
TASK-41: COMPLETE MOBILE APPLICATION FOUNDATION

Audit the existing customer mobile application architecture, screens, navigation, API connectivity, authentication, session handling and supported platforms.

Repair missing foundational functionality.

Implement secure credential storage, loading states, error handling, Arabic and English localization and production environment configuration.

Acceptance criteria: The mobile application builds and connects securely to the correct backend environment.
Task 42 — Customer mobile journeys
TASK-42: COMPLETE CUSTOMER MOBILE BUSINESS WORKFLOWS

Complete registration, profile, vehicle management, insurance policy information, garage discovery, appointments, estimate approvals, repair tracking, communication, invoices, payments, service history, warranty, memberships and feedback.

Connect all required screens to actual backend services.

Verify synchronization between garage dashboard and customer mobile application.

Acceptance criteria: Customers can complete all mandatory MVP mobile journeys using persisted business records.
Task 43 — Unified business onboarding
TASK-43: COMPLETE UNIFIED BUSINESS ONBOARDING

Complete registration for garages, spare-parts businesses and approved basic Fleet and Insurance business types.

Implement CR and VAT information, company verification, tenant creation, branch configuration, employee invitations, roles, business-specific settings and financial defaults.

Implement tenant branding and document templates.

Support approved manual verification when official external access is unavailable.

Acceptance criteria: A new business can become operational without direct developer database intervention.
Task 44 — Subscriptions and business activation
TASK-44: COMPLETE SUBSCRIPTIONS AND BUSINESS ACTIVATION

Audit the existing subscription catalogue and relevant commercial decisions, including PR #239 where applicable.

Implement approved subscription assignments, module entitlements, user limits, branch limits, activation and authorized administrative overrides.

Enforce entitlements on the backend.

Keep unapproved pricing decisions and public pricing publication explicitly pending.

Acceptance criteria: Businesses receive only their approved capabilities and subscription limits are consistently enforced.
Task 45 — Mobile and onboarding verification
TASK-45: VERIFY MOBILE AND BUSINESS ONBOARDING

Execute complete onboarding for every approved business type.

Test employee invitations, roles, tenant configuration, branding and initial operational workflows.

Test mobile journeys on supported Android and iOS devices or appropriate test environments.

Verify notifications, authentication, session recovery and document access.

Prepare store submission requirements and record external approval dependencies.

Acceptance criteria: Mandatory onboarding and mobile scenarios pass, and remaining store or external approval dependencies are documented.
PHASE 10 — Fleet, Insurance and shared modules
Tasks 46–50 · P1 · Product Agents
Task 46 — Basic Fleet management
TASK-46: COMPLETE BASIC FLEET MVP

Implement company profiles, vehicles, employees, drivers, company-to-garage maintenance contracts, memberships, discounts, responsible payer relationships, maintenance requests, company approvals and corporate billing.

Support employee-driven, commercial, rental-related and installment-related vehicle relationships only as needed for maintenance responsibility.

Do not implement full fleet telematics, route optimization or rental management.

Acceptance criteria: A registered company can authorize and manage vehicle maintenance through a contracted garage with correct billing responsibility.
Task 47 — Basic Insurance management
TASK-47: COMPLETE BASIC INSURANCE MVP

Complete insurance policy records, insurer selection, claims intake, accident evidence, garage repair quotations, insurer review, approval, rejection, modification requests, authorized repair tracking, settlement and closure.

Connect communications between insurer, garage and customer.

Support controlled manual processes for unavailable official integrations.

Do not implement the complete insurance marketplace or unauthorized live integrations.

Acceptance criteria: An insurance-related repair can progress from claim intake to authorized repair and settlement closure.
Task 48 — Garage technician management
TASK-48: COMPLETE GARAGE-SCOPED TECHNICIAN MANAGEMENT

Complete technician profiles, specialties, experience, qualifications, shifts, availability, task assignment, labor tracking, productivity, hourly cost, attributable income, supervision, quality observations and training records.

Connect technician activities to job-card execution and workshop reporting.

Do not implement the standalone technician marketplace.

Acceptance criteria: Garage managers can assign, supervise and measure technicians using actual job and time records.
Task 49 — CRM, HR, Sales and Customer Service
TASK-49: COMPLETE SHARED CUSTOMER AND EMPLOYEE MODULES

Complete approved MVP capabilities for CRM, HR, Sales and Customer Service.

Include customer contacts, leads, follow-ups, interaction history, employees, roles, attendance, shifts, quotations, sales orders, customer tickets, complaints and service history.

Reuse existing shared business entities rather than creating duplicated records.

Connect each module to relevant garage and spare-parts workflows.

Acceptance criteria: Required shared customer, sales and employee operations function consistently across approved tenant types.
Task 50 — Mini ERP, Administration, BI, Marketing and AI
TASK-50: COMPLETE REMAINING SHARED MVP MODULES

Complete approved MVP capabilities for Mini ERP, Administration, BI and Analytics, Marketing Hub and AI assistance.

Include branches, business settings, approvals, tenant administration, user management, operational KPIs, reporting, campaign records and approved AI-assisted workflows.

Connect dashboards to actual business data.

Require human review for consequential AI-generated recommendations or actions.

Do not expand into unapproved enterprise features.

Acceptance criteria: Every approved shared-module MVP capability is functional, permission-controlled and verified.
PHASE 11 — Integrations, security and DevOps
Tasks 51–55 · P0 · Integration, Security and DevOps Agents
Task 51 — ZATCA and payment integrations
TASK-51: COMPLETE ZATCA AND PAYMENT INTEGRATIONS

Audit existing ZATCA and payment integration implementations.

Identify applicable invoicing requirements, credentials, certificates, onboarding dependencies and supported payment methods.

Complete authorized integration adapters, request validation, response handling, retries, webhook verification, reconciliation and error reporting.

Test using approved sandbox environments before production activation.

Never simulate successful compliance or payment authorization.

Acceptance criteria: Applicable compliance and payment requirements are verified or explicitly classified as release-blocking external dependencies.
Task 52 — External services and notifications
TASK-52: COMPLETE EXTERNAL SERVICES AND NOTIFICATIONS

Complete approved email, SMS, OTP, push notification and secure document storage integrations.

Review Najm, Taqdeer, TAM, Moroor and Mojaz integration readiness.

Identify official access requirements, credentials, contracts and permitted usage.

Implement approved adapters only where authorized.

Document controlled manual alternatives where applicable.

Keep optional accounting software, social media, Google Business Profile and call-center integrations within approved scope.

Acceptance criteria: Required operational integrations work reliably and unavailable external dependencies are explicitly documented.
Task 53 — Security and compliance audit
TASK-53: COMPLETE SECURITY AND DATA PROTECTION

Audit authentication, authorization, tenant isolation, API security, input validation, file permissions, secrets, dependencies, audit logging and sensitive financial operations.

Assess applicable Saudi data protection requirements.

Repair confirmed critical and high-severity release defects.

Test unauthorized access, privilege escalation, cross-tenant access and malicious input handling.

Use isolated authorized test environments.

Acceptance criteria: Mandatory security tests pass and unresolved compliance requirements have accountable owners.
Task 54 — Cloud infrastructure and CI/CD
TASK-54: COMPLETE CLOUD INFRASTRUCTURE AND RELEASE PIPELINES

Audit development, staging and production infrastructure.

Verify deployment configuration, database connectivity, environment variables, secrets, storage, DNS, SSL, monitoring, backups and rollback procedures.

Repair CI/CD workflows and mandatory checks.

Establish traceability between deployed applications and repository commits.

Do not deploy to production without approval.

Acceptance criteria: A verified release candidate can be built and deployed reproducibly to staging, with rollback and monitoring available.
Task 55 — Performance and reliability
TASK-55: PERFORMANCE AND RELIABILITY OPTIMIZATION

Measure frontend load performance, API response times, database query performance, background processing and concurrent business operations.

Identify bottlenecks using reproducible measurements.

Implement justified optimizations without compromising data integrity or tenant isolation.

Test realistic garage and spare-parts workloads.

Define and verify appropriate performance targets.

Acceptance criteria: Critical workflows satisfy agreed performance and reliability targets under representative MVP workloads.
PHASE 12 — Complete verification and release
Tasks 56–60 · P0 · QA, Architect and Product Owner
Task 56 — Full automated test execution
TASK-56: COMPLETE AUTOMATED TEST VERIFICATION

Run all mandatory frontend, backend, database, integration, E2E, security, migration and recovery tests.

Run production builds, typechecks, lint checks and release gates.

Record commands, environment, commit SHA, exit codes and results.

Investigate failures and uncheckable gates.

Do not disable tests, weaken assertions or modify thresholds simply to obtain passing results.

Acceptance criteria: Every mandatory automated release check passes or remains an explicitly documented release blocker.
Task 57 — Complete live role-based audit
TASK-57: COMPLETE LIVE APPLICATION AUDIT

Use authorized test accounts in the staging or approved test deployment.

Audit every business type, user role, dashboard, sidebar section, subsection, screen and mandatory workflow.

Perform actual data entry, approvals, updates, cancellations and transactions using isolated test records.

Verify persistence, permissions, financial effects, inventory movements and notifications.

Record PASS, FAIL or UNVERIFIED for every scenario.

Capture reproducible evidence and defect details.

Acceptance criteria: Every mandatory MVP capability has current behavioral verification evidence.
Task 58 — Defect resolution and regression
TASK-58: RESOLVE REMAINING MVP DEFECTS

Consolidate findings from all implementation and verification tasks.

Prioritize critical security, data integrity, accounting, operational and release defects.

Implement the smallest safe fixes.

Run targeted regression tests after each fix and full mandatory checks after integration.

Do not close defects without reproduction and verification evidence.

Acceptance criteria: No unresolved critical or high-severity release defect remains, and required MVP capabilities pass regression testing.
Task 59 — Pilot launch and acceptance
TASK-59: PILOT LAUNCH AND USER ACCEPTANCE

Prepare controlled pilot environments for selected garages and spare-parts businesses.

Complete business onboarding, training, operational documentation, customer support procedures and feedback collection.

Verify real representative business workflows with authorized pilot users.

Review customer mobile application, marketing website, public portal, branding, document templates and commercial activation readiness.

Record pilot feedback, defects, acceptance decisions and responsible owners.

Acceptance criteria: Mandatory pilot workflows pass and required business, technical and accounting acceptance is recorded.
Task 60 — Final production release decision
TASK-60: FINAL MVP RELEASE READINESS AND GO/NO-GO

Consolidate all accepted task reports and verification evidence.

Calculate verified MVP completeness separately from full-product completeness using the approved capability registry.

Verify:
- All mandatory MVP capabilities.
- Frontend and backend production builds.
- Required CI checks.
- Database migrations and data-loss protection.
- Backup restoration.
- Tenant isolation and permissions.
- Financial integrity.
- Applicable legal and ZATCA requirements.
- Customer mobile readiness.
- Required integrations.
- Pilot acceptance.
- Monitoring and rollback procedures.
- Final management authorization.
Produce a complete release-readiness report containing verified results, remaining limitations, risks, blockers and required sign-offs.

The release decision must remain NO-GO if any mandatory release condition fails or remains unverified.

Do not deploy, merge or publish without explicit authorization.

Acceptance criteria: An evidence-backed final release decision is available and all required approvals are recorded.
3. Parallel execution strategy
You do not need to execute all 60 tasks sequentially. Once the discovery and architecture baseline is accepted, independent workstreams can operate in parallel.
Database, backend and frontend work can overlap once their contracts are agreed. Security, infrastructure and QA should begin early rather than wait until the end.
4. Suggested developer assignments
Responsible	Tasks
Architect / Orchestrator	01–10, 60
Backend developer	11–20
Mahmoud — Frontend	21–25
Rashed — proposed	26–30
Montsir — proposed	31–35
Finance specialist / Agent	36–40
Mobile developer / Agent	41–45
Shared modules agent	46–50
DevOps / Security	51–55
Independent QA	56–59
These are proposed assignments. Individual developers can own additional tasks based on their availability and skills.
5. Mandatory review prompt after every task
Do not accept an implementation agent's completion report without independent review.
INDEPENDENT TASK ACCEPTANCE REVIEW
Act as an independent SalisAuto architect and QA reviewer.

Review the implementation agent's completed task against its original requirements.

Do not rely solely on the implementation agent's claims.
1. Inspect the actual code changes and Git diff.
2. Verify that changes remain within the assigned scope.
3. Check for unnecessary rewrites, duplicate implementations and regressions.
4. Verify frontend, backend and database consistency.
5. Verify permissions and tenant isolation.
6. Inspect migrations and transaction safety where applicable.
7. Independently run relevant tests and builds.
8. Execute the required business scenarios.
9. Verify every acceptance criterion.
10. Confirm the accuracy of documentation and reported evidence.
Return one decision:

ACCEPTED — All mandatory acceptance criteria verified.

ACCEPTED WITH FOLLOW-UP — Mandatory criteria pass, with documented non-blocking improvements.

REJECTED — Implementation defects, regressions or failed acceptance criteria.

BLOCKED — Required dependency or external access is unavailable.

UNVERIFIED — Evidence is insufficient to establish completion.

Provide:
- Review decision.
- Findings.
- Supporting evidence.
- Required corrections.
- Remaining risks.
- Approved next task.
Do not merge or deploy without explicit authorization.
6. Correction prompt for rejected tasks
TASK CORRECTION AND RE-VERIFICATION
Review the independent acceptance report for the rejected or incomplete SalisAuto task.

Address every confirmed blocking finding.

Do not expand the original scope or modify unrelated modules.

For each finding:
1. Reproduce the problem.
2. Identify its root cause.
3. Implement the smallest safe correction.
4. Add or update regression tests.
5. Verify the original acceptance criteria.
6. Record supporting evidence.
Run all affected tests and required checks.

Return a corrected implementation report showing resolved findings, unresolved findings, changed files, test results and remaining risks.

Submit the task for independent acceptance review again.

Do not mark the task DONE until it is accepted.
7. Start now
Execute the prompts in this initial order:
Session	Prompt	Action
1	00	Establish master instructions
2	01	Complete repository audit
3	Review	Independently accept or reject Task 01
4	02	Branch and PR consolidation
5	03	Documentation audit
6	04	Development environment recovery
7	05	Establish verified baseline
8	06–10	Architecture and final backlog
9 onward	11–55	Controlled parallel implementation
Final sessions	56–60	Verification and release
Total: 63 reusable prompts — 60 implementation tasks, one master instruction, one independent review prompt and one correction prompt.

The 60 tasks are master work packages, not necessarily 60 individual code changes. Tasks 01–10 should reveal the exact remaining gaps and break larger packages into smaller implementation tickets. Current repository status, developer capacity and actual task completion have not been independently reverified in this response.

The first instruction to execute is Prompt 00 followed by Task 01. Do not start broad implementation until the existing work has been identified and preserved.