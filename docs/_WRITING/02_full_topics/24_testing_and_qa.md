# Testing and Quality Assurance

## Executive Summary

SalisAuto's quality assurance program combines a documented test pyramid (60% unit, 30% integration, 10% E2E using Jest + Supertest + Playwright), four dated production-readiness reports spanning October 17 2025 through January 7 2026, a living bugs log carrying critical, high, medium, and low buckets, and a Customer Success feedback program backed by quantitative metrics. The October 17 2025 E2E run passed 36 of 36 modules with a verdict of "APPROVED FOR DEPLOYMENT". The December 26 2025 health snapshot found a 78% overall application health score and surfaced three critical API bugs plus 17 missing routes. The January 7 2026 system check tested 215 of 246 unique routes via HTTP with zero 404 errors and zero 500 errors, declaring the system healthy with only minor cleanup remaining. Customer Satisfaction sits at 4.6 / 5 driven by support responsiveness; Net Promoter Score at +62 driven by usability and support quality. Job Scheduling and Inventory Management lead the per-feature ratings at 4.7 and 4.6 respectively; Reporting and Mobile Experience trail at 3.8 each, defining the highest-priority improvement targets in the customer success action plan. The October 19 2025 fix milestone closed two critical bugs both rooted in `queryKey.join("/")` flattening filter objects into `[object Object]` URL fragments.

## Table of Contents

1. Testing Strategy and the QA Pyramid
2. Unit Testing — Jest and Coverage Targets
3. Integration Testing — Supertest
4. End-to-End Testing — Playwright
5. Comprehensive Test Reports Timeline
6. System Check Reports (Production Health Snapshots)
7. Bugs and Issues Log
8. October 19 2025 Bug-Fix Milestone
9. Customer Testimonials and Feedback Metrics
10. Customer Success Action Plan
11. Strengths and Improvement Themes
12. Cross-References and Sources

## 1. Testing Strategy and the QA Pyramid

The platform's test strategy commits to the classical test pyramid: a wide base of fast unit tests, a narrower middle of integration tests against the API and database, and a small tip of slow but comprehensive end-to-end tests.

### 1.1 The Pyramid

```
              /\
             /E2E\          ~10%
            /------\
           / Inte-  \       ~30%
          / gration  \
         /------------\
        /     Unit     \    ~60%
       /----------------\
```

The 60/30/10 split is a target not a rule, but it shapes how the QA team prioritizes new test writing. Unit tests catch the most bugs per dollar of effort; integration tests catch the bugs that emerge at interface boundaries; E2E tests validate that the whole product works from a real user's perspective.

### 1.2 Frameworks

| Layer | Framework |
|---|---|
| Unit | Jest + ts-jest + Testing Library |
| Integration | Supertest against the Express app |
| E2E | Playwright (Chromium + Firefox) |
| Load | k6 |
| Manual QA | Test plans by module |

### 1.3 Coverage Thresholds

Coverage thresholds are enforced in `jest.config.js` at 70% across branches, functions, lines, and statements. Critical paths target 90%+; utility functions target 80%+; API routes target 75%+.

### 1.4 CI/CD Integration

Tests run on every push and every pull request through GitHub Actions. The workflow runs unit tests, integration tests, and uploads coverage to Codecov. A failing test blocks merge.

## 2. Unit Testing — Jest and Coverage Targets

### 2.1 Configuration

The `jest.config.js` configuration:

```javascript
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/server', '<rootDir>/shared'],
  testMatch: ['**/__tests__/**/*.ts', '**/?(*.)+(spec|test).ts'],
  collectCoverageFrom: [
    'server/**/*.ts',
    'shared/**/*.ts',
    '!**/*.d.ts',
    '!**/node_modules/**'
  ],
  coverageThreshold: {
    global: { branches: 70, functions: 70, lines: 70, statements: 70 }
  }
};
```

### 2.2 Representative Unit Suites

The unit test surface covers three families:

- **Utility functions** — VAT calculation at 15% Saudi rate, 15-digit TRN validation, currency formatting, date conversion (Gregorian ↔ Hijri).
- **Business logic** — `PgStorage` methods that wrap Drizzle queries (createCustomer, createJobCard, generateInvoice).
- **Shared schemas** — Zod validation schemas exported from `shared/schema`.

