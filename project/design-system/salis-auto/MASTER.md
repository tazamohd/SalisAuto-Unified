# SALIS AUTO — UI Design Master (Direction A)

سلس أوتو · Source of truth for every SALIS AUTO screen. Approved 24 Oct 2026.

- **Brand system:** the SALIS AUTO Design System artifact (tokens, logo rules). This file decides how those tokens are used in product screens; if the two disagree, the design system wins on colour/type values and this file wins on layout and behaviour.
- **Reference screens:** the "SALIS AUTO — Workshop Flow" design canvas (light + dark, desktop, mobile, tablet, states board).
- **Direction:** A · *Operations desk* — Swiss-minimal, data-dense, navy sidebar. Directions B (bento), C (workshop-floor kanban) and D (night ops) were explored and not adopted; C's tablet ideas live on in the tablet rules below.
- **Page overrides:** add `pages/<screen>.md` beside this file only when a screen must break a rule here; the override wins for that screen only.

---

## 1. Principles

1. **Arabic first.** Every screen is `dir="rtl"`; Arabic is the primary label, English sits under or after it in `muted`.
2. **Operational voice.** Name the action and the role: «إرسال لفحص الجودة · Send to QC». No marketing tone inside the product.
3. **One primary action per screen**, always orange, always top-of-page or in the bottom action bar.
4. **The job card is the spine.** Every workshop screen shows the job ID, plate and vehicle, and the 6-stage stepper.
5. **Blue and orange only.** Green, purple and red are not part of the brand — for status, charts, errors or AI.

## 2. Colour tokens

| Token | Light | Dark | Use |
|---|---|---|---|
| surface (page) | `#F3F6FA` | `#08121F` | Page background |
| surface-raised | `#FFFFFF` | `#0F1C2E` | Cards, tables, inputs, header bar |
| ink | `#16202E` | `#E6EDF6` | Body text |
| muted | `#5B6878` | `#97A6B8` | English sub-labels, captions, placeholders |
| line | `#DCE3EC` | `#22344B` | Borders, dividers |
| chip | `#E8EEF6` | `#172A42` | Neutral chips, idle tracks, table header (dark) |
| blue-tint | `#E3EEFD` | `#0E2D57` | In-progress chips, auto-filled fields, AI suggestions |
| blue-ink | `#0A4FB8` | `#8CC2FF` | Text on blue-tint |
| orange-tint | `#FFF0E4` | `#3A1F0B` | Attention chips and cards |
| orange-ink | `#A84A0C` | `#FFB27A` | Text on orange-tint; warnings and errors |
| tint borders | `#C4D9F8` / `#F7C9A4` | `#1C4A85` / `#6B3A14` | Border on blue-tint / orange-tint cards |
| row hover | `#F8FAFD` | `#13243A` | Table row hover |
| navy | `#0B1F3B` | `#0B1F3B` | Sidebar, mobile app bar, headings (light only) |
| blue | `#0A5ED7` | `#0A5ED7` | Selection, done steps, solid "finished" chips, links (light) |
| link (dark) | — | `#8CC2FF` | Links and text-blue in dark (`#0A5ED7` fails on dark) |
| blue-bright | `#0BB3FF` | `#0BB3FF` | "AUTO" in wordmark, focus ring on navy/dark, accents on navy |
| orange | `#F97316` | `#F97316` | Primary action fill, current step, attention bars |
| on-orange | `#1E0D00` | `#1E0D00` | Text/icons on orange — never white |

**Status chips** (tell apart by lightness *and* text, never colour alone):

| Meaning | Fill / text |
|---|---|
| Neutral — checked in, not started, walk-in | chip / ink |
| In progress — in repair, QC, confirmed | blue-tint / blue-ink |
| Finished — ready, done, approved | blue / white |
| Attention — awaiting customer, awaiting parts, unconfirmed, late | orange-tint / orange-ink |

**Dark-theme conversions:** headings `navy → ink`; text-blue `#0A5ED7 → #8CC2FF`; selected navy pills become blue (navy vanishes on dark); destructive fills use orange + on-orange. Navy sidebar and app bars stay navy.

## 3. Typography

