---
name: salis-frontend
description: >
  Build or edit SALIS AUTO frontend (anything under app/src) so it passes the repo's
  static gates on the FIRST try. Activate whenever adding or changing a screen,
  component, colour, style, icon, or aria-label in app/src, or when a task mentions
  UI, mobile, responsive, Arabic/RTL, brand, theme, or accessibility. These rules are
  enforced by CI (scripts/check-tokens, check-i18n, check-a11y, check-no-fake,
  lint:css, lint:a11y) — generic frontend advice fails here, this skill is the
  SALIS-correct version of it.
---

# SALIS AUTO frontend skill

`app/` is guarded by ten static gates. Standard UI advice **breaks** them. Follow
these rules while you write, then run the gates before you finish (see salis-verify).

## 1. Brand palette — only BLUE and ORANGE hues exist
`check-tokens.mjs` converts every hex / `rgb()` in `app/src` to HSL and allows **only**:
- **Blue** 190–260° and **Orange** 15–45°.
- Neutrals are exempt only when `s < 0.18 || l < 0.08 || l > 0.94` (greys / near-black / near-white).

**Red, yellow, GREEN, teal, purple, pink are forbidden brand-wide.** This is the #1 way
outside UI advice fails here:
- ❌ "success = green, error = red, warning = amber" → CI failure.
- ✅ **Blue = success/positive. Orange = warning/error/destructive. Green never.**
- ✅ Carry semantic state with **icon + text + weight + position**, not a forbidden hue.

## 2. Use tokens, never raw literals
Every colour must be a CSS variable from `app/src/styles/tokens/*.css` — not a hex.
`inlineTokens` (a hex that duplicates a token's value) has a **budget of 3** in
`project-control/BASELINE.json`, which is a **ratchet: numbers may fall, never rise.**
Never raise the baseline to admit new code — use the token instead. Common mappings:
- `#0A5ED7` → `var(--salis-blue)` · `#0BB3FF` → `var(--salis-blue-bright)`
- `#0B1F3B` → `var(--salis-navy)` · `#F97316` → `var(--salis-orange)`
- `rgba(10,94,215,.1)` → `var(--tint-blue)` · muted text → `var(--text-muted)`
Read `app/src/styles/tokens/{colors,typography,spacing,effects}.css` — they are the
source of truth. If a value you need has no token, add the token, don't inline the hex.

## 3. RTL-safe CSS (the app is bilingual AR/EN)
Use **logical properties only** — the CSS linter rejects physical ones:
- `margin-inline-start/-end`, `padding-inline-*`, `inset-inline-*`, `text-align: start/end`.
- ❌ never `margin-left/right`, `left/right`, `padding-left/right`, `text-align:left/right`.
- Mirror icons/chevrons with logical direction, not hardcoded sides.

## 4. Accessibility + i18n
- Every interactive element needs an **aria-label that is a translated string** (from the
  i18n catalog), never a hardcoded English literal — `check-i18n` + `check-a11y` enforce this.
- Keep contrast within the brand inks (`--text-*` tokens already clear WCAG AA).

## 5. No placeholders / fakes
`check-no-fake` fails on `TODO`, `FIXME`, lorem ipsum, fake data, stub returns, and
"coming soon" left in shipped code. Build the real thing or don't touch the file.

## 6. Finish by proving it
Before emitting a done result, from `app/` run `npm run gates && npm run typecheck`
(see the salis-verify skill) and fix anything red. A green local gate is the only
evidence the change will pass CI.
