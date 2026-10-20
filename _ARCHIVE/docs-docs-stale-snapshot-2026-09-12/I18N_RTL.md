# Internationalisation and RTL

| Field | Value |
|-------|-------|
| Document ID | SA-ENG-I18N-001 |
| Type | Normative |
| Owner | 19 Arabic & RTL (facts) / 24 Documentation (structure) |
| Source of truth | `app/scripts/check-i18n.mjs`, `app/scripts/check-logical-css.mjs`, `app/src/data/generated/ar.ts` |
| Generated | No |
| Last verified | 2026-09-06 against `7d83317a` |

Related: [Design System](components.md) · [Accessibility audit](A11Y_AUDIT.md) · [Handoff I18N spec](../project/handoff/I18N.md)

---

## 1. Model

The app renders Arabic **from the same markup as English**. There is no
mirrored component tree and no second layout. Two consequences follow, and both
are enforced by a gate rather than by review habit:

1. Any English string that reaches the UI without an Arabic entry renders as
   English while the app is in Arabic. It fails quietly.
2. Any physical-direction CSS utility mirrors wrong instead of breaking
   loudly.

Both failure modes are silent, which is why both have a static check.

---

## 2. Translation lookup

`t` is provided by `PreferencesProvider` and resolves:

```
rtl ? (LOOKUP[source] ?? source) : source
```

The English literal is the key. There is no key namespace and no `en.json` —
English is the source text.

`LOOKUP` is the union of two files:

| File | Maintained by | Purpose |
|------|---------------|---------|
| `app/src/data/generated/ar.ts` | generator | Bulk dictionary |
| `app/src/data/ar-overrides.ts` | hand | Corrections and terms the generator gets wrong |

An override wins. When a generated translation is wrong, fix it in the
overrides file — editing the generated file loses the change on the next
regeneration.

---

## 3. The Arabic-completeness gate

`npm run check-i18n` (in `app/`) statically scans `src` for literal-argument
`t('...')` call sites, subtracts the union of the two dictionaries above, and
fails on anything left uncovered.

```bash
cd app && npm run check-i18n
```

### Dynamic call sites

`t(variable)`, `t(a ?? 'b')`, `` t(`x${y}`) `` and `t('a' + b)` cannot be
resolved statically. The gate **skips and counts** them rather than silently
dropping them, so the residual, unverifiable gap stays visible in the output.
A rising skip count is a regression even when the gate passes.

---

## 4. The logical-CSS gate

`npm run lint:css` (`app/scripts/check-logical-css.mjs`) fails on any
physical-direction Tailwind utility that has a logical equivalent.

| Banned | Use instead |
|--------|-------------|
| `ml-*`, `mr-*` | `ms-*`, `me-*` |
| `pl-*`, `pr-*` | `ps-*`, `pe-*` |
| `text-left`, `text-right` | `text-start`, `text-end` |
| `border-l*`, `border-r*` | `border-s-*`, `border-e-*` |
| `rounded-tl/tr/bl/br` | `rounded-ss/se/es/ee` |
| `left-*`, `right-*` | `start-*`, `end-*` |

The matcher requires a real Tailwind value (`auto`, `full`, `px`, a
number/fraction, or an arbitrary `[…]` value), so prose in a comment and an
identifier such as `ml-fraud-detection` in a data file are not flagged.

Physical utilities remain correct for things that genuinely do not mirror — an
icon that must always point the same way, for instance. Those need an explicit
justification at the call site.

---

## 5. Content rules

- **Numerals.** Western Arabic numerals throughout. Do not switch to
  Eastern Arabic numerals per-surface.
- **Dates and currency.** Formatted through shared helpers, never inline.
- **Mixed-direction strings.** A VIN, plate, part code or invoice number
  embedded in Arabic prose needs isolation so it does not reorder.
- **Translated `aria-label`s.** An accessible name in English inside an Arabic
  UI is an accessibility defect, not a cosmetic one. `npm run lint:a11y`
  (`check-a11y-copy.mjs`) covers this.

---

## 6. Where this is checked in CI

`npm run gates` runs `check-i18n` alongside the other static gates, so an
uncovered Arabic key fails CI.

**`lint:css` and `lint:a11y` are not in `gates`.** They exist as scripts and
must be invoked directly:

```bash
cd app && npm run gates      # includes check-i18n
cd app && npm run lint:css   # logical-CSS gate  - NOT in gates
cd app && npm run lint:a11y  # translated aria-labels - NOT in gates
```

The two RTL-specific checks are therefore advisory today: a physical-direction
utility can reach main without failing CI. Folding them into `gates` is the
fix, and is the highest-value change in this area.

---

## 7. Verification beyond the gates

Static checks prove coverage, not correctness. Arabic completeness and RTL
correctness are **separate release gates** and both require runtime
verification at the widths in
[Mobile and responsive](MOBILE_RESPONSIVE.md) — 360, 390, 430, 768, 820, 834,
1024, 1280, 1440, 1536+ — with no horizontal overflow in either direction.

---

## 8. Known gaps

- There is no Arabic glossary in `docs/`. Terminology currently lives in
  [`project/handoff/GLOSSARY.md`](../project/handoff/GLOSSARY.md) and
  [`knowledge-base/reference/glossary.md`](knowledge-base/reference/glossary.md), which are not
  reconciled with each other.
- Server-side messages (including every `error.message` in
  [Error Handling](ERROR_HANDLING.md)) are English-only. Arabic presentation of
  API errors is currently a client responsibility with no gate.
- The dynamic-`t` skip count has no ratchet; it can grow without failing CI.
