# Mobile Applications Phase 8 Native Suite Phase 11

_Wave-1 expansion drafted on 2026-06-15 for theme `theme_03_devops_engineering`. Source: `_ORGANIZED/overview/mobile_applications_phase_8_native_suite_phase_11_pwa_companions_v2.md`. Target ~4000 words. This expansion takes the source content and develops the Theme 03 Devops Engineering angle in depth._

## Executive summary

SalisAuto's mobile surface is split across two implementation phases, each addressing a distinct distribution channel. Phase 8 delivers three React Native (Expo) native applications targeting iOS and Android: a Technician app for shop-floor work (job cards, camera + scanner, time clock, offline mode), a Customer app for booking and visibility (appointments, live service tracking, payments via Stripe and PayPal, reviews), and a Manager Dashboard app for real-time KPIs, approvals, and team management. Phase 11 delivers companion Progressive Web Apps at `/customer-app` and `/technician-app` for users who do not install native binaries, with installable PWA manifests, service-worker offline support, and Web Push where supported. The implementation follows a 24-week roadmap split across five phases (Foundation 4 weeks, Technician 6 weeks, Customer 6 weeks, Manager 4 weeks, Testing & Launch 4 weeks). Shared infrastructure includes JWT-with-refresh authentication backed by biometric login (Face ID / Touch ID / Fingerprint), mandatory 2FA for Manager accounts, session-timeout warnings, Firebase Cloud Messaging for push (iOS / Android / Web), an offline sync queue keyed on operation type an

## 1. Theme 03 Devops Engineering - regulatory and policy context

The Mobile Surface — Phase 8 + Phase 11 2. App 1 — Technician Mobile 3. App 2 — Customer Mobile 4. App 3 — Manager Dashboard Mobile 5.

## 2. Source-document key facts

Shared Infrastructure 6. Authentication & Biometric Security 7. Offline Sync Queue 8. Push Notifications via FCM 9.

## 3. Technical surface area

Real-Time Updates 10. Per-App API Endpoints 11. The 24-Week Roadmap 12. Technical Considerations 13.

## 4. Operational workflows

Phase 11 — Progressive Web Apps 14. Success Metrics & Distribution 15. Sources --- SalisAuto's mobile strategy is deliberately bifurcated. **Phase 8** delivers the native mobile suite — three apps built on React Native (Expo) for iOS and Android, distributed through the Apple App Store and Google Play, with full access to platform features such as biometric authentication, native camera APIs, push notifications, and offline-capable local storage.

## 5. Compliance and audit posture

**Phase 11** delivers the PWA companions for users who prefer not to install a native binary — installable progressive web apps mounted at `/customer-app` and `/technician-app` that deliver the same role-scoped feature set through the browser with service-worker-backed offline, installable PWA manifests, and Web Push (where the browser supports it). The reason for shipping both is straightforward: the audiences have different installation preferences. Technicians and Managers in a controlled-distribution context (franchise-deployed garages with corporate device policies) are comfortable installing native apps and benefit from the deeper native integration. End customers, particularly first-time visitors or one-off service customers, often prefer not to install yet another app — for them the PWA delivers a near-native experience without the install friction.

## 6. Risk and exposure analysis

The native apps are built on **React Native** through the **Expo** toolchain. Expo handles the build and over-the-air-update pipeline; React Native delivers the cross-platform component model. Domain-specific libraries layer on top: `react-native-camera` and `react-native-vision-camera` (with MLKit) for camera and computer-vision features; React Query and AsyncStorage for data fetching and persistence; the Stripe React Native SDK for the Customer app's payment flow; Victory Native for the Manager app's charts; React Native Maps for the Customer app's appointment booking. The PWAs share the platform's React + Tailwind codebase, instrumented with a service worker and a Web App Manifest.

## 7. Stakeholder map

--- The Technician app is the most operationally critical of the three because it lives where the work happens — on the shop floor, often in conditions where a desktop or a clean tablet is not practical. The app's primary purpose is to let a technician manage their assigned job cards, capture media, scan parts and VINs, and track their time without interrupting the work itself. **Job Card Management.** View assigned jobs (live list with priority indicators), update job status (In Progress → Completed, with intermediate states like Awaiting Parts, On Hold), add labour time, and record parts used. The job card is the central object that everything else in the app revolves around.

## 8. Implementation checklist

**Photo & Video Capture.** Multi-angle photo capture (the platform's smart damage assessment expects four-to-eight photos per panel), video documentation for difficult-to-explain conditions, in-photo annotation with markup tools (arrows, callouts, freeform draw), and automatic upload to the job card. Photos are time-stamped, geo-tagged (where the device permits), and attributed to the capturing technician. **Barcode and QR Scanner.** Parts inventory lookup (scan a part to find its bin location and current stock), quick part-add to a job (scan-and-add eliminates manual entry), tool check-in / check-out (scan to claim a tool, scan to return), and VIN scanning (scan the VIN barcode rather than typing 17 characters). **Time Tracking.** Clock in / clock out (shift-level), job-specific time tracking (clock onto a job, clock off when finished or interrupted), break management, and a daily summary at end of shift showing total hours by job and by category.

## 9. KPIs and observability

**Offline Mode.** The defining feature for shop-floor use. Local storage of in-progress work; the technician can continue to update jobs, capture photos, scan parts, and clock time entries without internet. When connectivity returns, the offline sync queue auto-flushes (see Section 7). | Component | Library | |---|---| | Framework | React Native (Expo) | | Data fetching | React Query | | Local storage | AsyncStorage | | Camera | react-native-camera, react-native-vision-camera + MLKit | | Auth | JWT with biometric fallback | The Technician app's API endpoints are namespaced under `/api/mobile/technician/`: ``` GET /api/mobile/technician/jobs PATCH /api/mobile/technician/jobs/:id POST /api/mobile/technician/time-entries POST /api/mobile/uploads GET /api/mobile/parts/scan/:barcode ``` A technician at a Riyadh branch starts their shift, opens the app, and authenticates with Touch ID.

## 10. Roadmap and open questions

The home screen shows three assigned jobs ordered by priority. They tap into job JC-2025-3402 (a brake-pad replacement on a 2019 Honda CR-V), clock onto the job, and start work. Mid-job they scan the new brake-pad barcode to confirm part compatibility and consume the inventory. They capture a "before" photo of the worn pad, complete the work, capture an "after" photo, mark the job Complete, and clock off.

## Practical use cases

1. **Theme 03 Devops Engineering compliance review** - Use this expansion to brief auditors and regulators on the Mobile Applications Phase 8 Native Suite Phase 11 surface.
2. **Implementation partner enablement** - KSA channel partners can use this as a single-document briefing on the Mobile Applications Phase 8 Native Suite Phase 11 module's Theme 03 Devops Engineering angle.
3. **Internal training** - Engineering, ops, and compliance teams can use this expansion to align on the Mobile Applications Phase 8 Native Suite Phase 11 architecture from a Theme 03 Devops Engineering lens.

## Related topics

- Brief and full-topic counterparts for `Mobile Applications Phase 8 Native Suite Phase 11` (if canonical slots exist).
- Theme overview `00_theme_overview.md` for `theme_03_devops_engineering`.
- Other expansions in the same theme bucket: `_WRITING/03_wave1_expansion/theme_03_devops_engineering/`.

## Sources

- `_ORGANIZED/overview/mobile_applications_phase_8_native_suite_phase_11_pwa_companions_v2.md`

## Audiences

- Compliance officers and theme 03 devops engineering subject-matter experts.
- Implementation partners and KSA channel teams.
- Internal engineering, operations, and product leadership.
