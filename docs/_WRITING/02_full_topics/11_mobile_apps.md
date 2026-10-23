# Mobile Applications — Phase 8 Native Suite & Phase 11 PWA Companions

## Executive Summary

SalisAuto's mobile surface is split across two implementation phases, each addressing a distinct distribution channel. Phase 8 delivers three React Native (Expo) native applications targeting iOS and Android: a Technician app for shop-floor work (job cards, camera + scanner, time clock, offline mode), a Customer app for booking and visibility (appointments, live service tracking, payments via Stripe and PayPal, reviews), and a Manager Dashboard app for real-time KPIs, approvals, and team management. Phase 11 delivers companion Progressive Web Apps at `/customer-app` and `/technician-app` for users who do not install native binaries, with installable PWA manifests, service-worker offline support, and Web Push where supported. The implementation follows a 24-week roadmap split across five phases (Foundation 4 weeks, Technician 6 weeks, Customer 6 weeks, Manager 4 weeks, Testing & Launch 4 weeks). Shared infrastructure includes JWT-with-refresh authentication backed by biometric login (Face ID / Touch ID / Fingerprint), mandatory 2FA for Manager accounts, session-timeout warnings, Firebase Cloud Messaging for push (iOS / Android / Web), an offline sync queue keyed on operation type and timestamp that auto-flushes when online, WebSocket-primary real-time updates with polling fallback and automatic reconnection, SSL pinning, encrypted local storage, and secure-keychain-stored API tokens. The dedicated `/api/mobile/*` API namespace ships role-scoped subpaths for technician, customer, and manager flows. Success metrics are explicit: 80%+ technician adoption, 40%+ of appointments booked via the customer app, 90%+ manager daily-active-users, and a 4.5+ star app-store rating overall. Distribution covers Apple App Store, Google Play, enterprise distribution for large franchise networks, and white-label distribution for franchise groups.

## Table of Contents

1. The Mobile Surface — Phase 8 + Phase 11
2. App 1 — Technician Mobile
3. App 2 — Customer Mobile
4. App 3 — Manager Dashboard Mobile
5. Shared Infrastructure
6. Authentication & Biometric Security
7. Offline Sync Queue
8. Push Notifications via FCM
9. Real-Time Updates
10. Per-App API Endpoints
11. The 24-Week Roadmap
12. Technical Considerations
13. Phase 11 — Progressive Web Apps
14. Success Metrics & Distribution
15. Sources

---

## 1. The Mobile Surface — Phase 8 + Phase 11

### 1.1 The Two Phases

SalisAuto's mobile strategy is deliberately bifurcated. **Phase 8** delivers the native mobile suite — three apps built on React Native (Expo) for iOS and Android, distributed through the Apple App Store and Google Play, with full access to platform features such as biometric authentication, native camera APIs, push notifications, and offline-capable local storage. **Phase 11** delivers the PWA companions for users who prefer not to install a native binary — installable progressive web apps mounted at `/customer-app` and `/technician-app` that deliver the same role-scoped feature set through the browser with service-worker-backed offline, installable PWA manifests, and Web Push (where the browser supports it).

### 1.2 Why Both

The reason for shipping both is straightforward: the audiences have different installation preferences. Technicians and Managers in a controlled-distribution context (franchise-deployed garages with corporate device policies) are comfortable installing native apps and benefit from the deeper native integration. End customers, particularly first-time visitors or one-off service customers, often prefer not to install yet another app — for them the PWA delivers a near-native experience without the install friction.

### 1.3 The Stack

The native apps are built on **React Native** through the **Expo** toolchain. Expo handles the build and over-the-air-update pipeline; React Native delivers the cross-platform component model. Domain-specific libraries layer on top: `react-native-camera` and `react-native-vision-camera` (with MLKit) for camera and computer-vision features; React Query and AsyncStorage for data fetching and persistence; the Stripe React Native SDK for the Customer app's payment flow; Victory Native for the Manager app's charts; React Native Maps for the Customer app's appointment booking. The PWAs share the platform's React + Tailwind codebase, instrumented with a service worker and a Web App Manifest.