| Role | Family | Size / line | Weight |
|---|---|---|---|
| Page title | Montserrat → Noto Sans Arabic | 34 / 40 (mobile 24 / 32) | 700 |
| Section title | Montserrat → Noto Sans Arabic | 20 / 28 (mobile 16) | 700 |
| Body | Inter → Noto Sans Arabic | 15 / 24 | 400 |
| Label / table text | Inter → Noto Sans Arabic | 14 / 20 | 600 |
| Caption, English sub-label | Inter | 12 / 16 | 400 |
| IDs, VIN, plates, money, times | JetBrains Mono | 14 / 20 (KPIs 26–34) | 600 |

- Every Arabic heading carries its English as a smaller muted span: `بطاقات نشطة <span>· Active job cards</span>`.
- Mono values sit in `dir="ltr"` spans so digits and Latin plates don't reorder.
- Minimum text size 12px; never 11px for anything a user must read except tab-bar labels.

## 4. Layout

- **Desktop shell:** navy sidebar 264px (start side = right in RTL) + header bar (white/raised, 1px line bottom, 16px × 40px) + content `max-width: 1240px`, padding `32px 40px 48px`, section gap 24px.
- **Responsive:** shell is `flex-wrap`; sidebar `flex: 1 1 264px`, content `flex: 999 1 560px; min-width: 0`. Below ~830px the sidebar stacks; tables scroll inside an `overflow-x: auto` box; toolbars wrap.
- **Two-column screens:** main column `flex: 999 1 560px`, aside `flex: 1 1 320px`.
- **Cards:** raised surface, 1px line border, radius 12, padding 24 (dense lists 16–20). No shadows, no gradients.
- **Spacing scale:** 8 / 12 / 16 / 24 / 40. Grids use `repeat(N, minmax(0, 1fr))` with 12–16px gaps.

## 5. Components

