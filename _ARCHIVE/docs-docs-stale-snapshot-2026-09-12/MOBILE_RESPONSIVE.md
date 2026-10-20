# Mobile, Tablet and Responsive

| Field | Value |
|-------|-------|
| Document ID | SA-ENG-MOB-001 |
| Type | Normative |
| Owner | 18 Mobile & Tablet (facts) / 24 Documentation (structure) |
| Source of truth | `app/capacitor.config.ts`, `app/playwright.config.ts`, `app/scripts/check-logical-css.mjs` |
| Generated | No |
| Last verified | 2026-09-06 against `7d83317a` |

Related: [I18N and RTL](I18N_RTL.md) · [Design system](components.md) · [Accessibility audit](A11Y_AUDIT.md) · [Deployment](DEPLOYMENT.md)

---

## 1. One codebase, three form factors

There is no separate mobile application. The same React SPA is served on the
web and wrapped by Capacitor for Android and iOS. A layout that breaks at 390px
breaks in the shipped mobile app, because it is the same markup.

| Target | Delivery |
|--------|----------|
| Web | Vite build served as static assets |
| Android | Capacitor shell, `app/android` |
| iOS | Capacitor shell, `app/ios` |

---

## 2. Capacitor configuration

`app/capacitor.config.ts`:

| Setting | Value |
|---------|-------|
| App id | `com.salisauto.app` |
| App name | SALIS AUTO |
| Web directory | `dist` |
| Android scheme | `https` |
| Android mixed content | Disallowed |
| Splash / status bar / background | `#0B1F3B` (brand navy) |
| Status bar style | Dark |
| Keyboard | Resizes body, including full screen |

`allowMixedContent: false` matters: an API reached over plain HTTP from the
shell is blocked, which is the intended behaviour, not a bug to work around.

### Build

```bash
cd app
npm run build
npm run cap:sync        # copy dist into the native shells
npm run cap:android     # open Android Studio
npm run cap:ios         # open Xcode
```

`cap:sync` after every `build`. A native shell serving a stale `dist` is the
most common source of "the fix is not in the app".

---

## 3. Required widths

Every reviewable capability is verified at:

**360 · 390 · 430 · 768 · 820 · 834 · 1024 · 1280 · 1440 · 1536+**

360 is the small-Android floor, 390 and 430 are current iPhone widths, 768/820/834 are the tablet band that workshop and reception surfaces actually run on, and 1536+ is the desk.

### The hard rule

**No horizontal overflow at any width, in either direction.** A page that
scrolls sideways on a tablet in a service bay is a broken page, not a
compromise.

---

## 4. Automated coverage

`app/playwright.config.ts` defines two viewport projects:

| Project | Viewport |
|---------|----------|
| `desktop` | 1280 × 720 |
| `mobile` | 390 × 844 |

The E2E suite in `app/e2e/` runs across these, and includes `axe.spec.ts` for
automated accessibility checks.

**Two viewports are not ten widths.** The tablet band — 768, 820, 834 — has no
automated coverage at all, and that band carries the workshop and reception
surfaces. This is the largest gap in this area and is recorded in §7.

---

## 5. Direction

The app renders Arabic RTL from the same markup as English. Responsive work and
RTL work are therefore the same work: a physical-direction utility that mirrors
wrong is a responsive defect in Arabic even when it is correct in English.

`npm run lint:css` flags physical utilities that have logical equivalents —
but it is **not** part of `npm run gates`, so it must be run directly. See
[I18N and RTL](I18N_RTL.md) for the full mapping.

---

## 6. Touch and native considerations

- Touch targets sized for a gloved hand in a workshop, not a mouse pointer.
- The keyboard resizes the body; a form whose submit control is only reachable
  above the keyboard is unusable on device.
- Safe-area insets on iOS — `contentInset: 'automatic'` handles the default
  case, not a custom fixed footer.
- Offline behaviour is undefined. A tablet in a bay with poor signal currently
  gets network errors, not a degraded mode.

---

## 7. Known gaps

| Gap | Impact |
|-----|--------|
| No automated coverage at 768, 820 or 834 | The tablet band is verified by hand or not at all |
| No overflow assertion in CI | The "no horizontal overflow" rule is stated but not enforced |
| No visual regression at the required widths | Layout regressions are caught by eye |
| No RTL viewport project in Playwright | Arabic layout has no automated responsive coverage |
| `lint:css` not in `gates` | The logical-CSS rule is advisory, not enforced |
| Offline and poor-connectivity behaviour undefined | Real workshop conditions are untested |
| Native shell release process undocumented | Store submission, signing and versioning are not written down |