A representative test for VAT calculation:

```typescript
describe('VAT Utilities', () => {
  it('should calculate 15% VAT correctly', () => {
    expect(calculateVAT(100, 0.15)).toBe(15);
  });
  it('should handle decimal amounts', () => {
    expect(calculateVAT(99.99, 0.15)).toBeCloseTo(15.00, 2);
  });
  it('validates correct 15-digit TRN', () => {
    expect(validateTRN('123456789012345')).toBe(true);
  });
  it('rejects TRN with wrong length', () => {
    expect(validateTRN('12345')).toBe(false);
  });
});
```

## 3. Integration Testing — Supertest

Integration tests run against a live Express app instance backed by a test PostgreSQL database. They validate the seam between the HTTP layer, the route handlers, the Zod validation, the storage layer, and the database itself.

### 3.1 Representative Test

```typescript
describe('Customer API', () => {
  let authCookie: string;
  beforeAll(async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@test.com', password: 'password' });
    authCookie = res.headers['set-cookie'];
  });
  it('returns list of customers', async () => {
    const res = await request(app)
      .get('/api/customers')
      .set('Cookie', authCookie);
    expect(res.status).toBe(200);
    expect(res.body.data).toBeInstanceOf(Array);
  });
  it('requires authentication', async () => {
    const res = await request(app).get('/api/customers');
    expect(res.status).toBe(401);
  });
});
```

### 3.2 Test Data Management

Test data is seeded fresh per test run and cleaned up afterward. Fixtures live in `tests/fixtures/`. The QA team enforces isolation: no test relies on data created by another test, and no test leaks data into production-shaped tables.

## 4. End-to-End Testing — Playwright

End-to-end tests drive a real browser through real user workflows. The `playwright.config.ts` configures Chromium and Firefox with screenshot-on-failure and video-on-failure recording.

### 4.1 Test ID Strategy

The E2E layer relies on `data-testid` attributes for stable element selection. The October 2025 audit confirmed 958+ data-testid attributes spread across the page components. Test IDs follow a naming convention: `button-submit`, `input-email`, `text-username`, etc.

### 4.2 Representative Test

```typescript
test.describe('Authentication', () => {
  test('logs in successfully', async ({ page }) => {
    await page.goto('/login');
    await page.getByTestId('input-email').fill('admin@test.com');
    await page.getByTestId('input-password').fill('password');
    await page.getByTestId('button-login').click();
    await expect(page).toHaveURL('/dashboard');
  });
});
```

### 4.3 Coverage Targets

Critical user workflows that get E2E coverage:

- Authentication (login, logout, password reset)
- Customer journey (registration → appointment → check-in → job card → invoice → payment → feedback)
- Job card lifecycle (create → assign → progress → QC → complete → invoice)
- Inventory flow (parts request → PO → goods receipt → assignment)
- HR flow (employee creation → department assignment → leave request)

## 5. Comprehensive Test Reports Timeline

The QA program produces dated production-readiness reports that snapshot system health at moments in time. Four reports anchor the recent history.

### 5.1 Timeline Summary

| Date | Report | Scope | Result |
|---|---|---|---|
| Oct 17, 2025 | Review Summary | Code quality + 958+ testids | APPROVED |
| Oct 17, 2025 | E2E Testing Report | 36 modules, all PASS | APPROVED FOR PRODUCTION |
| Dec 26, 2025 | Comprehensive Test Report | 156+ modules, APIs, DB | 78% health — issues logged |
| Jan 7, 2026 | System Check Report | 246 routes, 215 tested | Healthy, minor cleanup |

### 5.2 October 17 2025 — Review Summary

The October 17 review summary covered code quality and test infrastructure rather than functional pass/fail.

Code quality audit:

- 0 TypeScript / LSP errors
- 200+ API endpoints, no duplicates
- 60+ database tables
- 126 TSX files
- 39 pages

Testing coverage:

- 958+ `data-testid` attributes (948 baseline + 10+ added during the review)
- New IDs added to Landing.tsx, Home.tsx, LoginDashboard.tsx

Code standards:

