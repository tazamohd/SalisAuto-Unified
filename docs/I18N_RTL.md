# Internationalisation and RTL

| Field | Value |
|-------|-------|
| Document ID | SA-ENG-I18N-001 |
| Type | Normative |
| Owner | 19 Arabic & RTL (facts) / 24 Documentation (structure) |
| Source of truth | `app/scripts/check-i18n.mjs`, `app/scripts/audit-arabic.mjs`, `app/scripts/check-logical-css.mjs`, `app/src/data/generated/ar.ts`, `app/src/lib/format.ts` |
| Generated | No |
| Last verified | 2026-12-09 — all 471 registry routes clean in both directions, desktop and 390px, role owner; 2026-09-24 — all 15 roles in Arabic |

Related: [Design System](components.md) · [Accessibility audit (archived)](99_ARCHIVE/A11Y_AUDIT.md) · [Handoff I18N spec](../project/handoff/I18N.md)

---

## 1. Model

The app renders Arabic **from the same markup as English**. There is no
mirrored component tree and no second layout. Two consequences follow, and both
are enforced by a gate rather than by review habit:

1. Any English string that reaches the UI without an Arabic entry renders as
   English while the app is in Arabic. It fails quietly.
2. Any physical-direction CSS utility mirrors wrong instead of breaking
   loudly.

Both failure modes are silent, which is why both have a check. The first has
two: a static one for literal keys, and a runtime one that renders every route
in Arabic, because most English reaches `t()` through a variable no static
scan can follow.

### Arabic is the default

`initialLanguage()` (`PreferencesProvider.tsx`) decides what a session with no
stored preference sees:

```ts
export function initialLanguage(): Language {
  const stored = readStored(STORAGE_KEYS.lang)
  return stored === 'en' ? 'en' : 'ar'
}
```

A first visit, or storage cleared, starts in Arabic — `<html lang dir>` is set
that way statically in `index.html` too, so there is nothing to flip before the
JS bundle loads. A session that has explicitly picked English (the language
switch on `LanguageSelection`, or the in-app toggle) stays English on every
later visit; the choice is written to `STORAGE_KEYS.lang` either way, so this
only ever decides the very first paint of a session storage has never seen.

**Test suites do not inherit this.** ~4,300 vitest component/screen tests and
~250 Playwright e2e tests assert English source strings, written before this
default existed and unrelated to what the default is. Rather than let a
product-default change silently flip hundreds of unrelated assertions, both
harnesses pin their own default to English explicitly and take Arabic only on
opt-in:

- **vitest** — `tests/helpers/render.tsx`'s `renderWithProviders` seeds
  `STORAGE_KEYS.lang = 'en'` unless a test passes `{ language: 'ar' }`. The
  small number of test files that mount `PreferencesProvider` directly
  (`route-smoke.test.tsx`, the `public-*` suites) do the same seeding by hand
  in their own render helper.
- **Playwright** — `playwright.config.ts`'s top-level `use.storageState`
  points at `e2e/default-storage-state.json`, which seeds the same key for
  every test's default `context`/`page` fixture — covering the majority of
  specs, which use that fixture directly with no per-test setup. A spec that
  creates its own context (`browser.newContext()`) does not inherit
  `use.storageState` and needs its own seed: `seedRole` (`e2e/helpers.ts`)
  sets it alongside the role it already seeds, and a spec that wants Arabic
  calls `seedLanguage(context, 'ar')` explicitly (`responsive.spec.ts`'s
  language-switch test does this, so it starts from a state where the switch
  demonstrably does something).

This is not a workaround: a test that does not seed a language was always
implicitly asserting "this doesn't depend on language" by using English
literals, and letting that implicit assumption ride on an ambient global is
worse test hygiene than making it explicit — which is exactly what broke
(682 tests, 111 files) the one time the ambient default actually changed.

**Scope.** This default applies to the SALIS AUTO SPA (`app/`) only — the
product this document and its gates cover. Other surfaces in this monorepo
(`legacy/salis-gms/`, `platform/super-app/`, the marketing sites under
`site/` and `sites/*`) are separate codebases with their own deployment and,
for the static bilingual site, their own SEO-significant canonical-URL and
`hreflang` structure; changing their default language is a distinct decision
outside this document's scope.

