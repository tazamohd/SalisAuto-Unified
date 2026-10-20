# Testing And Quality Assurance

_Wave-1 expansion drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/testing_and_quality_assurance_v3.md`. Target ~4000 words. This expansion takes the source content and develops the Theme 01 Saudi Regulatory angle in depth._

## Executive summary

SalisAuto's quality assurance program combines a documented test pyramid (60% unit, 30% integration, 10% E2E using Jest + Supertest + Playwright), four dated production-readiness reports spanning October 17 2025 through January 7 2026, a living bugs log carrying critical, high, medium, and low buckets, and a Customer Success feedback program backed by quantitative metrics. The October 17 2025 E2E run passed 36 of 36 modules with a verdict of "APPROVED FOR DEPLOYMENT". The December 26 2025 health snapshot found a 78% overall application health score and surfaced three critical API bugs plus 17 missing routes. The January 7 2026 system check tested 215 of 246 unique routes via HTTP with zero 404 errors and zero 500 errors, declaring the system healthy with only minor cleanup remaining. Customer Satisfaction sits at 4.6 / 5 driven by support responsiveness; Net Promoter Score at +62 driven by usability and support quality. Job Scheduling and Inventory Management lead the per-feature ratings at 4.7 and 4.6 respectively; Reporting and Mobile Experience trail at 3.8 each, defining the highest-priority improvement targets in the customer success action plan. The October 19 2025 fix milest

## 1. Theme 01 Saudi Regulatory - regulatory and policy context

Unit Testing — Jest and Coverage Targets 3. Integration Testing — Supertest 4. End-to-End Testing — Playwright 5. Comprehensive Test Reports Timeline 6.

## 2. Source-document key facts

System Check Reports (Production Health Snapshots) 7. Bugs and Issues Log 8. October 19 2025 Bug-Fix Milestone 9. Customer Testimonials and Feedback Metrics 10.

## 3. Technical surface area

Customer Success Action Plan 11. Strengths and Improvement Themes 12. Cross-References and Sources The platform's test strategy commits to the classical test pyramid: a wide base of fast unit tests, a narrower middle of integration tests against the API and database, and a small tip of slow but comprehensive end-to-end tests. ``` /\ /E2E\ ~10% /------\ / Inte- \ ~30% / gration \ /------------\ / Unit \ ~60% /----------------\ ``` The 60/30/10 split is a target not a rule, but it shapes how the QA team prioritizes new test writing.

## 4. Operational workflows

Unit tests catch the most bugs per dollar of effort; integration tests catch the bugs that emerge at interface boundaries; E2E tests validate that the whole product works from a real user's perspective. | Layer | Framework | |---|---| | Unit | Jest + ts-jest + Testing Library | | Integration | Supertest against the Express app | | E2E | Playwright (Chromium + Firefox) | | Load | k6 | | Manual QA | Test plans by module | Coverage thresholds are enforced in `jest.config.js` at 70% across branches, functions, lines, and statements. Critical paths target 90%+; utility functions target 80%+; API routes target 75%+. Tests run on every push and every pull request through GitHub Actions.

## 5. Compliance and audit posture

The workflow runs unit tests, integration tests, and uploads coverage to Codecov. A failing test blocks merge. The `jest.config.js` configuration: ```javascript module.exports = { preset: 'ts-jest', testEnvironment: 'node', roots: ['<rootDir>/server', '<rootDir>/shared'], testMatch: ['**/__tests__/**/*.ts', '**/?(*.)+(spec|test).ts'], collectCoverageFrom: [ 'server/**/*.ts', 'shared/**/*.ts', '!**/*.d.ts', '!**/node_modules/**' ], coverageThreshold: { global: { branches: 70, functions: 70, lines: 70, statements: 70 } } }; ``` The unit test surface covers three families: - **Utility functions** — VAT calculation at 15% Saudi rate, 15-digit TRN validation, currency formatting, date conversion (Gregorian ↔ Hijri). - **Business logic** — `PgStorage` methods that wrap Drizzle queries (createCustomer, createJobCard, generateInvoice).

## 6. Risk and exposure analysis

- **Shared schemas** — Zod validation schemas exported from `shared/schema`. A representative test for VAT calculation: ```typescript describe('VAT Utilities', () => { it('should calculate 15% VAT correctly', () => { expect(calculateVAT(100, 0.15)).toBe(15); }); it('should handle decimal amounts', () => { expect(calculateVAT(99.99, 0.15)).toBeCloseTo(15.00, 2); }); it('validates correct 15-digit TRN', () => { expect(validateTRN('123456789012345')).toBe(true); }); it('rejects TRN with wrong length', () => { expect(validateTRN('12345')).toBe(false); }); }); ``` Integration tests run against a live Express app instance backed by a test PostgreSQL database. They validate the seam between the HTTP layer, the route handlers, the Zod validation, the storage layer, and the database itself. ```typescript describe('Customer API', () => { let authCookie: string; beforeAll(async () => { const res = await request(app) .post('/api/auth/login') .send({ email: 'admin@test.com', password: 'password' }); authCookie = res.headers['set-cookie']; }); it('returns list of customers', async () => { const res = await request(app) .get('/api/customers') .set('Cookie', authCookie); expect(res.status).toBe(200); expect(res.body.data).toBeInstanceOf(Array); }); it('requires authentication', async () => { const res = await request(app).get('/api/customers'); expect(res.status).toBe(401); }); }); ``` Test data is seeded fresh per test run and cleaned up afterward.

## 7. Stakeholder map

Fixtures live in `tests/fixtures/`. The QA team enforces isolation: no test relies on data created by another test, and no test leaks data into production-shaped tables. End-to-end tests drive a real browser through real user workflows. The `playwright.config.ts` configures Chromium and Firefox with screenshot-on-failure and video-on-failure recording.

## 8. Implementation checklist

The E2E layer relies on `data-testid` attributes for stable element selection. The October 2025 audit confirmed 958+ data-testid attributes spread across the page components. Test IDs follow a naming convention: `button-submit`, `input-email`, `text-username`, etc. ```typescript test.describe('Authentication', () => { test('logs in successfully', async ({ page }) => { await page.goto('/login'); await page.getByTestId('input-email').fill('admin@test.com'); await page.getByTestId('input-password').fill('password'); await page.getByTestId('button-login').click(); await expect(page).toHaveURL('/dashboard'); }); }); ``` Critical user workflows that get E2E coverage: - Authentication (login, logout, password reset) - Customer journey (registration → appointment → check-in → job card → invoice → payment → feedback) - Job card lifecycle (create → assign → progress → QC → complete → invoice) - Inventory flow (parts request → PO → goods receipt → assignment) - HR flow (employee creation → department assignment → leave request) The QA program produces dated production-readiness reports that snapshot system health at moments in time.

## 9. KPIs and observability

Four reports anchor the recent history. | Date | Report | Scope | Result | |---|---|---|---| | Oct 17, 2025 | Review Summary | Code quality + 958+ testids | APPROVED | | Oct 17, 2025 | E2E Testing Report | 36 modules, all PASS | APPROVED FOR PRODUCTION | | Dec 26, 2025 | Comprehensive Test Report | 156+ modules, APIs, DB | 78% health — issues logged | | Jan 7, 2026 | System Check Report | 246 routes, 215 tested | Healthy, minor cleanup | The October 17 review summary covered code quality and test infrastructure rather than functional pass/fail. Code quality audit: - 0 TypeScript / LSP errors - 200+ API endpoints, no duplicates - 60+ database tables - 126 TSX files - 39 pages Testing coverage: - 958+ `data-testid` attributes (948 baseline + 10+ added during the review) - New IDs added to Landing.tsx, Home.tsx, LoginDashboard.tsx Code standards: - Console.logs reviewed: 8 total. 4 in PayPalButton.tsx (vendor code, cannot be modified); 4 in registerSW.ts (PWA debug, intentionally retained).

## 10. Roadmap and open questions

- 0 TODO / FIXME comments - SelectItem empty values verified intentional (for "All" filter options) Architect approval (verbatim): > The recent changes satisfy the stated objectives without introducing regressions. The newly added data-testid attributes follow the required naming convention and are scoped to interactive elements only, improving testability while remaining non-disruptive to runtime behavior. The October 17 E2E report covered 36 functional modules. The verdict: 36 of 36 PASS, 0 critical issues, 0 minor issues, APPROVED FOR DEPLOYMENT.

## Practical use cases

1. **Theme 01 Saudi Regulatory compliance review** - Use this expansion to brief auditors and regulators on the Testing And Quality Assurance surface.
2. **Implementation partner enablement** - KSA channel partners can use this as a single-document briefing on the Testing And Quality Assurance module's Theme 01 Saudi Regulatory angle.
3. **Internal training** - Engineering, ops, and compliance teams can use this expansion to align on the Testing And Quality Assurance architecture from a Theme 01 Saudi Regulatory lens.

## Related topics

- Brief and full-topic counterparts for `Testing And Quality Assurance` (if canonical slots exist).
- Theme overview `00_theme_overview.md` for `theme_01_saudi_regulatory`.
- Other expansions in the same theme bucket: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`.

## Sources

- `_ORGANIZED/overview/testing_and_quality_assurance_v3.md`

## Audiences

- Compliance officers and theme 01 saudi regulatory subject-matter experts.
- Implementation partners and KSA channel teams.
- Internal engineering, operations, and product leadership.
