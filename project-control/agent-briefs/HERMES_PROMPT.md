# Prompt for Hermes

Your job: fix 4 audit gaps in staff records, workshop bays and new-organization defaults, and write the release plan. Estimated 23 hours of work in two groups.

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
- Another agent (MiniMax) is also working on branch minimax/small-screens. It adds a duplicate-name warning to createStaffUser and AddStaffModal (task 5.3.2), and edits the appointment form (task 6.1.2). Keep your changes to those two places small and separate, so a rebase is easy. Put the bay picker in its own component.
- Task 7.3.1 is a written document only. Do not log in to, change or deploy to any server, VPS, database or hosting account.

GROUP A: branch hermes/staff-records (8 h)
- 5.1.1 [T2, RH7] Creating a staff account also creates or links an employee record, in one database transaction. If the employee step fails, no account is left behind. Test both paths. If this needs a change to the payroll schema file (owned by an open fix PR), stop and explain in the PR.
- 5.1.2 [T2, RH7] A script that links the 14 existing staff accounts that have no employee record. It runs as a dry run by default and prints what it would change; it writes only with an explicit flag. Test it on sample data. Do not run it against any real database.

GROUP B: branch hermes/bays-defaults-release (15 h)
- 6.1.3 [RD6] Link appointments to the bays table: a migration that adds the link and moves the existing bay text into it, matching by name per organization. Rows that do not match stay empty and are counted in the migration output. Test the move.
- 6.1.4 [RD6] A bay picker on the appointment form that lists the organization's bays, in its own component, with Arabic and English labels.
- 6.2.1 [S2] When an organization is created, seed default bays and message templates (Arabic and English). Test that a new organization gets them and that seeding twice does not duplicate them.
- 6.2.2 [S2] A backfill that adds those defaults to existing organizations that have none, and skips those that already have some. Dry run by default, like 5.1.2.
- 7.3.1 [G2, G3] Write docs/release/RELEASE_PLAN.md: how to back up the database before a release, how to roll back the app and the migrations, what to monitor in the first 24 hours, and which alerts to set. Base it on how the repo builds and deploys today (Dockerfiles, scripts, CI). Mark every step you could not confirm from the repo as "to confirm".
