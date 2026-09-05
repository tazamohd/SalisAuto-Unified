# Agent F — Frontend, Design System, Accessibility, Localization

Read-only scan. Evidence is `path:line`. Registry figures are mined from
`project-control/MASTER_REGISTRY.json` (generated 2026-09-05, 424 entries).

---

## 1. Design system comparison

Three design systems exist and only one is token-driven. Root `app/` defines its
palette, type, spacing and effects as CSS custom properties in
`app/src/styles/tokens/` (5 files) and `app/tailwind.config.js:1-103` maps every
utility onto those variables — no hex in the config. It has a gate,
`app/scripts/check-tokens.mjs:1-12`, that fails on forbidden hues and on hex
literals that drift from the token set, plus `app/scripts/check-logical-css.mjs:1-9`
that fails physical-direction utilities so RTL cannot silently mirror wrong. Its
48 UI primitives and 16 shells are hand-written — no Radix, no shadcn, no
`class-variance-authority` in `app/package.json` — which is why they carry the
a11y behaviour the audit describes (focus trap in `Modal`, `<th scope>` in
`DataTable`, `aria-hidden` in `Icon`; `docs/A11Y_AUDIT.md:24-33`).

`legacy/salis-gms/client` is stock shadcn/ui "new-york" over Radix
(`legacy/salis-gms/components.json`, 27 `@radix-ui` deps) with a *monochrome*
brand palette hardcoded in `legacy/salis-gms/tailwind.config.ts:9-15`
(`salis-black #010101`) — directly contradicting the root's blue/orange brand.
`legacy/gms-design-system` is the same shadcn config (byte-identical
`components.json`) reduced to a 9-component `ds/` scaffold over 14 pages; it is a
style study, not a system. The two legacy trees are the only place Arabic *keys*
are professionally complete and the only place Hijri dates exist.

**Recommendation: root `app/` is canonical.** It is the only tokenised system,
the only one with enforcement gates, it carries 373 built screens against the
legacy 206 pages, and its brand matches the registry and brand docs. Port two
things out of legacy rather than adopting it: `hijriDateFormatter` and the
multi-locale JSON structure.

| | root `app/` | `legacy/salis-gms/client` | `legacy/gms-design-system` |
|---|---|---|---|
| Component library | hand-written | shadcn/ui + Radix (27 pkgs) | shadcn/ui scaffold |
| UI primitives | 48 (`components/ui`) | 52 (`components/ui`) | 9 (`components/ds`) |
| Shells / layouts | 16 (`components/shell`) | 4 (`components/layouts`) | 2 (`shell`, `salis-sidebar`) |
| Feature components | — (in screens) | 69 | 3 |
| Screens / pages | 373 | 206 | 14 |
| Token strategy | CSS vars, gated | hex in tailwind config | hex in tailwind config |
| Brand | blue `#0A5ED7` / orange `#F97316` | monochrome `#010101` | monochrome |
| Theming | `.dark` class + `PreferencesProvider` | shadcn HSL vars | shadcn HSL vars |
| i18n | own `t()`, EN+AR | i18next, 7 locales | none |
| Hijri | absent | `lib/hijriDateFormatter.ts` | absent |

---

## 2. Registry aggregates

424 entries, all `status: IMPLEMENTED`, 0 placeholders, 0 unregistered designs.

| Dimension | MISSING | PARTIAL | DONE / VERIFIED |
|---|---:|---:|---:|
| Empty state | 193 | — | 231 |
| Error state | 255 | — | 169 |
| Success state | 315 | — | 109 |
| Loading state | 224 | — | 200 |
| Accessibility | **424** | 0 | **0** |
| Arabic | 0 | 339 | 85 |
| RTL | 0 | 413 | 11 |
| Tablet | 287 | 133 | 4 |
| Mobile | 7 | 263 | 154 |

Flag counts (raised only where the generator expects the state):
`TABLET_MISSING` 287 · `ARABIC_MISSING` 339 · `SUCCESS_MISSING` 230 ·
`MOCK_ONLY` 174 · `ERROR_MISSING` 163 · `LOADING_MISSING` 160 ·
`EMPTY_MISSING` 135 · `NO_RBAC_MODULE` 212 · `MOBILE_MISSING` 7 ·
`DESKTOP_ONLY` 7 · `RTL_BROKEN` 0.

