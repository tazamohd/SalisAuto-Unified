# Prompt for MiniMax (MiniMax Code)

Your job: fix 19 audit gaps in parts, purchasing and small settings screens. Estimated 33 hours of work in two groups.

REPO AND STACK
You are working in the SalisAuto-Unified repo (GitHub: tazamohd/SalisAuto-Unified), a multi-tenant garage management system for Saudi Arabia.
- app/: React 18, Vite, TypeScript, Tailwind. server/: Node 20, Fastify 5, Drizzle ORM, PostgreSQL 16. packages/contract: shared Zod schemas, RBAC and business rules.
- Money is stored as integer halalas. "Today" and all dates use Asia/Riyadh. Every user-facing string needs Arabic and English.
- Start from the latest main. The code was restructured on 14 Dec 2026 (PR #507): server code now sits in modules/<area>/ service and repository files, the schema in db/schema/*.ts, writers in writers/writers.ts. File names below are hints from before the restructure: search for the real file.

RULES
1. One branch per group (name given below), one DRAFT pull request per group against main. One commit per task ID; start each commit message with the task ID.
2. Never merge, never push to main, never force-push.
3. Do not edit files that other open work owns:
   - job card and workshop screens, including JobCardDetail (another agent owns them);
   - app/src/data/design-nav.ts and the generated screen-to-module map in rbac (PR #500);
   - the files in open fix PRs #491, #493, #494, #495 and #496: db/schema files for invoices, customers, vehicles, parts, job cards and payroll; the invoices, finance-reports, commissions, data-import, portal, workshop and zatca modules; writers/writers.ts; registry/domains/customers.ts.
   If a task needs one of these, stop that task and explain why in the PR.
4. If you need a migration, use the next free number and write "renumber at merge" in the PR: main now holds up to 0182, and seven open PRs claim the next seven numbers (0183 to 0189) once they renumber, so use 0190. PRs #517, #383, #493, #494, #496 and #512 each carry one; #517 carries two.
5. Every server change gets a test. Every screen change keeps Arabic and English strings and works right-to-left.
6. Before opening the PR, run and paste the results: tsc --noEmit in app/ and server/, vitest for the files you touched, the translation check, and scripts/refresh-i18n-coverage.mjs if the coverage snapshot changed.
7. No secrets, keys, passwords or real customer data in code, tests or the PR. Do not change sign-in, two-factor, sessions or other security settings.
8. If a task is unclear, or grows past twice its estimate, stop that task and write the question in the PR instead of guessing.
9. End with a list of every task ID: done or not done, the files changed, and the test added.

GROUP A: branch minimax/parts-purchasing (24.5 h)
- 3.1.1 to 3.1.3 [PP7, RP6, WF5, RPR3, RPR9] Define the open purchase-order statuses once in packages/contract (procurement entity): approved, sent, receiving. Received orders are not open. Use this one list in the procurement reports, the procurement portal (network/Procurement screen) and both dashboards.
- 3.2.1 to 3.2.2 [PP3, RP5] Always value stock at cost (inventory route or service). Parts with no cost count as zero, and the response says how many there are. The stock list shows a warning when any part has no cost.
- 3.4.1 to 3.4.3 [PP6, RP8, G7] Format the dates on the PO list with the app's existing date formatter. The server and the form refuse an expected date before the order date. Flag a PO as overdue when its expected date has passed and it is not received.
- 3.5.1 [PP8, RP7, RPR5] Add a New PO button on the PO list, shown only to roles with procurement create (use the existing permission helper).
- 3.6.1 [RP9] The back link on goods receipt (GoodsReceipt and WorkflowStepper) goes to /purchase-orders.
- 3.7.1 to 3.7.2 [RP10] The technician parts request screen (TechnicianPortalParts) picks parts from the catalogue. The part-requests route resolves the SKU on the server and refuses an issue whose part does not match the request.

GROUP B: branch minimax/small-screens (8.5 h)
- 6.1.1 [FD2] Add a date column to the appointment list.
- 6.1.2 [RD6] On appointments, pick the technician from a list of active technicians instead of typing.
- 6.2.3 [S2] The bays card in the settings hub links to the bay screen.
- 6.3.3 [G7] The inventory screen shows the branch name, not its ID.
- 5.3.2 to 5.3.3 [T5] When a new staff user's name already exists in the organization, the server returns a warning flag (not an error) and the add staff form shows it. Change nothing else in how accounts are created.
