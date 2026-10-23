# Design System

| Field | Value |
|-------|-------|
| Document ID | SA-ENG-DS-001 |
| Type | Normative — entry point |
| Owner | 04 UI Foundation |
| Detail source of truth | [`components.md`](components.md), [`knowledge-base/reference/design-system.md`](knowledge-base/reference/design-system.md) |
| Enforcement source of truth | `app/scripts/check-tokens.mjs`, `app/scripts/check-logical-css.mjs`, `app/scripts/check-a11y-copy.mjs` |
| Generated | No |
| Last verified | 2026-09-06 against `7d83317a` |

> The required documentation set names one `docs/DESIGN_SYSTEM.md`. Two
> documents cover the inventory and the tokens. This page routes to them and
> states the rules that are actually enforced.

---

## 1. The two detail documents

| Document | Covers |
|----------|--------|
| [Component reference](components.md) | Foundations, UI primitives, shell components, shared dependencies |
| [Design system reference](knowledge-base/reference/design-system.md) | Colour palette, typography, spacing scale, radius, shadows, component inventory, icon system |

---

## 2. Colour is semantic, and a gate enforces it

Blue is success, active and in-progress. Orange is warning and the critical
call to action. Red, yellow, green, teal, purple and pink **must not appear**.

That assignment only survives if the conventional signal colours are absent —
one green success toast teaches the user that green means success, and every
blue success state afterwards reads as ambiguous.

`check-tokens` enforces this by **hue band**, not by an allowlist, so a shade
nobody thought to ban is still caught. Greys and near-blacks are exempt.

| Finding | Severity | Meaning |
|---------|----------|---------|
| `forbidden` | Highest | A colour in a banned hue band — a brand violation |
| `drift` | Middle | A hex literal not in the token set at all |
| `inline` | Lowest | A token's value hardcoded instead of referenced |

`inline` is harmless today and is exactly how a theme change starts missing
places later.

Full argument and the band table: [ADR-0021](ADR/0021-blue-and-orange-only-palette.md).

Consequence worth stating: data visualisation has two hue families plus
neutrals. Charts with many series distinguish them by lightness, texture or
labelling — not by adding a colour.

---

## 3. Direction is logical, never physical

Arabic renders RTL from the **same markup** as English, so a physical-direction
utility mirrors wrong rather than breaking loudly.

| Banned | Use instead |
|--------|-------------|
| `ml-*`, `mr-*` | `ms-*`, `me-*` |
| `pl-*`, `pr-*` | `ps-*`, `pe-*` |
| `text-left`, `text-right` | `text-start`, `text-end` |
| `border-l*`, `border-r*` | `border-s-*`, `border-e-*` |
| `rounded-tl/tr/bl/br` | `rounded-ss/se/es/ee` |
| `left-*`, `right-*` | `start-*`, `end-*` |

Physical utilities stay correct for things that genuinely do not mirror — an
icon that must always point the same way — and those need an explicit
justification at the call site.

`npm run lint:css` checks this. **It is not in `npm run gates`**, so it is
advisory today. See [ADR-0016](ADR/0016-arabic-from-the-same-markup.md).

---

## 4. Accessible names are translated

An English `aria-label` inside an Arabic UI is an accessibility defect, not a
cosmetic one. `npm run lint:a11y` covers this, and is likewise not in `gates`.

---

## 5. Shared primitives — do not duplicate

A domain must not create a second version of a shared primitive. Request a
change from the owner instead. The shared set includes: Modal, Form,
DetailPage, DataTable and MobileCard, CalendarView, KanbanView, ActivityFeed,
Comments, Attachments, AdvancedFilters, ImportCenter, ExportCenter,
MediaGallery, MapView, Charts, the universal loading, empty, error, retry and
permission states, and the application shells.

Two of these — Attachments and MediaGallery — have **no server-side storage
behind them**. See [Files and Storage](FILES_STORAGE.md).

---

## 6. Component checklist

- [ ] No forbidden hue; colours referenced as tokens, not hex literals
- [ ] Logical direction utilities only
- [ ] Accessible name present and translated
- [ ] Loading, empty, error and permission states handled — not just the happy path
- [ ] Works at 360 through 1536+ with no horizontal overflow
- [ ] Reads correctly in Arabic RTL
- [ ] Touch targets sized for a gloved hand in a workshop
- [ ] Reuses a shared primitive rather than duplicating one
- [ ] No placeholder or fake completion marker — `check-no-fake` ratchets on these

---

## 7. Known gaps

| Gap | Impact |
|-----|--------|
| Two of three design gates are advisory | `lint:css` and `lint:a11y` are outside `gates` |
| Semantic colour rationale unwritten | The gate enforces blue-and-orange; *why* blue means success is argued nowhere |
| No visual regression | Token or component changes are verified by eye |
| No documented dark mode position | Neither committed to nor ruled out |
| Attachments and MediaGallery have no backing store | The primitives imply a capability the server lacks |
| Brand guidelines document is absent | `brand-guidelines.md` was present earlier in the repository and is not in the tree at this commit |