**Caveat that changes how to read the a11y row:** `accessibility` is a literal
constant in the generator — `accessibility: 'MISSING'` at
`app/scripts/build-registry.mjs:904` and `:955`, with `visualTests: false,
accessibilityTests: false` at `:911` and `:962`. 424/424 is therefore "never
assessed per screen", not "424 broken screens". The same applies to
`tabletVerified: 4`, which is exactly the 4 routes literally named in
`app/e2e/tablet.spec.ts` (`tabletStateOf`, `build-registry.mjs:736-741`).

### Launch-critical screens

| Screen | Route | Empty | Error | Success | A11y | Arabic | Tablet | Mobile | Data |
|---|---|---|---|---|---|---|---|---|---|
| D-Dashboard | /dashboard | DONE | DONE | MISSING | MISSING | VERIFIED | DONE | DONE | live |
| D-JobCards | /job-cards | DONE | DONE | MISSING | MISSING | VERIFIED | DONE | DONE | live |
| D-JobCardDetail | /job-card-detail | DONE | DONE | DONE | MISSING | PARTIAL | PARTIAL | DONE | live |
| D-WorkshopInspection | /workshop-inspection | MISSING | MISSING | DONE | MISSING | PARTIAL | PARTIAL | **MISSING** | mock |
| F-021 VehicleInspections | /vehicle-inspections | MISSING | MISSING | MISSING | MISSING | VERIFIED | MISSING | PARTIAL | mock |
| D-Appointments | /appointments | DONE | DONE | MISSING | MISSING | VERIFIED | MISSING | DONE | live |
| D-AppointmentCalendar | /appointment-calendar | DONE | DONE | MISSING | MISSING | PARTIAL | MISSING | DONE | live |
| D-Invoices | /invoices | DONE | DONE | DONE | MISSING | VERIFIED | DONE | DONE | live |
| D-InvoiceCreate | /invoice-create | MISSING | MISSING | DONE | MISSING | PARTIAL | PARTIAL | DONE | live |
| D-InvoiceDetail | /invoice-detail | DONE | DONE | MISSING | MISSING | PARTIAL | PARTIAL | DONE | live |
| D-Inventory | /inventory | DONE | DONE | MISSING | MISSING | VERIFIED | MISSING | DONE | live |
| F-054 InventoryManagement | /inventory-management | DONE | MISSING | MISSING | MISSING | PARTIAL | MISSING | PARTIAL | mock |
| D-PurchaseOrder | /purchase-order | DONE | DONE | DONE | MISSING | PARTIAL | MISSING | DONE | live |
| F-069 PurchaseOrders | /purchase-orders | MISSING | MISSING | MISSING | MISSING | PARTIAL | MISSING | PARTIAL | mock |
| D-CustomerPortal | /customer-portal | DONE | DONE | MISSING | MISSING | PARTIAL | MISSING | PARTIAL | live |
| D-CustomerPortal.Booking | /customer-portal/booking | MISSING | DONE | MISSING | MISSING | PARTIAL | MISSING | PARTIAL | live |
| D-Login | /login | MISSING | MISSING | DONE | MISSING | VERIFIED | PARTIAL | **MISSING** | n/a |

---

## 3. Localization

**Mechanism.** No i18n library in the root app. `PreferencesProvider`
(`app/src/providers/PreferencesProvider.tsx`) lazy-loads the dictionary,
`app/src/providers/PreferencesProvider.tsx:80-84` merges
`{ ...AR, ...AR_OVERRIDES }`, and `useT()` (`:193`) returns
`source => rtl ? (LOOKUP[source] ?? source) : source`. The English string *is*
the key, so a missing translation degrades silently to English — the exact
failure mode `docs/I18N_RTL.md:18-27` names.

**Where the strings live.** `app/src/data/generated/ar.ts` — 2,122 keys,
machine-generated from the design bundle, must not be hand-edited
(`app/src/data/ar-overrides.ts:1-8`). `app/src/data/ar-overrides.ts` — 4,089
hand-maintained keys that win over the generated ones. 6,128 distinct keys total.

