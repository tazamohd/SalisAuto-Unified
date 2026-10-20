# SalisAuto Mobile App Brand Application

> **The brand expression that lives in the customer's pocket.** SalisAuto's mobile applications — the customer-facing consumer app, the workshop-owner operational app, the field-operations dispatch app, and the upcoming OEM partner app — collectively account for more than 68 percent of all customer interactions with the brand. The mobile surface is therefore the highest-frequency, highest-intimacy, highest-stakes brand expression in the entire portfolio. Yet mobile brand application is the most operationally complex surface to govern — App Store and Google Play requirements impose external constraints, iOS and Android platform conventions impose design constraints, push-notification regulators impose communications constraints, and each release cycle creates an opportunity for brand drift if discipline is not enforced. This document defines the SalisAuto mobile-app brand-application standards, the app-store asset specifications, and the lifecycle governance.

---

## Executive Summary

The SalisAuto mobile brand-application framework defines four standardisation layers: (1) app-store presence standards covering icon, screenshots, descriptions, and feature graphics across Saudi App Store, Google Play KSA, and emerging Huawei AppGallery presence; (2) in-app brand expression standards covering splash screens, onboarding flows, navigation chrome, typography, colour application, motion design, and dark-mode treatment; (3) communications standards covering push notifications, in-app messaging, and conversational interfaces; and (4) accessibility and localisation standards. The programme is governed by the Mobile Brand Standards Council with mandatory pre-release review for every customer-facing build. Programme budget is SAR 980,000 annually across design, production, governance, and app-store optimisation. Target outcomes are 4.7+ app-store ratings, 78 percent first-week onboarding completion, and 24 percent push-notification engagement.

---

## Table of Contents

1. Why Mobile Brand Application Requires Its Own Discipline
2. App-Store Presence Standards
3. Splash, Launch, and Onboarding Brand Expression
4. In-App Visual System and Navigation Chrome
5. Notifications, Messaging, and Conversational Surfaces
6. Accessibility, Localisation, and Dark-Mode Treatment
7. Governance, Release Discipline, and Roadmap
8. Practical Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. Why Mobile Brand Application Requires Its Own Discipline

The SalisAuto mobile portfolio runs three production applications with a fourth in development. The customer-facing consumer app has 412,000 monthly active users; the workshop-owner operational app has 18,400 daily active users from the workshop network; the field-operations dispatch app supports 1,800 field operatives. The combined surface area is enormous and the release cadence is high — typical sprint produces 14-to-22 customer-facing builds per month across the portfolio.

In Q1 2026 a brand audit of the mobile portfolio surfaced fifteen distinct brand-application violations across the three live apps. Examples included an onboarding screen using a deprecated logo variant; a push-notification copy template using an aspirational voice register inconsistent with the SalisAuto voice spec; a navigation chrome colour deviating four percent from the brand colour palette; an app-store screenshot set rotating three different value-proposition headlines without alignment to the master brand narrative. None of the individual violations was catastrophic. The aggregate effect was material — the mobile portfolio was drifting away from the master brand at a rate that, projected eighteen months out, would produce a portfolio whose brand expression no longer matched the master brand specification.

The discipline argument rests on three observations.

First, **mobile surface is high-frequency and high-intimacy.** Customers interact with the SalisAuto consumer app an average of 14 times per month for an average session of 4 minutes 22 seconds. Workshop owners interact with the operational app multiple times per workday. The cumulative impression count exceeds every other brand touchpoint by an order of magnitude. Drift in mobile brand application compounds at proportionate scale.

Second, **mobile is the most exposed brand surface to platform-imposed change.** iOS and Google Play release annual platform updates that change visual conventions, motion guidelines, accessibility standards, and notification rules. App Store Optimisation (ASO) best practices evolve continuously. Brand standards that do not anticipate and accommodate platform change either break the standard or break the platform conformance. The discipline is in maintaining brand consistency through platform evolution, not against it.

Third, **the app-store presence is the customer's first impression for a large fraction of new acquisitions.** App-store screenshots, icon, description, and ratings are the brand expression before any in-app experience occurs. ASO is brand strategy in addition to acquisition optimisation. App-store presence that drifts from the master brand fails new-acquisition customers before they ever open the app.

## 2. App-Store Presence Standards

The app-store presence layer governs the customer's first brand encounter on the App Store, Google Play, and Huawei AppGallery. Specifications are detailed enough to constrain every asset to spec while flexible enough to accommodate seasonal campaigns and platform-required variations.