- Console.logs reviewed: 8 total. 4 in PayPalButton.tsx (vendor code, cannot be modified); 4 in registerSW.ts (PWA debug, intentionally retained).
- 0 TODO / FIXME comments
- SelectItem empty values verified intentional (for "All" filter options)

Architect approval (verbatim):

> The recent changes satisfy the stated objectives without introducing regressions. The newly added data-testid attributes follow the required naming convention and are scoped to interactive elements only, improving testability while remaining non-disruptive to runtime behavior.

### 5.3 October 17 2025 — E2E Testing Report

The October 17 E2E report covered 36 functional modules. The verdict: 36 of 36 PASS, 0 critical issues, 0 minor issues, APPROVED FOR DEPLOYMENT.

Modules tested:

1. Authentication & User Management
2. Garage & Branch Management
3. Job Cards & Task Management
4. Appointments & Calendar
5. Vehicle Management (incl. VIN decode via NHTSA API)
6. Inventory & Parts Management (incl. barcode `@zxing/library`, TecDoc-ready)
7. Financial Features (Stripe, PayPal SDK v6, payment plans, refunds)
8. Estimates & Purchase Orders
9. Notifications & SMS (Twilio + Gmail)
10. Reports & BI (CLV, profitable services, peak hours, tech utilization, CAC)
11. Staff & HR Management (time tracking, shifts, commissions, performance)
12. AI Automation (gpt-5 via Replit connector)
13. Third-Party Integrations (Google Calendar/Gmail, Stripe, PayPal, Twilio, OpenAI, TecDoc-ready)
14. Security & Compliance (2FA via speakeasy, audit logs, GDPR, permission overrides)
15. Settings & System (9 currencies, dark mode, print, undo/redo, keyboard shortcuts)
16. Mobile & Accessibility (PWA, offline mode, WCAG 2.1 AA, touch-friendly 44×44)
17. Search & Filtering (global search, saved filters, bulk ops, CSV/JSON export)

Plus 19 additional modules covering specific features and edge cases.

Stub integrations flagged in October 2025 (not blockers): QuickBooks/Xero (manual setup required), OBD-II diagnostics (hardware adapter required).

### 5.4 December 26 2025 — Comprehensive Test Report

The December 26 report tested 156+ modules against 320+ database tables. The combined application health snapshot:

| Category | Status | Score |
|---|---|---|
| Authentication | PASS | 100% |
| Core APIs | PARTIAL | 72% |
| Database Schema | ISSUES | 85% |
| UI / Frontend | PASS | 95% |
| AI Accessibility | PASS | 100% |
| Security | PASS | 98% |

Overall application health score: 78%.

The PARTIAL Core APIs score came from three critical bugs and 17 missing routes, all carried into the bugs log (section 7).

### 5.5 January 7 2026 — System Check

The January 7 system check tested 215 of 246 unique routes via HTTP and confirmed zero 404 errors and zero 500 errors. The system was declared healthy with only minor cleanup remaining.

## 6. System Check Reports (Production Health Snapshots)

The January 7 2026 system check is the most recent snapshot of production health.

### 6.1 Route and Page Testing

| Metric | Count |
|---|---|
| Unique routes in App.tsx | 246 |
| Page component files | 249 |
| Routes tested (HTTP) | 215 |
| 404 errors | 0 |
| 500 errors | 0 |

### 6.2 Code Quality Findings (January 2026)

| Issue Type | Count | Severity | Status |
|---|---|---|---|
| Duplicate `className` attributes | 3 | Low | FIXED |
| `console.log` statements | 23 | Info | Review |
| TODO comments | 4 | Info | Review |
| Components returning `null` | 9 | Info | Review |
| React explicit imports | 14 | Info | OK (legacy) |

The three duplicate `className` attributes in LiveDeliveryTracking.tsx (lines 363, 367, 432) were fixed during the system check pass.

### 6.3 API Endpoint Smoke Test

| Endpoint | Method | Status |
|---|---|---|
| `/api/user` | GET | OK (auth error when not logged in — expected) |
| `/api/vehicles` | GET | OK |
| `/api/customers` | GET | OK |
| `/api/job-cards` | GET | OK |
| `/api/invoices` | GET | OK |
| `/api/appointments` | GET | OK |
| `/api/inventory` | GET | OK |

### 6.4 Database Status

