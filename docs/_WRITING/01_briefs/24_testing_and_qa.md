# Testing and Quality Assurance

SALIS AUTO's QA program combines a documented test strategy (60/30/10 unit/integration/E2E pyramid using Jest + Supertest + Playwright/Cypress), four dated production-readiness reports (Oct 17 2025, Dec 26 2025, Jan 7 2026, plus a system check), a living bugs log carrying critical/high/medium/low buckets, and a Customer Success feedback program backed by quantitative metrics. The October 17 2025 E2E run passed 36/36 modules and produced an "APPROVED FOR DEPLOYMENT" verdict; subsequent Dec 2025 checks identified gaps that were largely closed by Jan 7 2026. Customer-facing CSAT sits at 4.6/5 and NPS at +62, with reporting and mobile both rated 3.8/5 — the two known weak spots flagged for roadmap investment.

## Key facts

- Test pyramid: ~60% unit, ~30% integration, ~10% E2E.
- Unit framework: Jest + ts-jest + Testing Library; coverage thresholds set at 70% branches/functions/lines/statements.
- Integration framework: Supertest against the Express API.
- Latest system check: January 7, 2026 — 246 unique routes in App.tsx, 215 tested via HTTP, 0 × 404, 0 × 500.
- Dec 26 2025 combined health snapshot: Auth 100%, Core APIs 72%, DB Schema 85%, UI/Frontend 95%, AI Accessibility 100%, Security 98%; overall 78%.
- Oct 17 2025 E2E: 36/36 modules PASS, 0 critical, 0 minor — production ready.
- 320+ database tables verified; data integrity confirmed; seeded data present.
- Frontend inventory: 249 page components, 834 button elements, 150+ forms, 500+ cards, 100+ tables.
- 958+ `data-testid` attributes present for E2E hooks.
- Verified seeded credentials: `admin@salisauto.com`, `tech@salisauto.com`, `client@salisauto.com`, `agent@salisauto.com`.
- Critical bugs from Dec 2025 carried into Jan 2026 log: C1 `probation_end_date` column missing on HR employees endpoint, C2 service-bays storage failure, C3 missing `getExpenses` method.
- Missing API routes flagged High: `/api/inventory`, `/api/services`, `/api/parts`; Medium: `/api/loyalty/programs`, `/api/workshop/events`, `/api/ar/overlays`, `/api/analytics/dashboard`, `/api/franchises`.
- Performance: page load < 2 s avg, API response < 500 ms avg; `/api/hr/departments` slow at 1496 ms.
- October 19, 2025 bug-fix milestone: both critical TanStack Query bugs fixed (technicians-list 250-record render failure and detail-view URLs both rooted in `queryKey.join("/")` flattening object filters into `[object Object]`).
- AI accessibility files all passing: `/robots.txt`, `/.well-known/llms.txt`, `/sitemap.xml`, `/openapi.json`, `/.well-known/openapi.json`, `/.well-known/ai-plugin.json`.
- Allowed AI crawlers: GPTBot, Google-Extended, anthropic-ai, PerplexityBot, CCBot.
- CSAT: 4.6/5 (top driver: support responsiveness); NPS: +62 (drivers: usability, support quality).
- Feature rating matrix: Job Scheduling 4.7/5, Inventory 4.6/5, Reporting 3.8/5, Mobile Experience 3.8/5.
- Customer testimonial cohort: Fleet Manager (medium-sized company), Parts Supplier (regional distributor), Independent Garage Owner, Multi-Location Service Center.
- Improvement themes from feedback: advanced/customizable reporting, additional ERP+accounting integrations, mobile experience polish.

## Strategy and framework

The testing pyramid commits 60% of effort to unit tests, 30% to integration, and 10% to E2E. The unit stack is Jest with ts-jest preset, Testing Library for React components, and 70% coverage thresholds across branches/functions/lines/statements enforced in `jest.config.js`. Representative unit suites cover VAT calculation (15% Saudi rate), 15-digit TRN validation, and Drizzle-backed PgStorage methods. Integration tests run against the Express app via Supertest, including authenticated-session cookie management and validation-failure cases. The strategy doc additionally prescribes E2E tooling, CI/CD wiring, and test-data-management practices so isolated data states do not pollute production.