**Coverage.** 373 screen files call `t('...')` with 3,239 distinct literal keys;
3,234 have Arabic (**~100 %**); the 5 residuals are apostrophe-escaping artifacts
in marketing copy. Two gates keep it there: `app/scripts/check-i18n.mjs:1-13`
fails on any uncovered literal key and *counts* dynamic `t(variable)` call sites
rather than dropping them, and `app/src/data/ar-coverage.test.ts:30-50` reports
the gap plus asserts no override has rotted. The registry's 339 `ARABIC_MISSING`
is therefore not missing keys — `arabicStateOf`
(`app/scripts/build-registry.mjs:747-760`) only marks VERIFIED the 85 routes that
carry an `arabicHeading` assertion in the smoke suite; the rest are dynamic-key
or unasserted, not untranslated.

**Legacy, for comparison:** i18next + `LanguageDetector`, 7 locales
(`legacy/salis-gms/client/src/i18n/config.ts:1-35`), `ar.json` at 2,690 keys with
**0 missing** and 1 identical-to-English — a genuinely complete, nested,
namespaced dictionary and the better long-term key structure.

**RTL.** `document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr'` at
`app/src/providers/PreferencesProvider.tsx:117-119` — one attribute, one markup
tree, no mirrored components. Enforced by `check-logical-css.mjs` (physical
utilities banned) and asserted by `app/e2e/rtl.spec.ts:20-36`, which checks
`dir`/`lang`, no horizontal overflow, Latin runs pinned `dir="ltr"`, the Noto
Sans Arabic face loaded, and mirrored chevrons. `RTL_BROKEN` is 0 across 424
screens.

**Hijri: absent from the root app.** `grep -rni hijri app/src` returns nothing.
Dates are Gregorian-with-Latin-digits by deliberate choice —
`app/src/lib/formatDate.ts:13-15` pins `ar-SA-u-nu-latn-ca-gregory`. A working
implementation exists only in legacy:
`legacy/salis-gms/client/src/lib/hijriDateFormatter.ts:8-21`
(`formatHijriFirst`, `formatHijriFirstArabic`, Ramadan detection) over
`shared/hijriUtils`, with keys `hijriCalendar` in both
`i18n/locales/en.json:1148` and `ar.json:1148`. Requirements do ask for it:
`docs/system/coding-standards.md:290` ("display where required, not for
storage") and `docs/testing/regression-test-suite.md:265` (REG-RTL-UI-013, P3,
never written).

**Bilingual print.** `app/src/components/ui/PrintLayout.tsx` renders *one*
language — every label goes through `t()` (`:59-172`) so an Arabic session
prints Arabic-only and an English session English-only. Identifiers, dates and
money are pinned `dir="ltr"` (`:101,114`). There is no side-by-side EN/AR
document anywhere: `grep -ril bilingual` over `app/src`,
`legacy/salis-gms/client/src` and `legacy/salis-gms/server` returns nothing. For
ZATCA-style invoices that is a compliance gap, not a polish one.

---

## 4. Mobile

**Real mobile vs squeezed desktop.** The registry separates them as `mobileType`:
**113 A-designed** screens have a dedicated `*.Mobile.dc.html` design and a
purpose-built layout; **309 B-responsive** screens are the desktop composition
reflowed; 2 are `native-frame` (`/native/android`, `/native/i-os`). By state:
154 mobile DONE, 263 PARTIAL, 7 MISSING. The 7 MISSING are also the 7
`DESKTOP_ONLY` — and they are damaging ones: `/login`, `/onboarding`,
`/settings`, `/workshop-check-in`, `/workshop-delivery`, `/workshop-inspection`,
`/workshop-qc`. A phone cannot log in, and the four workshop-floor screens most
likely to be used on a phone or tablet in a bay have no mobile treatment.

**Shell.** `AppShell` swaps to `MobileShell` below 860 px — a real 56 px header
composition, not a collapsed sidebar (`app/src/components/shell/MobileShell.tsx:12-17`).
`app/scripts/mobile-audit.mjs:1-14` loads every route at 390×844 and names the
element causing sideways scroll.