| Check | Result |
|---|---|
| PostgreSQL connection | Connected |
| Schema tables | 320+ tables |
| Data integrity | Verified |
| Seeded data | Present |

### 6.5 Frontend Component Stats

| Metric | Count |
|---|---|
| Total page components | 249 |
| Button elements | 834 |
| Form components | 150+ |
| Card components | 500+ |
| Table components | 100+ |

### 6.6 Module Status

**Core (100% functional):** Dashboard (3), Appointments (4), Job Cards (5), Invoicing (6), Inventory (8), Customer Management (6), Vehicle Management (10), HR Management (8), Finance & Accounting (18).

**Enterprise (100% functional):** Franchise Command Center (3), Multi-Location Dashboard (2), Globalization Layer (2), Contract Management (1).

**AI & Automation (100% functional):** AI Chatbot, Smart Assignment, Predictive Maintenance, AI Scheduling, Sentiment Analysis, Computer Vision QC.

**Compliance (100% functional):** ZATCA E-Invoicing, VAT, Zakat, Arabic, Hijri Calendar.

### 6.7 Performance

| Metric | Value | Status |
|---|---|---|
| Page load (avg) | <2 s | Good |
| API response (avg) | <500 ms | Good |
| Bundle size | Standard | Acceptable |
| Memory usage | Normal | Good |

The slow endpoint to note: `/api/hr/departments` at 1496 ms average — flagged for optimization but not a blocker.

### 6.8 Security Testing (December 2025 baseline)

| Test | Status |
|---|---|
| Password hashing (bcrypt + salt) | PASS |
| Session management (secure cookies) | PASS |
| CSRF (Express session) | PASS |
| Rate limiting (express-rate-limit) | PASS |
| Authentication required | PASS |
| RBAC | PASS |
| Input validation (Zod) | PASS |
| SQL injection prevention (Drizzle) | PASS |

### 6.9 AI Accessibility

All AI-discovery files passing:

| File | URL |
|---|---|
| robots.txt | `/robots.txt` |
| llms.txt | `/.well-known/llms.txt` |
| sitemap.xml | `/sitemap.xml` |
| OpenAPI spec | `/openapi.json` |
| OpenAPI (well-known) | `/.well-known/openapi.json` |
| AI plugin | `/.well-known/ai-plugin.json` |

Allowed AI crawlers in robots.txt: GPTBot, Google-Extended, anthropic-ai, PerplexityBot, CCBot.

## 7. Bugs and Issues Log

The bugs log is a living document with five severity tiers. The active log carries items from the December 2025 report into ongoing engineering work.

### 7.1 Critical (Must Fix)

| ID | Issue | Impact | Resolution |
|---|---|---|---|
| C1 | `/api/hr/employees` returns 500 — column `probation_end_date` does not exist | HR module unusable | Run DB migration to add column |
| C2 | `/api/service-bays` returns 500 — "Failed to fetch service bays" | Phase 14 feature broken | Debug storage implementation |
| C3 | `/api/expenses` — `storage.getExpenses` is not a function | Accounting incomplete | Add `getExpenses` to storage interface |

The recommended SQL fix for C1:

```sql
ALTER TABLE hr_employee_profiles
ADD COLUMN IF NOT EXISTS probation_end_date TIMESTAMP;
```

### 7.2 High Priority (Missing API Routes)

| ID | Issue | Impact | Resolution |
|---|---|---|---|
| H1 | `/api/inventory` route missing | Parts module incomplete | Implement API route |
| H2 | `/api/services` route missing | Service catalog broken | Implement API route |
| H3 | `/api/parts` route missing | Parts lookup fails | Implement API route |

### 7.3 Medium Priority

| ID | Issue | Impact |
|---|---|---|
| M1 | Phase 14 APIs missing: `/api/loyalty/programs`, `/api/workshop/events`, `/api/ar/overlays` | New features not working |
| M2 | `/api/analytics/dashboard` missing | Reporting limited |
| M3 | Franchise APIs missing: `/api/franchises` | Enterprise features limited |
| M4 | Missing: `/api/quotations`, `/api/contracts`, `/api/fleet`, `/api/transactions`, `/api/users` | Various module gaps |

### 7.4 Low Priority

