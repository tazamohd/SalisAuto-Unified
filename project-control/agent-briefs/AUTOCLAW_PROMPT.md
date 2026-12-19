# Prompt for AutoClaw

Your job: write the end-to-end tests for 9 MVP scenarios that have never been tested, plus the test data they need. Estimated 31 hours on one branch. This job is tests only: do not fix app code.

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

EXTRA RULES FOR THIS JOB
- Tests only. Do not change app or server code to make a test pass. When a scenario fails, keep the test, mark it test.fixme with a one-line note of what failed, and list it in the PR.
- Follow the existing Playwright tests under app/e2e: same folder, helpers and naming. Name each file after its scenario, for example fd3-appointment-reschedule.spec.ts.
- Tests must run against a local dev server with the seeded test data. Staging is not ready yet, so do not point tests at staging or production, and do not log in to any server.
- Other agents are changing the appointment form (bay picker, duration) and some workshop screens. Find elements by role and visible label (Arabic and English), not by CSS class, so the tests survive those changes.
- Skip FI8 (ZATCA QR): it waits on the ZATCA work.

GROUP A: branch autoclaw/e2e-mvp-scenarios (31 h)
- 8.1.1 A seed script for end-to-end test data: one test organization, one user per role (owner, front desk, service advisor, technician, storekeeper, accountant, HR), customers, vehicles, parts, bays and one open job card. Made-up data only. It can be run again safely and never runs against production.
- 8.2.2 [FD3] Front desk creates an appointment, then reschedules it.
- 8.2.4 [W7] Inspection photos are added to a job card and shown on it.
- 8.2.8 [RT6] A technician clocks in and the job timer starts and stops.
- 8.2.10 [RA6] An estimate is created and sent to the customer.
- 8.2.12 [RH13] HR approves and declines a leave request, and the employee sees the decision.
- 8.2.14 [WF2] An appointment is checked in and becomes a job card.
- 8.2.16 [WF9] An approval that waits too long is escalated to the next person.
- 8.2.18 [WF10] Work the customer declined shows up for follow-up.
- 8.2.20 [WF14] Day close totals the day and locks it.
Each test is about 3 hours. If the plan's wording of a scenario does not match what the app offers, test what the app does and write the difference in the PR.
