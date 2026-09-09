# Accessibility, RTL and Localization

| | |
|---|---|
| **Audience** | Designers, frontend engineers, QA, translators |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_design_system_and_tokens.md](01_design_system_and_tokens.md) · [03_component_patterns_and_states.md](03_component_patterns_and_states.md) · `../02_Requirements/03_non_functional_requirements.md` |

## Summary

This document sets the mandatory rules for building SALIS AUTO screens that work for every user: WCAG 2.1 AA accessibility, Arabic-first right-to-left layout, seven UI languages with bilingual data, and the Saudi-specific rendering patterns for money, dates, phone numbers, tax identifiers and labour-law forms. Skipping these produces screens that fail review or regulatory submission.

## Accessibility baseline (WCAG 2.1 AA)

| Requirement | Rule |
|---|---|
| Conformance | AA on all screens; AAA stretch for check-in through delivery |
| Keyboard | Every interactive element focusable; focus order follows visual order in LTR and RTL; focus trapped in dialogs and drawers; skip links past navigation |
| Focus | Visible focus ring at 3:1 contrast; never removed with outline none |
| Screen readers | Semantic heading hierarchy; landmarks (main, nav, aside); labels bound with `htmlFor`; `aria-sort` on sortable tables; `aria-invalid` on errors; `aria-label` on icon-only buttons; `lang` attribute on mixed-language content |
| ARIA patterns | tablist / tab / tabpanel, `aria-current="step"` on steppers, radiogroup, table roles, dialog, alert, status, searchbox, pagination |
| Contrast | 4.5:1 normal text, 3:1 large text, UI components and focus indicators; verified against deep navy |
| Colour | Status is never colour alone: icon plus text plus colour |
| Touch | Minimum 44 by 44 CSS px; pinch-to-zoom never disabled; content reflows at 320 px |
| Motion | Respect `prefers-reduced-motion`; no essential information conveyed by animation only |

Automated checks run in CI; keyboard and screen-reader passes are part of the visual regression checklist for both themes.

## Right-to-left layout

Saudi Arabia is the first market, so every screen is designed bilingually from the start.

1. When the language is Arabic the document gets `dir="rtl"`, `text-align: right` and the Arabic font stack (IBM Plex Arabic, Noto Sans Arabic).
2. The sidebar moves to the right; drawers open from the left; main content reads right to left.
3. Layouts use CSS logical properties (`margin-inline-start`, `padding-inline-end`, `text-align: start`) and Tailwind's RTL variants; never hard-code left or right.
4. Directional icons (chevrons, arrows, back and forward, undo and redo) flip with `rtl:rotate-180` or `rtl:-scale-x-100`; non-directional icons do not.
5. Charts and number axes keep LTR orientation; only the chrome around them mirrors.
6. Form labels are right-aligned in RTL; numeric inputs keep LTR digit entry.
7. Mixed-script content (model names, plates, VINs, emails) is wrapped in `<span dir="ltr">`.
8. Bidi correctness is verified in tests for every screen that mixes scripts.

## Languages and translation

| Item | Rule |
|---|---|
| Languages | English, Arabic (primary), French, Spanish, German, Chinese, Hindi; locale files under `client/src/i18n/locales/` |
| Keys | 2,000+ keys; every visible string goes through `t()`; no hard-coded copy |
| Fallback | Arabic overrides, then Arabic, then the English key, so a label never renders empty |
| Loading | Arabic bundle lazy-loaded and cached; load target under 200 ms |
| Data | Database labels shown in the UI (chart of accounts, leave types, document types, statuses) ship with `en` and `ar` values in `_ar` columns; the API returns both |
| Register | Arabic copy uses the trade register (job card, bay, technician), Modern Standard Arabic for documents, with common Saudi spellings normalised |
| Translation operations | Glossary-first; translators receive screenshots and context; QA reviews in-context before release |

Example bilingual labels from the chart of accounts: Assets / الأصول, Liabilities / الخصوم, Equity / حقوق الملكية, Revenue / الإيرادات, Expenses / المصروفات.

## Saudi rendering patterns

### Money and tax

| Element | Rule |
|---|---|
| Currency | English `SAR 1,234.56`; Arabic customer surfaces `١٬٢٣٤٫٥٦ ر.س` with Eastern Arabic digits; admin tables may keep Western digits for audit clarity |
| Precision | Stored in halalas; displayed to two decimals; VAT computed on halalas |
| VAT line | Always labelled "VAT (15%)", never a generic "Tax" |
| Zakat | 2.5% shown on Zakat calculation screens only |
| TRN | 15 digits displayed as `310 122 393 500 003` (3-3-3-3-3) |

### ZATCA invoice surface

Every invoice view and PDF shows: seller name in Arabic then English; seller TRN; invoice date in dual calendar (Gregorian and Hijri); sequential invoice number; totals and VAT in SAR; the ZATCA QR code at 96 by 96 px on PDF and 64 by 64 px on screen, placed top-right (top-left in RTL); the Phase 2 cryptographic stamp UUID below the QR; buyer TRN for B2B.

### Dates and calendar

`gregorianToHijri()` and `formatDualDate()` in the shared Hijri utilities render both calendars. Pickers show Gregorian as primary with Hijri as caption; Ramadan and Hajj months are subtly highlighted. Weekend is Friday and Saturday.

### Phone and identity

Phone fields render a fixed `+966` prefix block (at the end in RTL) and enforce E.164. National ID or Iqama fields are shown only where consented and required, and are redacted for roles without permission.

### HR forms

Reflect Saudi labour law: 48-hour standard week, 36-hour Ramadan week, Friday rest, seven leave types (annual, sick, Hajj, maternity, paternity, bereavement, marriage). The Iqama-expiry banner is red within 60 days and orange within 90 days.

## Review checklist

- [ ] Screen passes keyboard-only navigation and a screen-reader pass in both languages.
- [ ] No hard-coded strings; keys exist in `en` and `ar`.
- [ ] Layout mirrors correctly; directional icons flip; numbers stay LTR.
- [ ] Money, dates, phones and TRN use the shared formatters.
- [ ] Contrast verified on dark and light themes.
- [ ] Touch targets at least 44 px; no horizontal scroll at 320 px.
- [ ] `data-testid` hooks present for automation.

## Open items

- Confirm which of the five non-Arabic secondary languages have complete rather than partial key coverage `[to confirm]`.
- Confirm the accessibility audit tool and pass threshold used in CI `[to confirm]`.