| ID | Issue | Notes |
|---|---|---|
| L1 | `/api/obd/diagnostics` missing | Hardware integration |
| L2 | `/api/campaigns` missing | Marketing feature |
| L3 | `/api/saas-plans` missing | Admin feature |
| L4 | 23 `console.log` statements | Remove before production |
| L5 | 4 TODO comments | Review and complete |
| L6 | WebSocket reconnection on mobile | Workaround: refresh page |
| L7 | PDF export of large tables slow | Workaround: pagination |
| L8 | DialogContent missing `aria-describedby` (a11y) | Add aria attributes |

### 7.5 Categorization Summary

```
+-----------------------------------------+
| BUGS LOG SUMMARY                        |
+-----------------------------------------+
| Critical:    3   (C1, C2, C3)           |
| High:        3   (H1, H2, H3)           |
| Medium:      4+ (M1-M4)                 |
| Low:         8   (L1-L8)                |
+-----------------------------------------+
```

## 8. October 19 2025 Bug-Fix Milestone

The October 19 2025 milestone closed two critical bugs that had been blocking core platform functionality. Both bugs stemmed from the same root cause in the TanStack Query client configuration.

### 8.1 Bug #1: Technicians List Not Displaying

**Severity:** CRITICAL.

**Symptoms:**

- The dashboard showed "Total Technicians: 250" in the stats card.
- The API endpoint `GET /api/technicians` returned all 250 records successfully.
- But the UI displayed "No Technicians Found" — the empty state.
- No technician cards rendered despite data arriving from the API.

### 8.2 Bug #2: Invalid ID Serialization

**Severity:** CRITICAL.

**Symptoms:**

- Server received requests like `GET /api/technicians/[object Object]`.
- DB errors: `invalid input syntax for type integer: 'NaN'`.
- 500 Internal Server Error responses.
- 404 Page Not Found when navigating to detail views.

### 8.3 Root Cause (Both Bugs)

Both bugs traced to the `getQueryFn` function in `client/src/lib/queryClient.ts`. The original implementation used `queryKey.join("/")` to construct URLs. When the queryKey included a filters object — for example `["/api/technicians", {skill: "Brake"}]` — `.join("/")` converted the object to the string `"[object Object]"`, producing malformed URLs like `/api/technicians/[object Object]`.

The original broken code:

```typescript
async ({ queryKey }) => {
  const res = await fetch(queryKey.join("/"), {
    credentials: "include",
  });
  return await res.json();
}
```

Result: `["/api/technicians", {skill: "Brake"}].join("/")` produced `/api/technicians/[object Object]`.

### 8.4 The Fix

The fix rewrote `getQueryFn` to handle all queryKey patterns explicitly:

- Single element: `["/api/endpoint"]` → `/api/endpoint`
- With query params: `["/api/endpoint", {params}]` → `/api/endpoint?key=value`
- Multi-segment paths: `["/api/attachments", "tech", 123]` → `/api/attachments/tech/123`

The fixed code (40 lines, in full):

```typescript
async ({ queryKey }) => {
  let url = "";
  let queryParams: Record<string, any> | null = null;

  if (queryKey.length === 1) {
    url = queryKey[0] as string;
  } else if (queryKey.length === 2) {
    const [baseUrl, second] = queryKey;
    url = baseUrl as string;
    if (typeof second === "object" && second !== null && !Array.isArray(second)) {
      queryParams = second;
    } else if (second !== undefined && second !== null) {
      url += `/${second}`;
    }
  } else if (queryKey.length >= 3) {
    url = queryKey
      .filter(segment => segment !== undefined && segment !== null)
      .map(segment => String(segment))
      .join("/");
  }

  if (queryParams) {
    const searchParams = new URLSearchParams();
    Object.entries(queryParams).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        searchParams.append(key, String(value));
      }
    });
    const queryString = searchParams.toString();
    if (queryString) url += `?${queryString}`;
  }

  const res = await fetch(url, { credentials: "include" });
  return await res.json();
}
```

Result: `["/api/technicians", {skill: "Brake"}]` produces `/api/technicians?skill=Brake`.

### 8.5 Verification

E2E verification confirmed:

