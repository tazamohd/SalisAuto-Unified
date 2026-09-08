# Arabic-First and RTL Standards

| | |
|---|---|
| **Audience** | Product designers, frontend engineers, content writers, QA, localization reviewers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_localization_framework.md](01_localization_framework.md), [../05_Product_Architecture_and_Design](../05_Product_Architecture_and_Design), [../09_Security_Compliance_and_Governance](../09_Security_Compliance_and_Governance) |

## Summary

These are the binding standards for how SALIS AUTO renders Arabic and right-to-left layouts, formats Saudi numbers, dates, currency, and calendars, and writes Arabic copy in the Saudi business register. They apply to every surface, from the dark-first Design System v14.0.0 components to ZATCA invoice PDFs and WhatsApp templates.

## Layout and direction

| Rule | Implementation |
|---|---|
| RTL is canonical | When language is Arabic, `<html dir="rtl">` is set globally; components are built RTL-first and LTR is derived |
| Mirroring | Flex and grid layouts mirror; Tailwind `rtl:` variants handle direction-specific spacing |
| Icons | Directional icons (chevrons, arrows, undo/redo, list bullets) flip; non-directional icons (search, settings) do not |
| Text alignment | Defaults to `start`, never hard-coded `left` |
| Tables | Numeric columns aligned start-numeric; header order mirrors with the layout |
| Modals and drawers | Slide from the inline-start edge |
| Charts | Axis labels and legends respect direction; numbers stay Western Arabic digits |

Known gap: while a language is still rolling out, untranslated fragments stay in English inside a mirrored layout. The FAQ tells users this is expected; releases should not ship new screens in that state.

## Typography

| Element | Arabic | English |
|---|---|---|
| Body | IBM Plex Sans Arabic or Noto Sans Arabic (fallback stack `'IBM Plex Arabic', 'Noto Sans Arabic', sans-serif`) | Paired sans with matching x-height |
| Headings | Tighter Arabic display face for hero text | Same family weight as body |
| Minimum size | Tested at 200% zoom and on small Android displays | Same |
| Line height | Slightly larger than Latin to accommodate diacritics | Standard |

Brand and product names render legibly in both scripts; logos are bilingual lockups.

## Numbers, currency, dates

| Item | Standard |
|---|---|
| Digits | Arabic-Hindi numerals accepted as input; stored and displayed as Western Arabic (0 to 9) |
| Decimal separator | "." in both locales for clarity |
| Currency | `SAR 1,200.00` in English; `ر.س. 1,200.00` in Arabic; two decimals always |
| Date, Arabic locale | `dd/MM/yyyy` with weekday name |
| Date, English locale | `yyyy-MM-dd` |
| Calendar | Gregorian primary; Hijri shown alongside on customer-facing surfaces via the shared Hijri utilities, with Ramadan and Hajj month detection |
| Weekend | Friday and Saturday |
| Working hours | Tenant-configurable; default Sunday to Thursday 09:00 to 18:00; Ramadan template 36 hours per week |
| Phone | E.164 with `+966` default; mask supports other GCC codes |
| Address | Saudi national addressing with free-form fallback |
| Plates | Parsed in Arabic and Latin registers |
| TRN | 15 digits, displayed `310 122 393 500 003` |

## Mixed-script content

VINs, plate numbers, prices, error codes, and Latin abbreviations inside Arabic paragraphs must render with correct bidi handling. Wrap isolated Latin runs with the appropriate isolation so punctuation does not jump. Required test cases in every RTL regression pass:

1. A 17-character VIN inside an Arabic sentence.
2. A plate number with both Arabic letters and digits.
3. A price with currency code before and after the number.
4. A ZATCA error code in an Arabic toast message.
5. An email address in an Arabic form-validation message.

## Register and voice

- Saudi business register: formal enough for a tax invoice, natural enough for a WhatsApp reminder. Not Modern Standard Arabic alone, not dialect alone.
- Second person, respectful, direct. Avoid over-formal honorifics in UI; keep them for letters.
- Plurals follow the six Arabic plural categories; every count string has all forms.
- Glossary terms are mandatory: بطاقة عمل (job card), فاتورة ضريبية (tax invoice), فاتورة ضريبية مبسطة (simplified tax invoice), عرض سعر (quote), قطعة غيار (spare part), الفني (technician), مستشار الخدمة (service advisor), المطابقة (reconciliation).

## ZATCA and compliance copy

- Invoice headings, footers, and required disclosures appear in Arabic per the ZATCA specification; bilingual templates are Arabic primary, English secondary.
- The QR code is labelled in Arabic. The TLV QR carries seller name, 15-digit VAT number, ISO 8601 timestamp, total with VAT, and VAT amount, Base64-encoded.
- Seller name appears in Arabic and English; invoice date in Gregorian and Hijri.
- Archival format retains both languages for the five-year in-product archive and ten-year cold archive.

## Notifications

| Channel | Standard |
|---|---|
| SMS | Arabic template first; under 160 characters in Arabic where possible; personalization tokens validated in both scripts; `+966` enforced |
| WhatsApp Business | Primary KSA channel; templates authored bilingually and submitted per Meta category (Utility, Marketing, Authentication) |
| Email | Arabic-first RTL layout; footer and unsubscribe in both scripts |
| Push and in-app | Arabic-first; plural forms complete |

## Accessibility in RTL

- WCAG 2.1 AA applies equally in both directions.
- Screen-reader language attributes switch with the UI language; mixed-script runs carry `lang` hints.
- Focus order follows visual order after mirroring.
- Contrast ratios re-verified for Arabic type at small sizes.

## RTL QA checklist

- [ ] `dir="rtl"` set and layout mirrored on every route
- [ ] Directional icons flipped; non-directional icons untouched
- [ ] No hard-coded left/right paddings or margins
- [ ] Five mixed-script test cases pass
- [ ] Dates show Hijri alongside on customer-facing screens
- [ ] Currency and TRN formatting correct
- [ ] Plurals complete for all count strings
- [ ] Invoice PDF renders Arabic headings, QR label, and dual dates
- [ ] Keyboard focus order correct after mirroring

## Open items

- Confirm the Arabic display face for headings `[to confirm]`.
- Decide whether the "٫" decimal separator is ever offered as a tenant preference.
- Track the untranslated-fragment gap per release and set a zero-tolerance date.