---

## 2. Translation lookup

`t` is provided by `PreferencesProvider` and resolves:

```
rtl ? (LOOKUP[source] ?? fallback(source)) : source
```

The English literal is the key. There is no key namespace and no `en.json` —
English is the source text.

`LOOKUP` is the union of three files, later ones winning:

| File | Maintained by | Purpose |
|------|---------------|---------|
| `app/src/data/generated/ar.ts` | generator | Bulk dictionary |
| `app/src/data/ar-supplement.ts` | hand | Keys that reach `t()` by variable — a definition's title, a nav label, a status from a row — and literal props handed to components that translate them (`<Field label="…">`) |
| `app/src/data/ar-overrides.ts` | hand | Literal `t('…')` keys, and corrections the generator gets wrong |

An override wins. When a generated translation is wrong, fix it in the
overrides file — editing the generated file loses the change on the next
regeneration. The three are lazy chunks: an English session downloads none.

### What `t()` does on a miss

Many values are not keys and never will be. In Arabic, a miss tries, in order:

1. **A date, time, duration or relative time** — `Jul 15, 2026`, `9:00 AM`,
   `3 days ago`, `28 min`, `15d 3h` — re-rendered in Arabic by
   `localizeLabel` (`app/src/lib/format.ts`).
2. **A quantity whose unit is a key** — `85 tons` keeps its number and
   translates the unit.
3. Otherwise the source, unchanged. Record data — a name, a plate — lands here,
   and that is correct.

So `t(row.due)` is the right way to show a fixture date, and a bare string cell
in `DataTable`, `MobileCardRow` or the feature kit is passed through `t()` by the
component (a `code` column never is).

### Components translate their text props

`PageHeader`, `FeatureHeader`, `Section`, `MobilePageHeader`, `MobileCardHeader`,
`MobileCardRow`, `StatCard`, `DataTable` (caption, headers), `Field`, `Modal`,
`EmptyState`, `TabList` and the rest call `t()` on the strings they are given.
Pass the English; passing `t('…')` as well is harmless (`t()` of Arabic returns
it unchanged).

---

## 3. The Arabic-completeness gate

`npm run check-i18n` (in `app/`) statically scans `src` for literal-argument
`t('...')` call sites, subtracts the union of the two dictionaries above, and
fails on anything left uncovered.

```bash
cd app && npm run check-i18n
```

It applies the same rule to **literal text props** — `label`, `title`,
`subtitle`, `caption`, `hint`, `placeholder`, `description`, `aria-label`,
`alt`, `confirmLabel`, `emptyText`, `heading` — because the shared components
translate them, and much of that copy lives in modals no crawl opens. A literal
on a raw HTML element (`<input placeholder="…">`) fails outright: nothing
translates it.

### Dynamic call sites

`t(variable)`, `t(a ?? 'b')`, `` t(`x${y}`) `` and `t('a' + b)` cannot be
resolved statically. The gate **skips and counts** them rather than silently
dropping them. What they resolve to is checked at runtime by the audit below,
which is why the skip count may grow: a value newly passed through `t()` is a
value newly translated, and the audit fails if it has no Arabic.

### Never build a sentence from English parts

