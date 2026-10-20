# Testing And Quality Assurance

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/testing_and_quality_assurance_v2.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SALIS AUTO's QA program combines a documented test strategy (60/30/10 unit/integration/E2E pyramid using Jest + Supertest + Playwright/Cypress), four dated production-readiness reports (Oct 17 2025, Dec 26 2025, Jan 7 2026, plus a system check), a living bugs log carrying critical/high/medium/low buckets, and a Customer Success feedback program backed by quantitative metrics. The October 17 2025 E2E run passed 36/36 modules and produced an "APPROVED FOR DEPLOYMENT" verdict; subsequent Dec 2025 checks identified gaps that were largely closed by Jan 7 2026. Customer-facing CSAT sits at 4.6/5 and NPS at +62, with reporting and mobile both rated 3.8/5 — the two known weak spots flagged for roadmap investment. - Test pyramid: ~60% unit, ~30% integration, ~10% E2E. - Unit framework: Jest + ts-jest + Testing Library; coverage thresholds set at 70% branches/functions/lines/statements. - Integration framework: Supertest against the Express API.

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/testing_and_quality_assurance_v2.md` as material that belongs in theme `theme_01_saudi_regulatory` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

- Latest system check: January 7, 2026 — 246 unique routes in App.tsx, 215 tested via HTTP, 0 × 404, 0 × 500. - Dec 26 2025 combined health snapshot: Auth 100%, Core APIs 72%, DB Schema 85%, UI/Frontend 95%, AI Accessibility 100%, Security 98%; overall 78%. - Oct 17 2025 E2E: 36/36 modules PASS, 0 critical, 0 minor — production ready. - 320+ database tables verified; data integrity confirmed; seeded data present.

## Connection to the parent theme

- Frontend inventory: 249 page components, 834 button elements, 150+ forms, 500+ cards, 100+ tables. - 958+ `data-testid` attributes present for E2E hooks. - Verified seeded credentials: `admin@salisauto.com`, `tech@salisauto.com`, `client@salisauto.com`, `agent@salisauto.com`. - Critical bugs from Dec 2025 carried into Jan 2026 log: C1 `probation_end_date` column missing on HR employees endpoint, C2 service-bays storage failure, C3 missing `getExpenses` method.

## Differences from existing wave-1 expansions

- Missing API routes flagged High: `/api/inventory`, `/api/services`, `/api/parts`; Medium: `/api/loyalty/programs`, `/api/workshop/events`, `/api/ar/overlays`, `/api/analytics/dashboard`, `/api/franchises`. - Performance: page load < 2 s avg, API response < 500 ms avg; `/api/hr/departments` slow at 1496 ms. - October 19, 2025 bug-fix milestone: both critical TanStack Query bugs fixed (technicians-list 250-record render failure and detail-view URLs both rooted in `queryKey.join("/")` flattening object filters into `[object Object]`). - AI accessibility files all passing: `/robots.txt`, `/.well-known/llms.txt`, `/sitemap.xml`, `/openapi.json`, `/.well-known/openapi.json`, `/.well-known/ai-plugin.json`.

## Open questions raised

- Allowed AI crawlers: GPTBot, Google-Extended, anthropic-ai, PerplexityBot, CCBot. - CSAT: 4.6/5 (top driver: support responsiveness); NPS: +62 (drivers: usability, support quality). - Feature rating matrix: Job Scheduling 4.7/5, Inventory 4.6/5, Reporting 3.8/5, Mobile Experience 3.8/5. - Customer testimonial cohort: Fleet Manager (medium-sized company), Parts Supplier (regional distributor), Independent Garage Owner, Multi-Location Service Center.

## Recommended next steps

- Improvement themes from feedback: advanced/customizable reporting, additional ERP+accounting integrations, mobile experience polish. The testing pyramid commits 60% of effort to unit tests, 30% to integration, and 10% to E2E. The unit stack is Jest with ts-jest preset, Testing Library for React components, and 70% coverage thresholds across branches/functions/lines/statements enforced in `jest.config.js`. Representative unit suites cover VAT calculation (15% Saudi rate), 15-digit TRN validation, and Drizzle-backed PgStorage methods.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_01_saudi_regulatory` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/testing_and_quality_assurance_v2.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