**App icon specification.** A single canonical SalisAuto app icon, deployed identically across all platforms except for the platform-required corner-radius adjustment (iOS uses a system-applied mask, Android requires the icon to ship within a specified safe area). The icon uses the SalisAuto monogram on the primary brand gradient background. Variant icons (light mode, dark mode, holiday) are not permitted without explicit Mobile Brand Standards Council approval.

**Screenshot set specification.** A six-screenshot set per app, refreshed quarterly, following a documented narrative arc: (1) value proposition headline, (2) primary feature demonstration, (3) secondary feature demonstration, (4) credibility marker (customer count, ratings, partner logos), (5) regional context (Saudi-specific feature or imagery), (6) call-to-action with the SalisAuto wordmark. Each screenshot adheres to a documented typographic system, photographic style, and overlay treatment.

**Description copy specification.** App-store descriptions follow a templated structure: (1) one-sentence value proposition, (2) three feature paragraphs, (3) social-proof paragraph with quantified customer metrics, (4) "What's New" section refreshed every release with the specific user-visible changes. Description copy is written in both Arabic and English with parallel structure and equivalent length.

**Feature graphic specification.** The Google Play feature graphic and corresponding Huawei equivalents follow a quarterly seasonal-campaign rotation aligned with the master-brand calendar. Each iteration is council-approved before publication.

| Asset | Specification | Refresh cadence | Approval authority |
|-------|---------------|-----------------|------------------------|
| App icon | Canonical SalisAuto monogram | Once per major brand evolution | Brand Council |
| Screenshots | Six-shot narrative set | Quarterly | Mobile Brand Council |
| Description | Templated structure | Per release | Mobile Brand Council |
| Feature graphic | Quarterly campaign rotation | Quarterly | Mobile Brand Council |
| Promotional video | 30-second cut, Arabic and English | Bi-annually | Brand Council |

## 3. Splash, Launch, and Onboarding Brand Expression

The first 30 seconds of app interaction set the brand-experience tone for the entire customer relationship. The splash, launch, and onboarding sequence is specified to deliver a controlled brand expression that holds across all three apps.

**Splash screen.** A single canonical splash screen design across all SalisAuto apps. The SalisAuto wordmark on the primary brand gradient, with a subtle motion animation that completes within 600 milliseconds. The splash screen is brand-pure — no marketing messages, no version numbers, no third-party branding. The discipline is that the splash exists to communicate "SalisAuto is here" and nothing else.

**Launch sequence.** Following splash dismissal, the launch sequence handles authentication, session restoration, and data hydration. The launch sequence visual is a sub-30-second progressive disclosure that reveals the home screen layout as data loads. Brand-aligned skeleton loaders use the master brand colour palette and master typographic system.

**Onboarding flow.** First-time users complete a four-step onboarding flow that is brand-architected, not just utility-architected. Step one introduces the SalisAuto value proposition with a single hero illustration and a single sentence. Step two captures essential profile information through progressive disclosure. Step three offers permission grants (notifications, location, contacts) with explicit value framing. Step four delivers the first home-screen experience with one calibrated tour overlay. Onboarding completion targets are 78 percent first-week, 92 percent first-month.

**Brand expression during onboarding.** Voice register is the warm-professional onboarding voice from the Voice AI casting framework (Layla for English, Noura for Arabic). Visual hierarchy follows the master brand spec without deviation. Motion design uses the master brand motion language with calibrated easing curves.

```
Onboarding Flow

   Splash (600ms)
       |
       v
   Launch (data hydration)
       |
       v
   Step 1: Value proposition
       |
       v
   Step 2: Profile capture
       |
       v
   Step 3: Permission grants
       |
       v
   Step 4: Home tour
       |
       v
   First home-screen experience
```

## 4. In-App Visual System and Navigation Chrome

The in-app visual system extends the master brand visual specification to mobile-specific contexts. Navigation chrome, tab structure, list patterns, card patterns, modal patterns, and form patterns are all specified.

**Colour application.** The master brand colour palette is deployed with mobile-specific adjustments for contrast and accessibility. Primary brand colour is reserved for primary actions and brand-affirmation surfaces. Secondary palette colours are deployed for category differentiation. Neutral palette anchors the majority of UI surface area.

**Typography.** The master brand typography system is deployed with mobile-specific scale adjustments. iOS uses the brand-aligned system font stack with Dynamic Type compatibility. Android uses the parallel stack with sp-based sizing. Arabic typography uses the documented Arabic-script master typeface with explicit pair-kerning for SalisAuto-specific brand-context strings.