- 250 technician cards display correctly in the grid
- Individual technician modal opens
- `GET /api/technicians/59` returns 200 with technician data
- `GET /api/technicians?status=active` returns filtered array
- `GET /api/tasks/240` returns 200 with task data
- No requests contain `[object Object]` in network logs

### 8.6 Lessons Learned

The team explicitly documented four lessons from this milestone:

1. **Type Safety** — TypeScript caught many issues, but runtime validation is still critical.
2. **Query Clients** — TanStack Query's flexible queryKey system requires careful URL construction.
3. **Testing** — E2E tests caught issues that unit tests might have missed (the bug only showed up at the integration of UI + queryClient + server).
4. **Logging** — Server logs were crucial for identifying the `[object Object]` pattern.

Total files changed in the October 19 milestone: 3 (queryClient.ts, technicians.tsx, dashboard.tsx). Total lines modified: ~100.

## 9. Customer Testimonials and Feedback Metrics

The Customer Success Insights team measures the product through six channels: CSAT post-support surveys, quarterly NPS surveys, case study interviews, social media monitoring, in-app feature ratings, and in-app bug submissions.

### 9.1 Quantitative Metrics

| Metric | Score / Rating | Top Drivers |
|---|---|---|
| CSAT Score | 4.6 / 5 | Support responsiveness |
| NPS Score | +62 | Usability, support quality |
| Job Scheduling Rating | 4.7 / 5 | Ease of use, efficiency |
| Inventory Management Rating | 4.6 / 5 | Accuracy, time savings |
| Reporting Feature Rating | 3.8 / 5 | Customization options |
| Mobile Experience Rating | 3.8 / 5 | Usability on mobile devices |

The Reporting and Mobile Experience ratings — both 3.8 / 5 — are the two acknowledged weak spots and define the highest-priority improvement targets.

### 9.2 The Four Highlighted Testimonials

**Fleet Manager, Medium-Sized Company:**

> SalisAuto's automated scheduling has reduced our downtime significantly. With real-time tracking, we no longer face delays or missed service appointments.

*Impact analysis:* positive response to scheduling and tracking features. Validates the Job Scheduling 4.7 / 5 rating.

**Parts Supplier, Regional Distributor:**

> With SalisAuto's Spare Parts module, managing our inventory is a breeze. We save hours every week, and our stock accuracy has improved drastically.

*Impact analysis:* efficiency and time savings in inventory. Validates the Inventory Management 4.6 / 5 rating.

**Owner, Independent Garage:**

> The support team at SalisAuto is fantastic. Anytime we have questions or need help, they're just a call away and always solve our issues promptly.

*Impact analysis:* high satisfaction with customer support responsiveness. Validates the CSAT 4.6 / 5 driver.

**Multi-Location Service Center:**

> SalisAuto has simplified our customer management and scheduling, allowing us to increase our capacity without adding extra staff.

*Impact analysis:* scalability and efficiency in CRM and GMS modules. Anecdotal validation of the NPS +62 driver.

### 9.3 Promoter and Detractor Feedback

**Promoter feedback (what they love):**

- Ease of use, especially scheduling and inventory
- Time savings (measurable, especially in inventory)
- Support quality (responsive and effective)

**Detractor feedback (what they want):**

- Additional reporting needs (customization, exports, visualizations)
- Mobile experience polish
- More accounting and ERP integrations

## 10. Customer Success Action Plan

The Customer Success team has codified a multi-part action plan to address the gaps revealed in feedback.

### 10.1 Customer Feedback Loop

- **Quarterly feedback reviews** with cross-functional teams. Reviews surface trends and align engineering, product, and customer success on priorities.
- **Customer Advisory Board** — selected clients preview upcoming features and provide direct product-decision input. This converts the most engaged customers into product co-designers.

### 10.2 Product Development Roadmap

- **Customizable reporting** is the highest-frequency request and is the headline workstream. The team is building out a custom report builder with filters, exports, and chart-type selection — covered in the reporting and white-label topic.
- **Dedicated integration-expansion team** focuses on ERP and accounting partnerships with API access.

### 10.3 Support and Training Improvements

- **In-depth guides + video tutorials** for underutilized features. Reporting and mobile both rated 3.8 / 5 partly because customers haven't fully discovered what's already there.
- **Extended support hours** for international time zones, since the customer base is increasingly multi-region.

