# Mobile Applications Phase 8 Native Suite Phase 11

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_03_devops_engineering`. Source: `_ORGANIZED/overview/mobile_applications_phase_8_native_suite_phase_11_pwa.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SalisAuto's mobile surface is split across two implementation phases. Phase 8 delivers three React Native (Expo) native apps — Technician, Customer, and Manager Dashboard — covering iOS and Android with Firebase Cloud Messaging, biometric auth, 2FA for managers, offline sync queue, and a dedicated `/api/mobile/*` API namespace. Phase 11 adds companion Progressive Web Apps (`/customer-app`, `/technician-app`) for users who do not install native binaries, with installable PWA manifest, service-worker offline, and Web Push. Implementation follows a 24-week roadmap (Foundation → Technician → Customer → Manager → Testing & Launch) and is held to defined success metrics: 80%+ technician adoption, 40%+ of appointments booked via the customer app, 90%+ DAU among managers, and a 4.5+ star app-store rating overall. - 3 native apps: Technician, Customer, Manager Dashboard - Framework: React Native (Expo) on iOS + Android - Companion PWAs at `/customer-app` and `/technician-app` (Phase 11) - Push:

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/mobile_applications_phase_8_native_suite_phase_11_pwa.md` as material that belongs in theme `theme_03_devops_engineering` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

Stack: React Query + AsyncStorage; JWT auth with biometric fallback. Representative endpoints: `GET /api/mobile/technician/jobs`, `PATCH /api/mobile/technician/jobs/:id`, `POST /api/mobile/technician/time-entries`, `POST /api/mobile/uploads`, `GET /api/mobile/parts/scan/:barcode`. Customer-facing visibility, booking, and payments. Features: appointment management (browse slots, book, reschedule, reminders); live service tracking with real-time progress, push notifications, ETA, and visible technician notes; vehicle management (multiple vehicles, per-vehicle service history, maintenance reminders, digital walkaround photos); invoices and payments (pending/past invoices, Stripe and PayPal, saved methods, receipt download); reviews and ratings (text, service photos, referral code sharing).

## Connection to the parent theme

Endpoints include `GET /api/mobile/customer/vehicles`, `GET|POST /api/mobile/customer/appointments`, `GET /api/mobile/customer/invoices`, `POST /api/mobile/payments`, `GET /api/mobile/customer/tracking/:jobId`, `POST /api/mobile/customer/reviews`. Real-time KPIs, approvals, and team management on mobile. Surfaces: revenue dashboard, active job count, technician utilization, CSAT, daily/weekly/monthly trends; approval workflows for estimates, time-off, refunds, and safety incident reviews; team management (schedules, urgent job assignment, time-clock monitoring, performance metrics); financial reports (profit margins, revenue by service type, outstanding invoices, commission summaries); alerts for safety/compliance criticals, appointment confirmations needed, low stock, and customer complaints. Auth combines biometrics with mandatory 2FA.

## Differences from existing wave-1 expansions

Endpoints: `GET /api/mobile/manager/dashboard`, `GET|PATCH /api/mobile/manager/approvals[/:id]`, `GET /api/mobile/manager/team`, `GET /api/mobile/manager/reports`, `GET /api/mobile/manager/alerts`. Authentication uses JWT with refresh tokens plus biometric (Face ID / Touch ID / Fingerprint); managers are required to use 2FA. Sessions warn before timeout. The offline sync queue accumulates operations (`type`, `data`, `timestamp`) and flushes sequentially via `api.execute(op)` once online, marking each as synced.

## Open questions raised

Push notifications run on Firebase Cloud Messaging across iOS and Android with role-specific categories. Real-time updates use WebSockets with a polling fallback and automatic reconnection. | Phase | Duration | Scope | |---|---|---| | 1 — Foundation | 4 wk | RN+Expo project, shared auth, design-system parity, push infra | | 2 — Technician App | 6 wk | Job UI, camera + scanner, time tracking, offline mode | | 3 — Customer App | 6 wk | Booking, live tracking, Stripe, vehicle management | | 4 — Manager App | 4 wk | KPI dashboard, approvals, team management, reports | | 5 — Testing & Launch | 4 wk | E2E, beta, App Store + Play submission | Success targets: Technician adoption 80%+, customer-app appointments 40%+, manager DAU 90%+, overall store rating 4.5+ stars. Technical considerations cover keychain-stored tokens, SSL pinning, encrypted local storage, lazy loading, image optimization, background sync scheduling, battery optimization, and accessibility (screen reader, high contrast, adjustable fonts, future voice commands).

## Recommended next steps

Phase 11 PWAs mirror role feature sets through installable manifests, service-worker offline, and Web Push. The watcher routed 170 source file(s) into this topic on 2026-06-15 - composition: 150 .md, 16 .txt, 4 .json. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_03_devops_engineering` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/mobile_applications_phase_8_native_suite_phase_11_pwa.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_03_devops_engineering/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_03_devops_engineering/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
