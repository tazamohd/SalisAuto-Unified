# Mobile Applications — Phase 8 Native Suite + Phase 11 PWA

## Executive Summary

SalisAuto's mobile surface is split across two implementation phases. Phase 8 delivers three React Native (Expo) native apps — Technician, Customer, and Manager Dashboard — covering iOS and Android with Firebase Cloud Messaging, biometric auth, 2FA for managers, offline sync queue, and a dedicated `/api/mobile/*` API namespace. Phase 11 adds companion Progressive Web Apps (`/customer-app`, `/technician-app`) for users who do not install native binaries, with installable PWA manifest, service-worker offline, and Web Push. Implementation follows a 24-week roadmap (Foundation → Technician → Customer → Manager → Testing & Launch) and is held to defined success metrics: 80%+ technician adoption, 40%+ of appointments booked via the customer app, 90%+ DAU among managers, and a 4.5+ star app-store rating overall.

## Key Facts

- 3 native apps: Technician, Customer, Manager Dashboard
- Framework: React Native (Expo) on iOS + Android
- Companion PWAs at `/customer-app` and `/technician-app` (Phase 11)
- Push: Firebase Cloud Messaging (iOS + Android); Web Push on PWA where supported
- Push token storage: shared `pushNotificationTokens` table (`platform = web` for PWA)
- Auth: JWT with refresh + biometric (Face ID / Touch ID / Fingerprint)
- 2FA mandatory for managers; session timeout with warning
- Camera stack: `react-native-camera`, `react-native-vision-camera` + MLKit
- Customer payments: Stripe React Native SDK + PayPal
- Manager charts: Victory Native
- Maps: React Native Maps (customer app)
- API namespace: `/api/mobile/*` (technician/customer/manager subpaths)
- Real-time updates: WebSocket primary, polling fallback, automatic reconnection
- Offline sync queue keyed on operation type + timestamp, auto-flushes when online
- Push categories: Job status (Customers), New assignments (Technicians), Approval requests (Managers), Critical alerts (All)
- Security: API tokens in secure keychain, SSL pinning, encrypted local storage, regular audits
- Distribution: Apple App Store + Google Play + enterprise distribution + white-label for franchises
- 24-week roadmap split into 5 phases (4/6/6/4/4 weeks)
- Success metrics: 80% tech adoption, 40% app bookings, 90% manager DAU, 4.5+ stars
- Analytics: Mixpanel (behavior), Sentry (crashes), performance + engagement metrics
- Accessibility: screen reader support, high contrast, adjustable fonts, voice commands (future)

## App 1 — Technician Mobile

Purpose: manage assigned job cards, capture media, scan parts, and track time on the shop floor. Features cover job-card management (view assigned, update In Progress/Completed, labor time, parts used), photo/video capture with damage-annotation markup auto-uploaded to the job card, barcode/QR scanning for parts lookup and VIN scanning, time tracking (clock in/out, job-specific, break management, daily summary), and an offline mode that stores work locally and syncs when reconnected. Stack: React Query + AsyncStorage; JWT auth with biometric fallback. Representative endpoints: `GET /api/mobile/technician/jobs`, `PATCH /api/mobile/technician/jobs/:id`, `POST /api/mobile/technician/time-entries`, `POST /api/mobile/uploads`, `GET /api/mobile/parts/scan/:barcode`.

## App 2 — Customer Mobile

Customer-facing visibility, booking, and payments. Features: appointment management (browse slots, book, reschedule, reminders); live service tracking with real-time progress, push notifications, ETA, and visible technician notes; vehicle management (multiple vehicles, per-vehicle service history, maintenance reminders, digital walkaround photos); invoices and payments (pending/past invoices, Stripe and PayPal, saved methods, receipt download); reviews and ratings (text, service photos, referral code sharing). Endpoints include `GET /api/mobile/customer/vehicles`, `GET|POST /api/mobile/customer/appointments`, `GET /api/mobile/customer/invoices`, `POST /api/mobile/payments`, `GET /api/mobile/customer/tracking/:jobId`, `POST /api/mobile/customer/reviews`.

## App 3 — Manager Dashboard Mobile

Real-time KPIs, approvals, and team management on mobile. Surfaces: revenue dashboard, active job count, technician utilization, CSAT, daily/weekly/monthly trends; approval workflows for estimates, time-off, refunds, and safety incident reviews; team management (schedules, urgent job assignment, time-clock monitoring, performance metrics); financial reports (profit margins, revenue by service type, outstanding invoices, commission summaries); alerts for safety/compliance criticals, appointment confirmations needed, low stock, and customer complaints. Auth combines biometrics with mandatory 2FA. Endpoints: `GET /api/mobile/manager/dashboard`, `GET|PATCH /api/mobile/manager/approvals[/:id]`, `GET /api/mobile/manager/team`, `GET /api/mobile/manager/reports`, `GET /api/mobile/manager/alerts`.