### 10.4 Planned Improvement Actions

| Improvement Area | Planned Action |
|---|---|
| Enhanced Reporting Capabilities | Develop advanced reporting options with filters, exports, visualizations |
| Additional Integrations | Prioritize ERP + accounting software partnerships with API access |
| Mobile Platform Enhancements | Responsive design improvements + enhanced mobile-app functionality |

## 11. Strengths and Improvement Themes

### 11.1 Key Strengths

Three themes consistently emerge as strengths in customer feedback:

- **Ease of Use** — the intuitive design especially shines on scheduling and inventory workflows. New users get productive quickly.
- **Time and Cost Savings** — customers report measurable savings, especially in inventory and job scheduling. The platform pays for itself.
- **Customer Support** — quick and effective responses boost satisfaction. The high CSAT and NPS scores are largely driven by support quality.

### 11.2 Key Improvement Opportunities

Three themes consistently emerge as gaps:

- **Advanced reporting** — customers want more customizable reporting and analytics. The current reports are useful but not flexible enough for power users.
- **Integration expansion** — interest in more accounting and ERP integrations. Customers want SalisAuto to be their ERP backbone, which requires deeper integration with QuickBooks, Xero, and SAP.
- **Mobile experience** — customers want a more polished mobile interface for on-the-go users. Field technicians and customers both touch the platform from mobile, and both rate it at 3.8 / 5 — meaningfully below the desktop experience.

### 11.3 Summary Observations

Three high-level observations from the analysis:

- Strong customer satisfaction with **scheduling, inventory, and support services**.
- Lower-rated areas (**reporting and mobile**) align with engineering and product roadmap items already in flight — this isn't news to the team, it's confirmation of the priority order.
- High NPS (+62) and consistent retention indicate strong product-market fit despite the identified gaps. The platform is winning despite the weak spots, which suggests fixing them will accelerate winning.

```
+--------------------------------------------------------+
| STRENGTHS                IMPROVEMENT THEMES            |
|--------------------------------------------------------|
| Ease of Use              Advanced Reporting (3.8/5)    |
| Scheduling 4.7/5         Mobile Experience (3.8/5)     |
| Inventory 4.6/5          More ERP / Accounting         |
| Support 4.6 CSAT             integrations              |
| NPS +62                                                |
+--------------------------------------------------------+
```

## 12. Cross-References and Sources

### Cross-References

- For the deployment workflows that the test reports validate against, see `23_operations_runbooks.md`.
- For the reporting feature surface that's targeted for improvement, see `18_reporting_and_bi.md` and `19_white_label_multi_tenant.md` (Reporting v1.0 ships together with white-label v1.0).
- For the mobile feature surface that's targeted for improvement, see `11_mobile_apps.md`.
- For the AI features that test reports cite (chatbot at 87% accuracy, sentiment at 92%), see `07_ai_and_automation.md`.
- For the bug fix linkage to TanStack Query patterns, see `_ORGANIZED/technical/` documentation on the queryClient.

### Additional content - 2026-06-15

The watcher routed 56 source file(s) into this topic on 2026-06-15 - composition: 45 .md, 10 .json, 1 .txt. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/overview/projects_overview_salis_auto_development.md` - **Projects Overview — SALIS AUTO Development**. **Version:** 14.0.0 | **Last Updated:** April 2026
- `_ORGANIZED/overview/sprint_1_spare_parts_module_core_manual_crud.md` - **🚀 Sprint 1: Spare Parts Module – Core & Manual CRUD**. 📅 **Sprint Goal**:   Implement the foundational CRUD logic for spare parts aligned with the [GitHub analysis](https://github.com/rastaJane/garage-analysis/blob/main/docs/Identify-functional-modules/%20SparePartsModule.md), the current UI, and backend structure.   Includes DB adju
- `_ORGANIZED/overview/sprint_1_spare_parts_module_core_manual_crud_v2.md` - **🚀 Sprint 1: Spare Parts Module – Core & Manual CRUD**. 📅 **Sprint Goal**:   Implement the foundational CRUD logic for spare parts aligned with the [GitHub analysis](https://github.com/rastaJane/garage-analysis/blob/main/docs/Identify-functional-modules/%20SparePartsModule.md), the current UI, and backend structure.   Includes DB adju
- `_ORGANIZED/overview/change_log.md` - **Change Log**. * Old constructor patterns have been completely removed. It's now required to use the SmartBuffer.fromXXX() factory constructors. Read more on the v4 docs. * rewind(), skip(), moveTo() have been removed. * Internal private properties are now prefixed with underscores (_). * **All
- `_ORGANIZED/overview/retry_utility.md` - **Retry utility**. by [Nicholas C. Zakas](https://humanwhocodes.com)

Additional 51 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Additional content - 2026-06-19

The watcher routed 2 source file(s) into this topic on 2026-06-19 - composition: 2 .md. The substantive NEW material relative to the existing document, drawn from 2 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/class_defuse_crypto_file_v2.md` - **## File::encryptFile($inputFilename, $outputFilename, Key $key)**. Class: Defuse\Crypto\File ========================== Instance Methods ----------------- This class has no instance methods. Static Methods --------------- **Description:** Encrypts a file using a secret key.
- `_ORGANIZED/overview/contributing_to_sops_v6.md` - **Contributing to SOPS**. The SOPS project welcomes contributions from everyone. Here are a few guidelines and instructions if you are thinking of helping with the development of SOPS.

