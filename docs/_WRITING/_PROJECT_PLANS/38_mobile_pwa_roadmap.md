# 38 — Mobile / PWA Roadmap

## 1. Why a separate roadmap

Technicians, customer-service reps, parts agents, and customers all live on phones. Their experience cannot be a desktop screen squeezed onto a smaller viewport. This plan defines the mobile experience as a first-class product surface.

## 2. Principles

1. PWA first; native shell only when PWA hits limits.
2. Offline-tolerant for technicians; offline-friendly for service advisors.
3. Performance budget non-negotiable: usable on a SAR 800 Android over LTE.
4. Touch targets, contrast, and one-thumb reachability are mandatory.
5. Mobile is the entry point for many users; first impression matters most here.

## 3. Audience by surface

| Surface | Audience | Device class |
|---|---|---|
| Technician PWA | Technician | Mid-range Android, sometimes shared device |
| Service Advisor mobile | Service advisor | Mid-to-high Android / iOS |
| Customer Portal | End customer | Wide spread; LTE often |
| Parts Agent mobile | Parts agent | Mid-range Android |
| Owner mobile | Owner | High-end iOS / Android |

## 4. Device support matrix

- Android 9+ (last 5 years)
- iOS 14+
- Browser: Chrome 100+, Safari 15+, Samsung Internet
- Screen widths: 320–428 px (mobile), 768+ (tablet)
- Saudi-popular device classes tested per release (top 10 Android, top 5 iOS)

## 5. Performance budgets

| Surface | TTFB | First contentful paint | LCP | Bundle (gz) |
|---|---|---|---|---|
| Technician PWA | < 300 ms | < 1.5 s | < 2.5 s | < 80 KB initial |
| Customer Portal | < 400 ms | < 1.8 s | < 2.8 s | < 100 KB initial |
| Service Advisor mobile | < 400 ms | < 2.0 s | < 3.0 s | < 120 KB initial |

Verified with Lighthouse, WebPageTest, real-device runs on a 3G + 4G profile.

## 6. Offline strategy

- Technician PWA: full offline for in-progress job cards
- Service Advisor mobile: read-only fallback for job lookups
- Customer portal: cached status read for last view
- Sync engine with conflict resolution; documented merge rules
- Background sync via Service Worker

## 7. Technician PWA features (priority)

- Today's assigned jobs
- Open / start / pause / complete job
- Capture photos (before / during / after) with metadata stripping
- Voice notes -> transcript (Arabic STT)
- Parts request to parts agent
- Time tracking
- Notifications: new assignment, urgent escalation
- Multi-language: Arabic primary; Urdu / Tagalog optional (Y2)

## 8. Service Advisor mobile features (priority)

- Today's bookings
- Quick check-in
- Photo capture and quote draft
- Customer message draft (Arabic + English)
- Status push to customer
- Inbox: customer messages
- Calendar view of upcoming appointments

## 9. Customer portal features (priority)

- Track repair status
- See quotes; approve / reject
- See invoices; pay (Mada, Apple Pay, STC Pay)
- See history
- Book follow-up service
- Submit rating

## 10. Parts Agent mobile features (priority)

- Today's parts requests
- Stock lookup
- Reservation
- Supplier order placement
- GRN

## 11. Native shell decision criteria

We will move to a native shell only if at least one of these is true:
- Apple App Store / Play Store distribution becomes a sales necessity (enterprise)
- Specific native APIs (e.g., advanced camera control, BLE OBD-II) become roadmap-critical
- Push-notification reliability drops below SLA on PWA

If we move:
- Capacitor (most code shared)
- Same JS bundle wrapped
- Native modules for camera, push, biometrics

## 12. Accessibility on mobile

- Touch target 44×44 px minimum
- High contrast mode
- VoiceOver / TalkBack tested per release
- Reduced motion respected
- Localized labels and accessibility hints

## 13. Notifications strategy

- Web Push for PWA
- Per-role default subscriptions
- Per-tenant quiet hours
- Critical events override quiet hours (with policy)
- Future native: APNs + FCM

## 14. Camera and media

- Photo capture with on-device EXIF stripping
- Optional watermark with tenant branding
- Resize on device (no full-resolution upload)
- Video capture (Y2) capped at duration
- Voice notes: short, transcoded on device

## 15. Mobile-specific telemetry

- Device class
- Network type (LTE, Wi-Fi, slow-2G heuristics)
- Offline duration
- Sync conflicts
- Camera failures
- Battery-aware behavior (defer heavy operations on low battery)

## 16. KPIs

| KPI | Target |
|---|---|
| Mobile-PWA install rate (eligible tenants) | > 70% by Y2 |
| Technician mobile DAU / WAU | > 80% |
| Mobile P95 LCP (Technician PWA) | < 2.5 s |
| Offline-sync conflicts requiring user input | < 2% |
| Mobile-related Sev-2 incidents | < 1 / quarter |
| Mobile NPS (technician + advisor) | > 50 |
| Customer-portal mobile conversions (pay link -> paid) | > 60% |