**Iconography.** A single canonical iconography library covering 280+ icons across all apps. Icon library is maintained in Figma and synchronised to mobile build pipelines through automated tooling. New icon additions require Mobile Brand Standards Council review.

**Motion design.** A documented motion language covering transition durations (180ms standard, 280ms emphasised, 60ms incidental), easing curves (ease-out for entering elements, ease-in for departing elements), and animation patterns (scale-fade for cards, slide for navigation, shake for error states). Motion is specified to be brand-expressive without being distracting.

**Navigation chrome.** Tab-bar navigation on iOS, bottom-navigation on Android, with consistent iconography and labelling across both platforms. Top-bar chrome carries the SalisAuto wordmark on the home screen only; secondary screens carry contextual titles. Back-navigation patterns follow platform conventions while preserving SalisAuto motion language.

| Pattern | iOS treatment | Android treatment | Brand spec source |
|---------|----------------|-----------------------|------------------------|
| Primary navigation | Tab bar | Bottom navigation | Mobile Brand spec v3.2 |
| Modal sheets | iOS sheet | Bottom sheet | Mobile Brand spec v3.2 |
| Error states | iOS-style alert | Material snackbar | Mobile Brand spec v3.2 |
| Loading states | Skeleton loaders | Skeleton loaders | Mobile Brand spec v3.2 |
| Empty states | Illustrated empty state | Illustrated empty state | Mobile Brand spec v3.2 |

## 5. Notifications, Messaging, and Conversational Surfaces

Push notifications are a brand-expression surface as consequential as any in-app screen. A poorly-toned notification at 7 AM on a Friday morning is a brand violation regardless of its operational utility. The notifications standard governs voice, timing, frequency, and segmentation.

**Voice specification.** Notification copy follows a documented SalisAuto voice register — direct, respectful, action-oriented, never aspirational or marketing-heavy. Notification copy is reviewed against a 12-criterion checklist before deployment. Aspirational language ("Don't miss this amazing deal!") is prohibited. Action-clear language ("Your service appointment is confirmed for Tuesday 10 AM") is the standard.

**Timing rules.** Hard windows on notification delivery. Operational notifications (service updates, payment confirmations, dispatch alerts) may be sent at any time when the underlying event triggers them. Marketing notifications are restricted to weekdays 10 AM-to-6 PM Saudi time and may not be sent during Friday prayer windows (11:30 AM-to-1:30 PM) or during the last 10 days of Ramadan night hours. Promotional notifications must respect Saudi NCA push notification regulations including the explicit opt-in requirement.

**Frequency caps.** Operational notifications have no cap (any operational event may trigger notification). Marketing notifications are capped at three per month per user. Cross-channel coordination ensures that a customer receiving a marketing email is not simultaneously receiving a redundant push notification.

**In-app messaging.** In-app messages follow the same voice specification as push notifications. Banner and toast components carry the master brand visual treatment. Modal messages are reserved for high-priority customer-facing communications and require Mobile Brand Standards Council pre-approval.

**Conversational AI integration.** The mobile app integrates the SalisAuto AI chatbot through a brand-consistent conversational surface. The conversation UI uses the brand typography and colour system. The AI voice is the documented Khalid/Noura/Omar/Layla casting from the Voice AI brand framework. Voice-to-text and text-to-voice transitions are seamless and brand-coherent.

## 6. Accessibility, Localisation, and Dark-Mode Treatment

**Accessibility specification.** WCAG 2.2 AA compliance is mandatory across all mobile surfaces. Contrast ratios meet the 4.5:1 standard for normal text and 3:1 for large text. Touch targets meet the 44pt iOS / 48dp Android minimum. VoiceOver and TalkBack labels are documented for every interactive element. Dynamic Type scaling is supported across all text. Reduced-motion preferences are honoured by disabling decorative animations.

**Localisation specification.** The SalisAuto apps ship in Arabic and English with full right-to-left layout support for Arabic. Layout mirroring follows iOS and Android RTL conventions. Typography spacing accommodates the visual density differences between Latin and Arabic scripts. Cultural calibration extends to imagery, icon-content, and example data (Saudi license plate formats, Saudi name conventions, Saudi address structures).

**Dark-mode treatment.** Each app supports dark-mode with a documented dark palette derived from the master brand colour system. Dark mode is not simply colour-inverted — it is a parallel visual system with calibrated brand expression. Brand colours are adjusted to maintain perceptual consistency in low-light contexts. Photography and illustration are either dark-mode-native or have documented dark-mode variants.

**Reduced data mode.** A documented reduced-data experience for customers on constrained networks. Heavy imagery is replaced with lightweight equivalents. Video autoplay is disabled. The brand expression is preserved through typography and colour even when imagery is downgraded.