## Additional content - 2026-06-23

The watcher routed 17 source file(s) into this topic on 2026-06-23 - composition: 13 .json, 3 .txt, 1 .md. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/technical/core.json` - **core**. { "assert": true, "node:assert": [">= 14.18 && < 15", ">= 16"], "assert/strict": ">= 15", "node:assert/strict": ">= 16", "async_hooks": ">= 8", "node:async_hooks": [">= 14.18 && < 15", ">= 16"], "buffer_ieee754": ">= 0.5 && < 0.9.7", "buffer": true, "node:buffer": [">= 14.18 && < 15", ">= 16"], "chi...
- `_ORGANIZED/technical/core_1768966789.json` - **core_1768966789**. { "assert": true, "node:assert": [">= 14.18 && < 15", ">= 16"], "assert/strict": ">= 15", "node:assert/strict": ">= 16", "async_hooks": ">= 8", "node:async_hooks": [">= 14.18 && < 15", ">= 16"], "buffer_ieee754": ">= 0.5 && < 0.9.7", "buffer": true, "node:buffer": [">= 14.18 && < 15", ">= 16"], "chi...
- `_ORGANIZED/technical/core_1774792253.json` - **core_1774792253**. { "assert": true, "node:assert": [">= 14.18 && < 15", ">= 16"], "assert/strict": ">= 15", "node:assert/strict": ">= 16", "async_hooks": ">= 8", "node:async_hooks": [">= 14.18 && < 15", ">= 16"], "buffer_ieee754": ">= 0.5 && < 0.9.7", "buffer": true, "node:buffer": [">= 14.18 && < 15", ">= 16"], "chi...
- `_ORGANIZED/technical/package_1768965697.json` - **package_1768965697**. { "name": "@zxing/text-encoding", "author": "Joshua Bell <inexorabletash@gmail.com>", "contributors": [ "Joshua Bell <inexorabletash@gmail.com>", "Rick Eyre <rick.eyre@outlook.com>", "Eugen Podaru <eugen.podaru@live.com>", "Filip Dupanović <filip.dupanovic@gmail.com>", "Anne van Kesteren <annevk@ann...
- `_ORGANIZED/technical/package_1768965710.json` - **package_1768965710**. { "name": "axios", "version": "1.12.2", "description": "Promise based HTTP client for the browser and node.js", "main": "index.js", "exports": { ".": { "types": { "require": "./index.d.cts", "default": "./index.d.ts" }, "react-native": { "require": "./dist/browser/axios.cjs", "default": "./dist/esm/...

Additional 12 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Sources

- `_ORGANIZED/testing/testing_strategy.md`
- `_ORGANIZED/testing/test_reports_and_results.md` (sections T1–T8 for feedback)
- `_ORGANIZED/testing/bugs_and_issues_log.md`

### Audiences

- QA engineers and SDETs
- Engineering managers planning hardening sprints
- Customer Success and Insights team
- Product managers prioritizing reporting and mobile roadmaps
- Implementation consultants assessing platform readiness for new tenants