## Shared Infrastructure & Offline Sync

Authentication uses JWT with refresh tokens plus biometric (Face ID / Touch ID / Fingerprint); managers are required to use 2FA. Sessions warn before timeout. The offline sync queue accumulates operations (`type`, `data`, `timestamp`) and flushes sequentially via `api.execute(op)` once online, marking each as synced. Push notifications run on Firebase Cloud Messaging across iOS and Android with role-specific categories. Real-time updates use WebSockets with a polling fallback and automatic reconnection.

## 24-Week Roadmap & Success Metrics

| Phase | Duration | Scope |
|---|---|---|
| 1 — Foundation | 4 wk | RN+Expo project, shared auth, design-system parity, push infra |
| 2 — Technician App | 6 wk | Job UI, camera + scanner, time tracking, offline mode |
| 3 — Customer App | 6 wk | Booking, live tracking, Stripe, vehicle management |
| 4 — Manager App | 4 wk | KPI dashboard, approvals, team management, reports |
| 5 — Testing & Launch | 4 wk | E2E, beta, App Store + Play submission |

Success targets: Technician adoption 80%+, customer-app appointments 40%+, manager DAU 90%+, overall store rating 4.5+ stars. Technical considerations cover keychain-stored tokens, SSL pinning, encrypted local storage, lazy loading, image optimization, background sync scheduling, battery optimization, and accessibility (screen reader, high contrast, adjustable fonts, future voice commands). Phase 11 PWAs mirror role feature sets through installable manifests, service-worker offline, and Web Push.

## Additional content - 2026-06-15

The watcher routed 170 source file(s) into this topic on 2026-06-15 - composition: 150 .md, 16 .txt, 4 .json. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/overview/introduction_and_overview_salisauto_platform.md` - **Introduction and Overview: SalisAuto Platform**. **Introduction and Overview: SalisAuto Platform**
- `_ORGANIZED/overview/introduction_to_salisauto.md` - **Introduction to SalisAuto**. **Introduction to SalisAuto**
- `_ORGANIZED/overview/key_features_of_salisauto.md` - **Key Features of SalisAuto**. SaaS cloud based workshop management platform for bike or car garages. The simplest way to create jobcard, invoices. Bring back your customers with auto-reminders. Keep track of service quality with service feedback.
- `_ORGANIZED/overview/salis_auto_enhanced_notification_system.md` - **SALIS AUTO - Enhanced Notification System**. **Version:** 1.0   **Last Updated:** November 3, 2025   **Status:** Partially Implemented
- `_ORGANIZED/overview/phases_5_8_implementation_plan.md` - **Phases 5-8 Implementation Plan**. **Status:** Planning complete, ready for implementation   **Approach:** UI-first with mock data, backend integration later   **Design System:** SALIS AUTO monochrome (bg-gray-50 dark:bg-salis-black)

Additional 165 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Additional content - 2026-06-15

The watcher routed 2 source file(s) into this topic on 2026-06-15 - composition: 2 .md. The substantive NEW material relative to the existing document, drawn from 2 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/mobile_applications_phase_8_native_suite_phase_11_pwa.md` - **Mobile Applications — Phase 8 Native Suite + Phase 11 PWA**. SalisAuto's mobile surface is split across two implementation phases. Phase 8 delivers three React Native (Expo) native apps — Technician, Customer, and Manager Dashboard — covering iOS and Android with Firebase Cloud Messaging, biometric auth, 2FA for managers, offline sync queue, and a dedicated `...
- `_ORGANIZED/overview/mobile_applications_phase_8_native_suite_phase_11_pwa_companions_v2.md` - **Mobile Applications — Phase 8 Native Suite & Phase 11 PWA Companions**. SalisAuto's mobile surface is split across two implementation phases, each addressing a distinct distribution channel. Phase 8 delivers three React Native (Expo) native applications targeting iOS and Android: a Technician app for shop-floor work (job cards, camera + scanner, time clock, offline mode...

## Additional content - 2026-06-18