`` `Reject ${noun}?` `` has no key and never can. Write the whole sentence per
case (`ApprovalInbox`'s `KIND_REJECT_TITLE`), or keep the identifier out of the
sentence.

---

## 3a. The runtime Arabic audit

`npm run audit-arabic` (in `app/`, against `vite preview` on 4173) loads every
registry route with the app in Arabic and fails on any English left on screen:

- **misses** — strings that reached `t()` with no entry, reported by
  PreferencesProvider's `__salisI18nMisses` hook. Fix: a dictionary line.
- **leaks** — Latin text in the DOM, and in `placeholder`, `aria-label`,
  `title` and `alt`. Fix: at the render site.

```bash
cd app && npm run build && npx vite preview --port 4173 &
npm run audit-arabic                     # 1440px, owner
npm run audit-arabic -- --mobile         # 390px card layouts
npm run audit-arabic -- --role customer  # any of the 15 roles
npm run audit-arabic -- --lang en        # the reverse: Arabic on an English page
```

CI runs desktop and mobile. Exempt, because translating it would be wrong:
brand and third-party product names, demo record data (people, vehicles,
companies, catalogue parts, user-written text), identifiers, and data shapes
(codes, amounts, emails, readings in SI units). The terms live in
`app/scripts/arabic-audit-allow.json`, grouped with a reason each; the shapes
in `app/scripts/lib/arabic-exempt.mjs`, which `check-i18n` shares so both gates
mean the same thing by "fully Arabic". UI copy never goes in the allowlist.

### The reverse direction, and text that is foreign on purpose

`--lang en` asks the same question backwards: what Arabic is on an *English*
page? A hardcoded Arabic literal reads to an English reader exactly as a
hardcoded English one reads to an Arabic reader, so each counts as a leak of
the script the reader did not ask for.

Some text is foreign deliberately and must stay so. A language switcher names
the language it switches **to**, in that language — «عربي» on the English page.
A picker offering both names each in its own. The platform page prints each
domain's Arabic name under its English one. A Hijri date is Arabic in either
session (MASTER §9). Such text declares itself with `lang` on the element that
carries it: `lang="ar"` for a fixed string, `lang={rtl ? 'en' : 'ar'}` where the
label follows the session. That is both what the audit exempts and what a screen
reader needs in order to pronounce it. `dir` is not a declaration — it says
which way the text runs, not which language it is in, so `dir="rtl"` alone
leaves Arabic undeclared.

CI gates both directions, each at desktop and 390px, in `Route, behaviour and
brand checks`: the Arabic pass and the English pass are separate steps, so a
failure names which reader was left stranded.

Identifiers inside prose — a collection or endpoint named in a gap notice — go
through `EndpointRef`, which keeps the path Latin and `translate="no"` and
translates any explanation after it.

The registry reads this step from the workflow: every non-reference route is
`arabic: VERIFIED` while CI runs the audit, and the claim disappears if the
step is removed.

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
- **Dates and currency.** Formatted through `app/src/lib/format.ts`, never
  inline: `formatDate` / `formatTime` with the reader's language. Arabic is
  `ar-SA-u-ca-gregory-nu-latn` — spelled out, because bare `ar-SA` means
  Eastern digits and, in Chromium, the Hijri calendar.
- **Mixed-direction strings.** A VIN, plate, part code or invoice number
  embedded in Arabic prose needs isolation so it does not reorder.
- **Translated `aria-label`s.** An accessible name in English inside an Arabic
  UI is an accessibility defect, not a cosmetic one. `npm run lint:a11y`
  (`check-a11y-copy.mjs`) covers this.
- **A workshop "bay" is `مسار الخدمة` (service lane), not `خليج`.** The
  generated dictionary translated the automotive sense of "bay" (a service
  stall) with the same word as the Gulf/body-of-water sense — every "Bay 1",
  "Bay Schedule", "bay board" etc. read to an Arabic speaker as "Gulf 1",
  which is wrong, not just informal. Fixed via `ar-overrides.ts` (the
  generated `ar.ts` entries are overridden, not edited — see §2). The region
  sense (`Gulf Auto Services`, "the Gulf and the region") is untouched; only
  the workshop-stall sense changed.

---

## 6. Where this is checked in CI

```bash
cd app && npm run gates
```

runs `check-i18n`, `lint:css` and `lint:a11y` alongside the other static
gates. A UI change that lands without running `gates` locally will be caught
there — the gates ratchet and must never regress.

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
  [`enablement/glossary.md`](enablement/glossary.md), which are not
  reconciled with each other.
- Server-side messages (including every `error.message` in
  [Error Handling](ERROR_HANDLING.md)) are English-only. Arabic presentation of
  API errors is currently a client responsibility with no gate.
- The runtime audit sees what renders on first paint. Copy inside a dialog,
  menu or toast is covered only statically — by `check-i18n`'s literal-key and
  text-prop rules — not by a browser.
- Demo record data stays as the fixtures wrote it. The generated dictionary
  carries Arabic for some demo names and parts, so those read Arabic where they
  pass through `t()` and Latin where a screen renders them raw.