**Capacitor.** `app/capacitor.config.ts` — `com.salisauto.app`, `webDir: dist`,
`androidScheme: https`, `allowMixedContent: false`, splash/status-bar/keyboard
plugins configured. Native projects are checked in: `app/android/` (gradle
wrapper, `variables.gradle`, `capacitor.settings.gradle`) and `app/ios/App`.
Capacitor 8.5 with `@capacitor/haptics`, `keyboard`, `splash-screen`,
`status-bar`, `app` in `app/package.json:37-45`. There is no device or emulator
test in the harness — Playwright projects are `desktop` 1280×720 and `mobile`
390×844 only (`app/playwright.config.ts:44-55`), both Chromium web views.

**Technician flows.** 24 technician routes. Only `/technicians` and
`/technician-schedule` are A-designed with mobile DONE; the other 22 —
including `/technician-portal-my-jobs`, `/technician-portal-time-clock`,
`/technician-portal-parts`, and the whole `/technician-app-*` family — are
B-responsive with mobile PARTIAL. The technician app, the most phone-bound
persona in the product, has no dedicated mobile design in the build.

**Tablet is the weakest axis.** 287 MISSING (no `md:`/`lg:` layout in source at
all), 133 PARTIAL, 4 DONE. `app/e2e/tablet.spec.ts:21-40` sweeps 4 portrait +
4 landscape iPad sizes across 5 layout families, and deliberately asserts only
overflow, shell selection and touch-target size — visual fidelity at 768–1024 is
explicitly deferred (`:17-19`).

---

## 5. Accessibility

**What runs.** Two static gates and four runtime specs.
`app/scripts/check-a11y.mjs` tokenises every `.tsx` for six rules — `img-alt`,
`noninteractive-role`, `control-name`, `field-label`, `link-name`, `svg-hidden` —
all at 0 (`docs/A11Y_AUDIT.md:28-40`), plus `check-a11y-copy.mjs`.

- `app/e2e/a11y.spec.ts` — axe-core over **12 screens**, one per shell family
  (`:35-48`), WCAG 2.x A/AA tags. Every serious/critical violation *except*
  contrast fails outright; `color-contrast` ratchets against
  `project-control/BASELINE.json → axeColourContrastNodes`, currently **57 nodes
  across 24 route×project keys**, worst `/customer-portal` (14 desktop, 13
  mobile) and `/job-cards` (8 desktop, 6 mobile).
- `app/e2e/axe.spec.ts` — the broader sweep: 24 hero routes × light/dark ×
  en/ar. **Its baseline file does not exist.** `app/e2e/axe-baseline.json` is
  absent, so `baseline[key] === undefined` on every case and the spec only
  annotates (`axe.spec.ts:44-47`). It asserts nothing today.
- `app/e2e/keyboard.spec.ts` — skip link is the first tab stop and lands in
  `#main-content`, sidebar groups toggle `aria-expanded` from the keyboard,
  modal focus trap and Escape restore, ⌘K palette. Desktop project only
  (`:11`).
- `app/e2e/reduced-motion.spec.ts` — creates a context with
  `reducedMotion: 'reduce'`, asserts the preference is actually live, then
  asserts no element with an `animate-*` class has a computed animation over
  50 ms.
- `app/e2e/states.spec.ts` — header present before the body settles, no-match
  search explains itself, kit screen with no rows renders an empty state.

**What does not run.** Per-screen a11y is unassessed for all 424 screens (§2
caveat). `app/e2e/visual.spec.ts:11` is `test.skip` unless `VISUAL=1` and no
`*-snapshots` directory exists, so visual regression has never produced a
baseline. Screen-reader semantics beyond axe's name computation, touch-target
size outside the tablet spec, zoom/reflow at 200 %, and the 412 non-hero routes
are untested. No mobile-project keyboard run (`keyboard.spec.ts:11` skips below
860 px), and no axe pass on the 22 technician or the 12 portal routes.

**Palette risk.** `app/src/styles/tokens/colors.css:16-19` sets
`--success: var(--salis-blue)` and `--warning` **and** `--destructive` both to
`var(--salis-orange)`. Destructive and warning are visually identical, and
status is carried by hue alone — a WCAG 1.4.1 concern the brand rule
(green/red forbidden) makes structural rather than incidental.

---

## 6. Release blockers, ranked