The watcher routed 4 source file(s) into this topic on 2026-06-18 - composition: 4 .md. The substantive NEW material relative to the existing document, drawn from 4 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/mobile_applications_phase_8_native_suite_phase_11_pwa_v2.md` - **Mobile Applications — Phase 8 Native Suite + Phase 11 PWA**. SalisAuto's mobile surface is split across two implementation phases. Phase 8 delivers three React Native (Expo) native apps — Technician, Customer, and Manager Dashboard — covering iOS and Android with Firebase Cloud Messaging, biometric auth, 2FA for managers, offline sync queue, and a dedicated `...
- `_ORGANIZED/overview/mobile_applications_phase_8_native_suite_phase_11_pwa_companions_v3.md` - **Mobile Applications — Phase 8 Native Suite & Phase 11 PWA Companions**. SalisAuto's mobile surface is split across two implementation phases, each addressing a distinct distribution channel. Phase 8 delivers three React Native (Expo) native applications targeting iOS and Android: a Technician app for shop-floor work (job cards, camera + scanner, time clock, offline mode...
- `_ORGANIZED/overview/mobile_applications_phase_8_native_suite_phase_11.md` - **Mobile Applications Phase 8 Native Suite Phase 11**. _Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_03_devops_engineering`. Source: `_ORGANIZED/overview/mobile_applications_phase_8_native_suite_phase_11_pwa.md`.
- `_ORGANIZED/overview/mobile_applications_phase_8_native_suite_phase_11_v2.md` - **Mobile Applications Phase 8 Native Suite Phase 11**. _Wave-1 expansion drafted on 2026-06-15 for theme `theme_03_devops_engineering`. Source: `_ORGANIZED/overview/mobile_applications_phase_8_native_suite_phase_11_pwa_companions_v2.md`.

## Additional content - 2026-06-18

The watcher routed 2 source file(s) into this topic on 2026-06-18 - composition: 2 .md. The substantive NEW material relative to the existing document, drawn from 2 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/mobile_applications_phase_8_native_suite_phase_11_pwa_v3.md` - **Mobile Applications — Phase 8 Native Suite + Phase 11 PWA**. SalisAuto's mobile surface is split across two implementation phases. Phase 8 delivers three React Native (Expo) native apps — Technician, Customer, and Manager Dashboard — covering iOS and Android with Firebase Cloud Messaging, biometric auth, 2FA for managers, offline sync queue, and a dedicated `...
- `_ORGANIZED/overview/mobile_applications_phase_8_native_suite_phase_11_pwa_companions_v4.md` - **Mobile Applications — Phase 8 Native Suite & Phase 11 PWA Companions**. SalisAuto's mobile surface is split across two implementation phases, each addressing a distinct distribution channel. Phase 8 delivers three React Native (Expo) native applications targeting iOS and Android: a Technician app for shop-floor work (job cards, camera + scanner, time clock, offline mode...

## Additional content - 2026-06-23

The watcher routed 21 source file(s) into this topic on 2026-06-23 - composition: 14 .txt, 5 .json, 2 .md. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/technical/20260108_plugins.json` - **20260108_plugins**. { "transform-duplicate-named-capturing-groups-regex": { "chrome": "126", "opera": "112", "edge": "126", "firefox": "129", "safari": "17.4", "node": "23", "ios": "17.4", "electron": "31.0" }, "transform-regexp-modifiers": { "chrome": "125", "opera": "111", "edge": "125", "firefox": "132", "node": "23...
- `_ORGANIZED/technical/20260108_purchase_history.json` - **20260108_purchase_history**. [{ "purchaseHistory": { "invoicePrice": "AED 0.00", "userLanguageCode": "ar", "userCountry": "AE", "doc": { "documentType": "Android Apps", "title": "Google Wallet" }, "purchaseTime": "2024-05-08T13:12:45.917Z" } }, { "purchaseHistory": { "invoicePrice": "AED 0.00", "userLanguageCode": "ar", "userCo...
- `_ORGANIZED/technical/package_1774796770.json` - **package_1774796770**. { "name": "@testing-library/dom", "version": "10.4.1", "description": "Simple and complete DOM testing utilities that encourage good testing practices.", "main": "dist/index.js", "types": "types/index.d.ts", "module": "dist/@testing-library/dom.esm.js", "umd:main": "dist/@testing-library/dom.umd.js"...
- `_ORGANIZED/technical/plugins.json` - **plugins**. { "transform-explicit-resource-management": { "chrome": "134", "edge": "134", "firefox": "141", "node": "24", "electron": "35.0" }, "transform-duplicate-named-capturing-groups-regex": { "chrome": "126", "opera": "112", "edge": "126", "firefox": "129", "safari": "17.4", "node": "23", "ios": "17.4", "...
- `_ORGANIZED/overview/salisauto_project_breakdown.md` - **SalisAuto Project Breakdown**. 🚀 Comprehensive Breakdown of SalisAuto Project This document provides a complete structured list of all necessary modules, features, functions, advantages, disadvantages, required documents, additional documentation, diagrams, and charts. Modules in SalisAuto These are the main system components tha...

Additional 16 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Sources

- `_ORGANIZED/product_features/phases_and_mobile_roadmap.md`

## Audiences

- Mobile engineering leads planning Phase 8/11 execution
- Product managers tracking adoption metrics and roadmap milestones
- DevOps / release engineers handling App Store + Play submission
- Franchise / enterprise customers evaluating white-label mobile distribution