| Surface | Accessibility | Localisation | Dark mode |
|---------|----------------|---------------|--------------|
| Consumer app | WCAG 2.2 AA | Arabic + English | Supported |
| Workshop app | WCAG 2.2 AA | Arabic + English | Supported |
| Field ops app | WCAG 2.2 AA | Arabic | Supported (high-contrast variant for outdoor use) |
| OEM partner app (planned) | WCAG 2.2 AA | Arabic + English + multilingual | Supported |

## 7. Governance, Release Discipline, and Roadmap

**Mobile Brand Standards Council.** Standing cross-functional council with bi-weekly cadence (more frequent than other brand councils given the high release cadence). Members: head of mobile design, head of brand, head of product (mobile), head of QA, accessibility lead, and rotating release managers. Decisions are documented and the brand-violation backlog is tracked as a standing agenda item.

**Pre-release review.** Every customer-facing build requires Mobile Brand Standards Council review before submission to App Store or Google Play. Review covers visual conformance, copy conformance, accessibility conformance, and notifications-strategy conformance. Failed reviews block the release until violations are remediated.

**Brand violation tracking.** A brand-violation backlog is maintained in the council's tracking system. Violations are categorised by severity (P0 — release-blocker, P1 — must-fix in next release, P2 — must-fix within quarter, P3 — backlog). Aggregate violation count is reported monthly to the executive team as a brand-health indicator.

**Eighteen-month roadmap.**

- Months 1-3 — Standards documentation finalisation, council operationalisation
- Months 4-6 — Mobile design-system Figma library integration, automated brand-conformance tooling
- Months 7-12 — OEM partner app development with full brand integration from day one
- Months 13-18 — Annual standards refresh aligned with iOS and Android platform releases, accessibility advancement to WCAG 2.2 AAA target

## 8. Practical Use Cases

**Use Case 1 — App Store screenshot quarterly refresh.** The Q3 screenshot refresh introduces a new SalisAuto Connect feature. The mobile brand council reviews the proposed screenshot set against the documented narrative arc, identifies that screenshot 4 (credibility marker) uses an outdated customer count, and that screenshot 5 (regional context) imagery is sourced from a non-licensed stock library. Both issues are remediated before App Store submission. The refresh is approved and submitted on schedule.

**Use Case 2 — Push notification voice violation caught in pre-release.** A marketing-team-drafted push notification reads "Hurry! Your dream service appointment is waiting — book now before it's gone!" The pre-release review catches the violation against the voice specification (aspirational language, urgency framing, marketing-heavy register). The notification is rewritten as "Your service slot at Workshop X is available Tuesday 10 AM — tap to confirm." The revised notification is council-approved and deployed.

**Use Case 3 — iOS 19 release platform-change accommodation.** Apple's iOS 19 release introduces new Dynamic Island treatments and modified navigation guidelines. The mobile brand council reviews the platform changes and updates the SalisAuto mobile brand specification to accommodate the new conventions while preserving brand expression. The specification update is communicated to product and engineering teams, and the next major release fully implements the updated specification on the first iOS 19 release wave.

## 9. Related Topics

- Document 03 — Website brand standards (cross-channel digital brand coherence)
- Document 07 — Brand tracking research (mobile-app-specific brand-tracking module)
- Document 12 — Voice AI brand casting (in-app voice integration)
- Document 13 — Sub-brand architecture (mobile app naming and architectural treatment)
- Product roadmap (separate document — feature delivery alignment)
- Accessibility programme (separate document — WCAG conformance management)

## 10. Sources

- Apple Human Interface Guidelines, 2026 edition
- Google Material Design 3 documentation, 2026 edition
- Saudi National Cybersecurity Authority mobile-app guidelines, 2025
- App Store Optimisation MENA benchmarks, AppTweak 2025 report
- Internal SalisAuto mobile analytics, 2024-2025
- WCAG 2.2 AA specification (W3C)
- Saudi Authority for Intellectual Property mobile-asset trademark filings
- Sensor Tower MENA mobile market intelligence, 2025
- "Mobile Brand Expression in High-Frequency Apps" — Nielsen Norman Group, 2024

## 11. Audiences

- Chief Marketing Officer (programme oversight)
- Chief Product Officer (mobile product strategy)
- Chief Technology Officer (engineering alignment)
- Head of Brand (council membership)
- Head of Mobile Design (council operational lead)
- Mobile Engineering Leadership (implementation accountability)
- QA Leadership (release-discipline enforcement)
- Customer Research and Accessibility leads