| # | Blocker | Evidence | Smallest fix |
|---|---|---|---|
| 1 | `/login` has no mobile layout — a phone cannot sign in. Also empty+error state MISSING. | registry `D-Login`: `mobile: MISSING`, flags `MOBILE_MISSING`,`DESKTOP_ONLY` | Build the `.Mobile.dc.html` login design already in the bundle; it is one screen. |
| 2 | `axe.spec.ts` asserts nothing — its ratchet file was never generated, so the 24-route × theme × lang sweep is dead weight. | `app/e2e/axe.spec.ts:17,44-47`; `app/e2e/axe-baseline.json` absent | Run `AXE_UPDATE=1 npx playwright test e2e/axe.spec.ts` on the CI image, commit the baseline. |
| 3 | Four workshop-floor screens (`check-in`, `inspection`, `delivery`, `qc`) are desktop-only — the bay tablet/phone use case is unbuilt. | registry flags `MOBILE_MISSING`+`DESKTOP_ONLY` on those 4 routes | Build their mobile designs, or give them a B-responsive reflow before launch. |
| 4 | No bilingual (EN/AR side-by-side) invoice or document output; ZATCA-style documents need both. | `app/src/components/ui/PrintLayout.tsx:59-172` all through `t()`; `grep -ril bilingual` = 0 hits | Add a `bilingual` prop to `PrintLayout` that renders label pairs from `AR[label] ?? label` next to the English. |
| 5 | Hijri dates absent from the root app despite a written requirement and a P3 regression case. | `grep -rni hijri app/src` = 0; `docs/system/coding-standards.md:290`; `docs/testing/regression-test-suite.md:265` | Port `legacy/salis-gms/client/src/lib/hijriDateFormatter.ts` and expose it as a `formatDate` style, display-only. |
| 6 | Per-screen accessibility is a hardcoded constant, so the registry cannot report a11y readiness for any of 424 screens. | `app/scripts/build-registry.mjs:904`, `:955`, `:911`, `:962` | Derive `accessibility` from the axe/a11y spec route lists (as `tabletStateOf` already does at `:736-741`) instead of literal `'MISSING'`. |
| 7 | 315 screens give no success feedback — a write completes silently. Includes `/dashboard`, `/job-cards`, `/inventory`, `/appointments`, `/customer-portal`. | registry `successState`, flag `SUCCESS_MISSING` ×230 | Fire the existing `Toast` from the shared mutation path in `ListPage`/`DetailPage` rather than per screen. |
| 8 | 255 screens have no error state — a failed read shows nothing and offers no retry. `/invoice-create`, `/purchase-orders`, `/inventory-management` among them. | registry `errorState`, flag `ERROR_MISSING` ×163 | Wrap the shells in the existing `ErrorBoundary` + `States.tsx` error variant at `ListPage`/`DetailPage` level. |
| 9 | Tablet is unwritten for 287 screens; only 4 routes are verified at 768–1024. | registry `tablet`; `app/e2e/tablet.spec.ts:36-40`; `build-registry.mjs:736-741` | Extend `tablet.spec.ts`'s SCREENS list to one route per layout family per module — overflow assertions are cheap and catch the worst of it. |
| 10 | Contrast debt is real and concentrated: 57 axe nodes, 27 of them on `/customer-portal` — the screen customers actually see. | `project-control/BASELINE.json → axeColourContrastNodes`; `app/e2e/a11y.spec.ts:22-30` | Darken the orange/bright-blue-on-white pairs in `app/src/data/generated/badges.ts`; it is a palette decision on two hues. |
| 11 | `--warning` and `--destructive` are the same orange, and status is hue-only. | `app/src/styles/tokens/colors.css:16-19` | Split `--destructive` to the darker `--salis-orange-hover` and pair every status colour with an icon or text label. |
| 12 | Visual regression has never produced a baseline, so no screen is protected against layout drift in dark mode or Arabic. | `app/e2e/visual.spec.ts:11`; no `*-snapshots` directory | Run `VISUAL=1 … --update-snapshots` once on the CI Linux image and commit. |

---

### Notes on method

`accessibility`, `visualTests`, `accessibilityTests`, `securityTests` and
`performanceTest` are literals in the generator and carry no per-screen signal.
`arabic: PARTIAL` means "not certified by a smoke assertion", not "untranslated"
— measured Arabic key coverage over the screens is ~100 %. `tablet: DONE`
means "named in `tablet.spec.ts`", which is why it reads 4.