## Reports timeline

The QA timeline traces four major checkpoints. (1) October 17 2025 — Review Summary: 0 TypeScript errors, 200+ API endpoints (no duplicates), 60+ DB tables, 126 TSX files, 39 pages, architect sign-off. (2) October 17 2025 — E2E: 36 modules tested across Auth, Garage/Branch, Job Cards, Appointments, Vehicles (with NHTSA VIN decode), Inventory (`@zxing/library` barcode, TecDoc-ready), Financial (Stripe + PayPal SDK v6), Estimates/POs, Notifications (Twilio + Gmail), Reports/BI, Staff/HR, AI Automation (gpt-5 via Replit connector), Integrations, Security (2FA via speakeasy, audit logs, GDPR, permission overrides), Settings (9 currencies, dark mode, print, undo/redo, keyboard shortcuts), Mobile/Accessibility (PWA, offline, WCAG 2.1 AA, 44×44 touch targets), Search/Filtering — all PASS. (3) December 26 2025 — Comprehensive Test Report: 156+ modules, 320+ tables, surfaced the three critical API bugs and 17 missing routes. (4) January 7 2026 — System Check: 0 × 404, 0 × 500, only minor cleanup remaining (23 console.logs, 4 TODOs, Vite HMR WebSocket warning).

## Open bugs log

The active log carries three critical items still routed to engineering: C1 (run DB migration `ALTER TABLE hr_employee_profiles ADD COLUMN IF NOT EXISTS probation_end_date TIMESTAMP`), C2 (debug `/api/service-bays` storage implementation), C3 (add `getExpenses` to storage interface). High-priority items are the three missing parts/inventory/services API routes. Medium items cover Phase 14 APIs (loyalty programs, workshop events, AR overlays), analytics aggregations, and franchise endpoints. Low items include `/api/obd/diagnostics`, `/api/campaigns`, `/api/saas-plans`, the 23 lingering console.logs, 4 TODOs, mobile WebSocket reconnection, slow PDF export of large tables, and missing `aria-describedby` on DialogContent. The October 19 2025 fix entry documents that two critical issues — Technicians list not rendering despite 250 records arriving from the API, and broken detail views — both traced to `getQueryFn` in `client/src/lib/queryClient.ts` calling `queryKey.join("/")` on arrays containing filter objects, producing `/api/technicians/[object Object]` URLs. The 40-line rewrite supports single-element, query-param, and multi-segment patterns.

## Customer success metrics

The Customer Success Insights team measures the product through CSAT post-support surveys, quarterly NPS surveys, case-study interviews, social media monitoring, in-app feature ratings, and in-app bug submissions. Results: CSAT 4.6/5 driven by support responsiveness; NPS +62 driven by usability and support quality. Feature-by-feature ratings show Job Scheduling 4.7/5 (ease of use, efficiency) and Inventory Management 4.6/5 (accuracy, time savings) leading, with Reporting 3.8/5 and Mobile Experience 3.8/5 trailing. Four testimonial archetypes anchor the qualitative story: a Fleet Manager praising automated scheduling and real-time tracking, a Parts Supplier highlighting inventory-time savings, an Independent Garage Owner endorsing support responsiveness, and a Multi-Location Service Center crediting CRM scalability. The Customer Success action plan establishes a quarterly cross-functional feedback review, a Customer Advisory Board for upcoming-feature previews, a focused customizable-reporting workstream, a dedicated integration-expansion team, in-depth guides for underutilized features, and extended international-time-zone support hours.

## Additional content - 2026-06-15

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

- `testing/testing_strategy.md`
- `testing/test_reports_and_results.md` (T1–T8 feedback sections)
- `testing/bugs_and_issues_log.md`

## Audiences

- QA engineers and SDETs
- Engineering managers planning hardening sprints
- Customer Success / Insights team
- Product managers prioritizing reporting and mobile roadmaps