- **Sidebar:** wordmark (SALIS white, AUTO blue-bright, «سلس أوتو» under), branch switcher, two groups (Operations · Business), items 48px tall with icon + Arabic + English; active = blue fill + `aria-current="page"`; open-count badge in orange. User card at the bottom. (Matches the lean ~27-link / 9-group sidebar decision; extend groups, don't add items.)
- **Buttons:** height 44 (desktop) / 52 (mobile bottom bar) / 64 (tablet); radius 8. Primary = orange + on-orange. Secondary = raised + line border + ink. Tertiary = text-only blue. Destructive = orange-ink fill + white (light) / orange + on-orange (dark), only inside a confirm dialog.
- **Stepper (6 stages):** الاستلام · الفحص · عرض السعر · الإصلاح · فحص الجودة · التسليم. Done = blue circle + check; current = orange circle + orange-ink label + `aria-current="step"`; future = chip circle + number. Each step links to its screen and announces "Step n of 6". Mobile uses a 6-segment bar under the app bar with "n of 6" in the title.
- **KPI tiles:** label (ar) + sub-label (en) + mono value + one context line. Attention KPIs use orange-tint. Targets use a bullet bar (fill + target marker + "84% of target" text).
- **Tables:** header row in surface/chip with Arabic label over English sub-label; rows 56–64px; row hover tint; job IDs are mono links; plates in a bordered mono "plate" tag; totals left-aligned (`text-align: left` in RTL). Sortable columns use buttons inside `<th aria-sort>`; bulk select = checkbox column + navy action bar.
- **AI suggestions:** blue-tint card, sparkle icon, the words «اقتراح فقط · Suggestion only», one action + Dismiss. Never a separate AI colour.
- **Inspection result control:** three buttons per item — OK (blue), Monitor (chip + strong border), Needs repair (orange) — each with icon + label/aria-label and `aria-pressed`/`role="radio"`.
- **Forms:** visible labels always; helper text under the field via `aria-describedby`; auto-filled fields in blue-tint; fields 44px (48 mobile).

## 6. States (every data screen ships all of them)

Loading skeleton (`aria-busy`, after ~300ms) · Empty (icon, one sentence, primary action) · Load error (`role="alert"`, reassurance, error ref, Retry) · Validation (error summary at top with links to fields + inline error under each field, orange-ink with icon; success confirmation in blue-ink) · Button states (default, hover, focus, loading with fixed width, disabled with a reason shown nearby) · Success toast (navy, Undo, 5s, pauses on hover/focus) · Offline banner (orange-tint; work continues locally and syncs) · Confirm dialog for irreversible actions. See the "Screen states" board.

## 7. Interaction & motion

- Focus: `:focus-visible` outline 3px `blue` with 2px offset on light surfaces; `blue-bright` on navy and dark.
- Hover: `brightness(.96)` light / `brightness(1.12)` dark on buttons and filled links; table row tint. Pressed: `brightness(.92)`.
- Transitions 200ms on colour/background/border only; nothing animates layout.
- `prefers-reduced-motion: reduce` turns off all transitions and skeleton pulse.

## 8. Accessibility

Contrast ≥ 4.5:1 for all text (use the ink tokens — never orange or blue-bright as text on white); touch targets ≥ 44px (52 mobile bars, 64 tablet); real `<button>`, `<a href>`, `<input>` + `<label>`; icon-only buttons have `aria-label`; decorative SVG `aria-hidden="true"`; status never by colour alone; chips stay one line (`white-space: nowrap`).

## 9. Arabic, RTL & data formatting

- Use logical properties only: `margin-inline-start`, `padding-inline-end`, `inset-inline-start`, `border-inline-end` (Tailwind `ms-/me-/ps-/pe-/start-/end-`). Never `left`/`right` in layout.
- Directional icons flip: "back" points right, "next" points left in RTL.
- **Dates:** show Hijri (Umm al-Qura) and Gregorian together — «السبت 13 جمادى الأولى 1448هـ · Sat 24 Oct 2026»; store Gregorian.
- **Money:** stored as integer halalas; displayed `1,546.75 SAR` in mono, VAT 15% always shown as its own line.
- **IDs:** `JC-YY-NNNNN` (job), `EST-YY-NNNNN` (estimate), `INV-YY-NNNNN` (invoice), mono, quotable over the phone.
- **Plates:** Latin plate in a bordered mono tag; phone numbers `+966 5X XXX XXXX` in mono `dir="ltr"`.

## 10. Mobile (390 × 844)

Navy app bar (back · title + "n of 6" · overflow) → 6-segment progress → scrolling content (16px gutters, 12px card gaps) → fixed bottom action bar (secondary icon button + one orange primary, 52px). List screens use a 4-item bottom tab bar (الرئيسية · البطاقات · استلام · المزيد). Filter chips scroll horizontally.

## 11. Tablet / workshop floor (1180 × 820)

For technicians at the vehicle: section list on the start side with "items left" badges, 64px controls with text labels (glove-friendly), photo button on every check item, autosave note, 64px bottom actions. Use for inspection, QC and check-in photo capture.

## 12. Implementation notes (React 18 · Vite · Tailwind)

- Map tokens to Tailwind theme colours (`surface`, `raised`, `ink`, `muted`, `line`, `chip`, `blueTint`, `blueInk`, `orangeTint`, `orangeInk`, `navy`, `brand`, `bright`, `cta`, `onCta`) and switch light/dark with the `dark:` variant or CSS variables on `[data-theme]`.
- Write complete class names (`bg-orangeTint text-orangeInk`), never `bg-${status}` — map status → class in an object.
- `focus-visible:ring-2` (or the outline above) on every control; never `outline-none` without a replacement.
- Wrap each screen section in an error boundary that renders the Load error state; surface async failures, never swallow them.
- Chips/badges: `whitespace-nowrap`; long names `truncate` with `min-w-0` on flex children.

## 13. Don'ts

Gradients · shadows · glassmorphism · green/purple/red · white text on orange · emoji as icons · placeholder-only labels · colour-only status · hiding the English sub-label · left/right CSS in layout · more than one orange button in view · fake status bars in mockups.

## 14. Pre-delivery checklist

- [ ] Arabic label + English sub-label on every heading, label and action
- [ ] Tokens only — no ad-hoc hex values; checked in light **and** dark
- [ ] One orange primary action; stepper present on workshop screens
- [ ] Loading, empty, error, validation and success states designed
- [ ] Focus visible everywhere; tab order follows RTL reading order
- [ ] Targets ≥ 44px (52 mobile bar, 64 tablet); no horizontal page scroll at 375px
- [ ] Dates dual-calendar; money/IDs/plates mono and `dir="ltr"`
- [ ] Reduced motion respected