---

## 2. App 1 — Technician Mobile

### 2.1 Purpose

The Technician app is the most operationally critical of the three because it lives where the work happens — on the shop floor, often in conditions where a desktop or a clean tablet is not practical. The app's primary purpose is to let a technician manage their assigned job cards, capture media, scan parts and VINs, and track their time without interrupting the work itself.

### 2.2 Feature Set

**Job Card Management.** View assigned jobs (live list with priority indicators), update job status (In Progress → Completed, with intermediate states like Awaiting Parts, On Hold), add labour time, and record parts used. The job card is the central object that everything else in the app revolves around.

**Photo & Video Capture.** Multi-angle photo capture (the platform's smart damage assessment expects four-to-eight photos per panel), video documentation for difficult-to-explain conditions, in-photo annotation with markup tools (arrows, callouts, freeform draw), and automatic upload to the job card. Photos are time-stamped, geo-tagged (where the device permits), and attributed to the capturing technician.

**Barcode and QR Scanner.** Parts inventory lookup (scan a part to find its bin location and current stock), quick part-add to a job (scan-and-add eliminates manual entry), tool check-in / check-out (scan to claim a tool, scan to return), and VIN scanning (scan the VIN barcode rather than typing 17 characters).

**Time Tracking.** Clock in / clock out (shift-level), job-specific time tracking (clock onto a job, clock off when finished or interrupted), break management, and a daily summary at end of shift showing total hours by job and by category.

**Offline Mode.** The defining feature for shop-floor use. Local storage of in-progress work; the technician can continue to update jobs, capture photos, scan parts, and clock time entries without internet. When connectivity returns, the offline sync queue auto-flushes (see Section 7).

### 2.3 Tech Stack

| Component | Library |
|---|---|
| Framework | React Native (Expo) |
| Data fetching | React Query |
| Local storage | AsyncStorage |
| Camera | react-native-camera, react-native-vision-camera + MLKit |
| Auth | JWT with biometric fallback |

### 2.4 API Surface

The Technician app's API endpoints are namespaced under `/api/mobile/technician/`:

```
GET   /api/mobile/technician/jobs
PATCH /api/mobile/technician/jobs/:id
POST  /api/mobile/technician/time-entries
POST  /api/mobile/uploads
GET   /api/mobile/parts/scan/:barcode
```

### 2.5 Real-World Scenario

A technician at a Riyadh branch starts their shift, opens the app, and authenticates with Touch ID. The home screen shows three assigned jobs ordered by priority. They tap into job JC-2025-3402 (a brake-pad replacement on a 2019 Honda CR-V), clock onto the job, and start work. Mid-job they scan the new brake-pad barcode to confirm part compatibility and consume the inventory. They capture a "before" photo of the worn pad, complete the work, capture an "after" photo, mark the job Complete, and clock off. The four operations — clock-on, scan, photo upload, status update — are queued locally if the bay's WiFi is patchy; they flush in order once connectivity returns.

---

## 3. App 2 — Customer Mobile

### 3.1 Purpose

The Customer app is the customer's primary interface with the garage between visits. It surfaces the customer's vehicles, lets them book and track appointments, delivers invoices and accepts payment, and supports reviews and referrals.

### 3.2 Feature Set

**Appointment Management.** Browse available slots, book, reschedule, and receive reminders. The booking UI surfaces the smart-scheduling slot suggestions (see topic 07) that account for the customer's vehicle, the typical duration of the requested service, and the bay availability.

**Live Service Tracking.** Real-time progress on an in-progress job — current status, current technician (where the customer has consented to seeing this), notes the technician has shared, ETA to completion, and push-notification updates on status transitions. This is the feature that customers cite most positively because it eliminates the "I don't know what's happening with my car" anxiety.

**Vehicle Management.** Multiple vehicles per customer (essential for families and small fleets), per-vehicle service history (every visit, every service, every part replaced), maintenance reminders (driven by the predictive-maintenance model), and digital walkaround photos captured at check-in.

**Invoices and Payments.** Pending and past invoices, digital payment via Stripe (with the Saudi payment method set: Visa, Mastercard, MADA, Apple Pay, Google Pay) and PayPal, saved payment methods, and receipt downloads. Invoices delivered to the app are ZATCA-compliant with the embedded QR code and the cryptographic stamp.

**Reviews and Ratings.** Rate completed services, write text reviews, upload service photos, and share a referral code. Reviews flow through the sentiment-analysis pipeline; negative reviews escalate to the manager automatically.

### 3.3 Tech Stack

| Component | Library |
|---|---|
| Framework | React Native (Expo) |
| Payments | Stripe React Native SDK |
| Push | Firebase Cloud Messaging |
| Maps | React Native Maps |

### 3.4 API Surface

```
GET  /api/mobile/customer/vehicles
GET  /api/mobile/customer/appointments
POST /api/mobile/customer/appointments
GET  /api/mobile/customer/invoices
POST /api/mobile/payments
GET  /api/mobile/customer/tracking/:jobId
POST /api/mobile/customer/reviews
```

### 3.5 Real-World Scenario

A customer in Jeddah receives a push notification at 09:15: "Your vehicle is checked in at SALIS AUTO. Estimated completion: 13:30." They tap through to the live tracking view, which shows the current job status as "Awaiting Parts — 1 part on order from supplier, ETA 11:00." At 11:15 the status updates: "Parts arrived, work resuming." At 13:20 the status updates: "Work complete, vehicle ready for pickup." At 13:25 the invoice arrives with the ZATCA QR. The customer pays with MADA via the saved method; receipt is delivered; pickup follows. The customer never called the garage and the garage never called the customer.

---

## 4. App 3 — Manager Dashboard Mobile

### 4.1 Purpose

The Manager Dashboard app puts real-time operational visibility and approval workflows in the manager's pocket. The purpose is explicit: a Service Manager or Branch Manager should be able to monitor the operation and unblock decisions from anywhere — from the floor, from an off-site meeting, from home in the evening.

### 4.2 Feature Set

**Real-Time KPIs.** Revenue dashboard (today / this week / this month), active job count, technician utilisation, customer satisfaction score (CSAT), and daily / weekly / monthly trends. The KPIs are pulled live via the WebSocket connection — the dashboard does not stale until refresh.

**Approval Workflows.** Estimates pending customer approval, time-off requests, refund approvals, and safety-incident reviews. The manager can approve / decline directly from the notification, with optional notes.

**Team Management.** Technician schedules, urgent job assignment (override the smart-assignment recommendation if a specific technician is required), time-clock monitoring (who is clocked in, who is on break, who has not clocked in for their shift), and performance metrics per technician.

**Financial Reports.** Profit margins by service type, revenue by service category, outstanding invoices (with aging), and commission summaries for the technician team.

**Alerts and Notifications.** Safety / compliance critical alerts (e.g. a safety incident has been logged), appointment confirmations needed, low-stock alerts on critical parts, and customer complaints (negative sentiment escalations).

### 4.3 Tech Stack

| Component | Library |
|---|---|
| Framework | React Native (Expo) |
| Charts | Victory Native |
| Auth | Biometric + mandatory 2FA |

### 4.4 API Surface

```
GET   /api/mobile/manager/dashboard
GET   /api/mobile/manager/approvals
PATCH /api/mobile/manager/approvals/:id
GET   /api/mobile/manager/team
GET   /api/mobile/manager/reports
GET   /api/mobile/manager/alerts
```

### 4.5 Real-World Scenario

A General Manager is in a meeting off-site. Their phone vibrates: a push notification arrives — "Refund approval required — JC-2025-3398 — SAR 1,250 — Customer requesting goodwill refund for delayed service." They tap through, see the job timeline (vehicle promised by 11:00, delivered at 14:30), the service advisor's note ("Customer was understanding but expressed concern"), and the refund recommendation. They approve with the note "Approved — please follow up with customer satisfaction call within 24 hours." The refund processes through the Stripe Refunds API; the audit-trail records the manager's approval; the service advisor receives the action item.

---

## 5. Shared Infrastructure

### 5.1 Authentication

All three apps share an identical authentication pattern: JWT-with-refresh on the underlying API, biometric login (Face ID / Touch ID / Fingerprint) layered on top, mandatory 2FA for Manager accounts, and session-timeout warnings before the session expires.

### 5.2 Offline Sync Queue

A shared offline sync mechanism is provided at the SDK layer so that any operation can be queued and replayed transparently. The pseudocode:

```ts
const syncQueue = {
  operations: [],
  sync: async () => {
    if (isOnline) {
      for (const op of operations) {
        await api.execute(op);
        markSynced(op);
      }
    }
  }
};
await syncQueue.add({ type: 'UPDATE_JOB', data: jobData, timestamp: Date.now() });
```

### 5.3 Push Notifications

Firebase Cloud Messaging is the single push-notification provider across iOS, Android, and the PWAs (Web Push). The push categories per role:

| Category | Audience |
|---|---|
| Job status | Customers |
| New assignments | Technicians |
| Approval requests | Managers |
| Critical alerts | All |

### 5.4 Real-Time Updates

WebSocket is the primary real-time channel; polling is the fallback. The connection auto-reconnects on network blips. The same WebSocket endpoint (`/ws/notifications`) is shared with the desktop platform — the mobile app is just another client.

---

## 6. Authentication & Biometric Security

### 6.1 The Auth Flow

The authentication flow combines token-based access with biometric reauthentication:

```
First launch
    │
    ▼
Email + password login → Issue JWT + refresh token
    │
    ▼
Prompt: "Enable biometric login for faster access?"
    │
    ▼
On accept, store refresh token in secure keychain
    │
    ▼
Subsequent launches: biometric prompt → unlock
    refresh token → swap for fresh JWT → authenticated
```

The refresh token is stored in the secure keychain (iOS Keychain Services / Android Keystore). The JWT is held in memory only — it is never persisted to disk in plaintext.

### 6.2 Mandatory 2FA for Managers

Manager accounts require 2FA mandatorily. Other roles can opt in. The 2FA implementation uses TOTP (compatible with Google Authenticator and Authy) via the `speakeasy` library on the server.

### 6.3 Session Timeout

The mobile session has a soft timeout with a warning. When the JWT is about to expire, the app surfaces a non-blocking warning ("Your session will expire in 5 minutes — tap to extend"). On tap, the refresh-token exchange happens and the session continues.

### 6.4 SSL Pinning

SSL pinning is applied to the platform's API endpoints. The app holds a pinned copy of the API server's certificate fingerprint and refuses to connect if the presented certificate does not match. This protects against man-in-the-middle attacks even on compromised networks.

### 6.5 Encrypted Local Storage

All sensitive data persisted locally — refresh tokens, cached customer data, queued operations — is encrypted using the OS-provided encryption APIs (iOS Data Protection / Android Encrypted Shared Preferences). Data is decrypted only when the device is unlocked.

---

## 7. Offline Sync Queue

### 7.1 The Queue Model

The offline queue is a simple ordered list of operations, each tagged with a type (`UPDATE_JOB`, `ADD_TIME_ENTRY`, `UPLOAD_PHOTO`, etc.), a payload, and a timestamp. Operations are added eagerly — the user does not see a difference between an online and an offline action — and the queue flushes when the network is available.

### 7.2 Conflict Resolution

When an operation flushes successfully, it is marked synced. If the server rejects an operation (typically a stale-state conflict — the job has since been completed by another technician), the conflict is surfaced to the user with a contextual prompt. The user can choose to discard the local change, replay it as a new operation, or contact the manager.

### 7.3 Photo Upload Handling

Photos are a special case because they are large. The queue stores a reference to the local photo file and the metadata; on flush, the photo is uploaded as a multipart request to `/api/mobile/uploads` and the resulting media-ID is attached to the job. If the upload fails partway, it is retried; the photo is not lost.

### 7.4 The Auto-Flush

The auto-flush trigger is a combination of:

- Network state change (the app subscribes to `NetInfo`).
- App returning to foreground (the app re-evaluates the queue on resume).
- Manual user action (a "Sync now" button in the technician app's settings).

---

## 8. Push Notifications via FCM

### 8.1 Token Lifecycle

When a user logs in to a mobile app, the app requests a Firebase token, attaches the token to the user record via `POST /api/mobile/push-tokens`, and the token is stored in `pushNotificationTokens` with the platform marker (`ios` / `android` / `web`). On logout, the token is invalidated. On token rotation (Firebase rotates tokens periodically), the new token replaces the old one in the same record.

### 8.2 Category Routing

Push notifications are categorised so that the user's per-category preferences can route them. A customer who has disabled "marketing" notifications still receives "job status" notifications because the categories are independent.

### 8.3 Critical Alerts

Critical alerts (safety incidents, fraud-detection High alerts) bypass quiet hours and the user's per-category preferences. They are intended for situations where the user must be reachable regardless of their normal preferences.

### 8.4 Rich Notifications

Where the platform supports it, notifications carry actionable buttons. A "Refund approval required" notification has Approve / Decline / View buttons; the user can act without opening the app.

---

## 9. Real-Time Updates

### 9.1 The Primary Channel

The primary real-time channel is the WebSocket connection to `/ws/notifications`. Authentication is via the same JWT used for HTTP requests. The connection is held open as long as the app is in the foreground; on backgrounding, the connection is closed and FCM takes over.

### 9.2 The Fallback

Where the WebSocket cannot be established (corporate firewalls, captive portals, very flaky networks), the app falls back to long-polling. The fallback is transparent to the application code — the SDK abstracts the transport.

### 9.3 Reconnection

The reconnection strategy is exponential backoff with a cap. On a network blip the connection re-establishes within seconds; on a persistent outage the app stops trying and surfaces a status indicator to the user.

---

## 10. Per-App API Endpoints

The API namespace is consistently `/api/mobile/*` with subpaths per role. The consolidated endpoint inventory:

### Technician

```
GET   /api/mobile/technician/jobs
PATCH /api/mobile/technician/jobs/:id
POST  /api/mobile/technician/time-entries
POST  /api/mobile/uploads
GET   /api/mobile/parts/scan/:barcode
```

### Customer

```
GET  /api/mobile/customer/vehicles
GET  /api/mobile/customer/appointments
POST /api/mobile/customer/appointments
GET  /api/mobile/customer/invoices
POST /api/mobile/payments
GET  /api/mobile/customer/tracking/:jobId
POST /api/mobile/customer/reviews
```

### Manager

```
GET   /api/mobile/manager/dashboard
GET   /api/mobile/manager/approvals
PATCH /api/mobile/manager/approvals/:id
GET   /api/mobile/manager/team
GET   /api/mobile/manager/reports
GET   /api/mobile/manager/alerts
```

The endpoints follow the platform's broader REST API conventions but are optimised for the mobile use case: smaller payloads, fewer round-trips, and explicit pagination for any list endpoint.

---

## 11. The 24-Week Roadmap

### 11.1 The Phase Breakdown

The Phase 8 implementation is planned as a 24-week roadmap split across five sequential phases:

| Phase | Duration | Scope |
|---|---|---|
| 1 — Foundation | 4 weeks | RN+Expo project setup, shared auth library, design-system parity, push notification infrastructure |
| 2 — Technician App | 6 weeks | Job-card UI, camera + scanner integration, time tracking, offline mode implementation |
| 3 — Customer App | 6 weeks | Booking flow, live tracking, Stripe + PayPal payment integration, vehicle management |
| 4 — Manager App | 4 weeks | KPI dashboard, approval workflows, team management, financial reports |
| 5 — Testing & Launch | 4 weeks | End-to-end testing, beta program, App Store + Play Store submission |

### 11.2 Foundation Phase

The Foundation phase builds the shared infrastructure that all three apps depend on. This includes the React Native + Expo project structure, the auth library (JWT, biometric integration, secure keychain), the design-system parity layer (mapping the platform's CSS-variable theme to React Native style tokens), and the FCM integration.

### 11.3 Per-App Phases

The per-app phases are ordered by operational priority — the Technician app first because it is the most operationally critical, the Customer app second because it has the highest user volume, and the Manager app third because it builds on top of the data flows established by the first two.

### 11.4 Testing and Launch

The Testing & Launch phase covers end-to-end testing, a beta program (typically with a small set of friendly franchise customers), and App Store and Play Store submission. The submission process for both stores includes a content review, which is the principal source of timeline risk — the platform's testing plan front-loads the high-risk checks.

---

## 12. Technical Considerations

### 12.1 Security Hardening

The mobile apps inherit the platform's security posture (see topic 12) and add mobile-specific hardening:

- API tokens stored in the secure keychain (iOS Keychain Services / Android Keystore).
- SSL pinning to prevent MITM on hostile networks.
- Encrypted local storage for all persisted data.
- Regular security audits as part of the platform's quarterly audit cycle.

### 12.2 Performance

Mobile-specific performance work:

- Lazy loading — screens load their data on demand, not on app launch.
- Image optimisation — uploaded photos are downsampled before upload (where appropriate), and remote images are served at the device's pixel density.
- Background sync scheduling — the offline queue flushes during periods of low foreground activity to avoid competing for the user's network.
- Battery optimisation — background work is throttled to respect the platform's energy budget.

### 12.3 Accessibility

The mobile apps target the same WCAG 2.1 AA standard as the web platform. Specifics:

- Screen-reader support (VoiceOver on iOS, TalkBack on Android).
- High-contrast mode support.
- Adjustable font sizes that respect the OS-level font scale.
- Voice commands as a future addition (parity with the shop-floor voice command interface).

### 12.4 Analytics

Two analytics surfaces are wired into the mobile apps:

- **Mixpanel** — behaviour analytics. Funnel analysis, retention, feature adoption.
- **Sentry** — crash and error reporting. Stack traces, breadcrumbs, performance profiling.

Plus the platform's own engagement metrics — daily active users, session length, feature touchpoints, push-notification engagement.

---

## 13. Phase 11 — Progressive Web Apps

### 13.1 The Two PWAs

Phase 11 ships two PWAs that mirror the role feature sets:

| PWA | Path | Audience |
|---|---|---|
| Customer PWA | `/customer-app` | End customers |
| Technician PWA | `/technician-app` | Shop-floor technicians without native install |

### 13.2 The PWA Surface

Each PWA carries an installable Web App Manifest, a service worker for offline support, and Web Push for notifications (where supported by the browser). Installed to the user's home screen, the PWA launches in a standalone window without browser chrome and behaves indistinguishably from a native app.

### 13.3 Push Token Storage

PWA push tokens share the same storage layer as native push tokens — the `pushNotificationTokens` table with `platform = 'web'`. The notification dispatcher treats web tokens identically to iOS / Android tokens, delivering through Web Push instead of FCM where appropriate.

### 13.4 Offline Support

The service worker caches the application shell and critical static assets, intercepts API calls, and serves cached responses where appropriate. For data-mutation calls, the service worker queues them for background sync (using the Background Sync API where supported) and replays them when connectivity returns — the same conceptual model as the native offline queue.

### 13.5 When PWA vs Native

The PWA is the right choice for:

- One-off customers who would not install a native app.
- Markets where users are reluctant to install apps.
- Users on low-end devices where a native app's storage footprint is a concern.

The native app is the right choice for:

- Technicians who use the app daily and benefit from deeper OS integration (camera APIs, biometric login, background sync).
- Managers who need pushed-driven alerts at all hours.
- Franchise deployments where the corporate device policy supports native distribution.

---

## 14. Success Metrics & Distribution

### 14.1 The Targets

The success metrics are explicit:

| Metric | Target |
|---|---|
| Technician app adoption | 80%+ of technicians using the app daily |
| Customer app appointment share | 40%+ of appointments booked via the app |
| Manager DAU | 90%+ of managers daily-active |
| Overall app-store rating | 4.5+ stars |

Each target maps to a business outcome. Technician adoption drives operational efficiency (real-time time tracking, faster part lookups, fewer manual entries). Customer appointment share drives self-service revenue (less call-centre cost per booking, higher booking volume). Manager DAU drives faster decisions (approvals happen in minutes, not days). The rating target is a quality signal that the platform takes seriously — falling below 4.5 stars triggers a quality review.

### 14.2 Distribution Channels

| Channel | Audience |
|---|---|
| Apple App Store | iOS native, public distribution |
| Google Play | Android native, public distribution |
| Enterprise distribution | Large franchise networks with their own MDM |
| White-label for franchise groups | Franchise-branded apps with the same codebase |

### 14.3 White-Label Mobile

The same theming mechanism described in topic 08 (white-label via CSS variables and asset overrides) extends to the mobile apps. A franchise group gets their own branded build with their logo, their colour palette, and their App Store identity, but the underlying codebase is the same. The white-label build is a configuration change, not a fork.

### 14.4 The Beta Program

The launch sequence includes a closed beta with a small set of friendly franchise customers. The beta serves three purposes: it validates the app on real-world devices and networks; it captures the first round of UX feedback before the broader public launch; and it provides the seed reviews that anchor the app's rating in the App Store and Play Store.

---

## 15. Cross-References

- **Topic 04 — Platform Architecture.** Covers the underlying API on which `/api/mobile/*` is layered.
- **Topic 07 — AI & Automation.** Discusses the smart-scheduling and predictive-maintenance flows that the Customer app surfaces.
- **Topic 08 — UI / UX & Design System.** Covers the mobile layout archetypes (`CustomerMobileLayout`, `TechnicianMobileLayout`) and the design-system token mapping.
- **Topic 10 — Integrations.** Documents Firebase Cloud Messaging in detail and the Stripe + PayPal payment integrations the Customer app uses.
- **Topic 12 — Security & Hardening.** Covers the JWT-with-refresh + biometric pattern, SSL pinning, secure keychain, and encrypted local storage in operational depth.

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

- `_ORGANIZED/product_features/phases_and_mobile_roadmap.md` — Master mobile roadmap (Phase 8 + Phase 11), the 24-week implementation plan, the three app feature sets, the shared infrastructure, the success metrics.

## Audiences

- **Mobile engineering leads** planning Phase 8 / 11 execution — for the per-app feature scope, the tech stack choices, the per-app API surface, and the 24-week phase breakdown.
- **Product managers** tracking adoption metrics and roadmap milestones — for the success metrics, the distribution channels, and the beta-program approach.
- **DevOps / release engineers** handling App Store + Play submission — for the security hardening, the analytics integration, and the testing-and-launch phase.
- **Franchise / enterprise customers** evaluating white-label mobile distribution — for the white-label mechanism, the enterprise distribution channel, and the per-tenant branding contract.
