# SALIS AUTO project review and discussion

Started: 2026-10-15 (Asia/Riyadh).
Purpose: Review the project end to end with the owner, record decisions and questions, and create actionable tasks at the end of the conversation.
Status: Initial source reconnaissance; comprehensive review and runtime verification remain in progress.

## Owner instructions
- Cover the project from start to end and discuss it together.
- Keep notes during the conversation.
- Create tasks from the discussion at its end.

## Confirmed initial findings
- README identifies app/, server/, and packages/ as the current product. Other generations include apps-v2/, legacy/, platform/, and site/.
- Main app uses React/Vite; server uses Fastify/Drizzle/PostgreSQL. README incorrectly describes the main server as Express.
- Shared contract contains workshop, money, inventory, procurement, approvals, HR, and loan rules, entities, and permissions.
- Screen folders cover workshop, finance, accounting, inventory, parts, procurement-related portals, CRM, fleet, insurance, HR, compliance, reporting, integrations, public/customer experiences, and administration.
- Shared permissions define 14 roles and separate view/create/edit/delete/approve/export actions. Enforcement and isolation still need current behavioral verification.
- RepositoryProvider initializes with mockRepository and asynchronously selects a data repository. SessionProvider contains live and demo modes. Deployment configuration and actual user experience require verification.
- project-control/STATUS.json is dated 2026-09-04; RELEASE_GATES.json is dated 2026-09-02; BLOCKERS.json is dated 2026-09-03. They contain conflicting readiness evidence and cannot establish current release status.
- Previously referenced docs/AI_PROJECT_HANDOFF.md is absent in this checkout; documentation now has numbered topic directories.
- Tracked-file status was clean when checked with Git filesystem monitoring disabled. No application changes made.

## Review agenda
1. Product vision, first customers, commercial promise, and launch scope.
2. Workshop journey: booking/intake, inspection, estimate, approval, repair, quality control, delivery, invoice, payment, follow-up.
3. Parts, inventory, suppliers, and purchasing.
4. Finance, accounting, tax/invoicing integrations, and reporting.
5. Customer, technician, supplier, and other portals; mobile, Arabic, RTL, accessibility.
6. Staff, roles, organizations, branches, permissions, and audit history.
7. Fleet, insurance, CRM, HR, advanced modules, and external integrations.
8. Deployment, security verification, backup/restore, monitoring, support, migration, and pilot acceptance.
9. Priorities, dependencies, ownership, acceptance evidence, and final tasks.

## Decisions
- No product scope decisions yet.

## Open discussion questions
- Who is the first paying customer, and what must they accomplish on launch day?
- Which capabilities belong in the first release versus later phases?

## Candidate follow-ups (not yet final tasks)
- Reconcile documentation and readiness records against current source and fresh evidence.
- Verify real-data configuration and every step of the core workshop journey.

## Verification limits
- No fresh test suite, live deployment, database isolation, provider delivery, or restore drill has been run in this discussion.
- Semantic search was unavailable because its Windsurf credential was not configured; direct source inspection used instead.
