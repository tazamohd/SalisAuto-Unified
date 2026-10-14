# Shared sample data — the single source of truth

Every generated file in this package reads from these files. Change a value here, run
`python3 scripts/build.py`, and every business card, document, sign, post and video picks it up.

| File | Holds | Used by |
|---|---|---|
| `company.sample.json` | Legal names (AR/EN), CR, VAT, address, phone, e-mail, website, bank, services, appointment sample, document numbering, warranty/loyalty/voucher sample terms, event sample | Everything |
| `staff.sample.csv` | Staff IDs, names and titles (AR/EN), e-mail, phones. Row 3 is a deliberately long name for overflow testing | Business cards, ID badges, signatures, letter signatory, event badge |
| `business-hours.sample.json` | Opening hours per day (AR/EN), closed label, prayer-time note | Door vinyl |
| `testimonials.sample.json` | **Fictional** quotes for layout testing | Testimonial posts, deck slide 11 |
| `results.sample.csv` | **Fictional** before/after figures | Results posts, deck slide 10 |
| `documents.sample.json` | Sample customer, vehicle, job lines, inspection items, damage marks, receipt items | Invoice, quotation, estimate, job card, inspection, handover, receipt |
| `printer-assumptions.json` | Assumed sizes, bleed, safe areas, hardware notes; what the printer must supply | All print masters, PRINTER_HANDOFF.md |

## Rules for real values

- **Identifiers stay text.** CR, VAT, IBAN, national address and staff IDs are JSON strings or CSV
  text, so leading zeros survive (`"0123456789"`, not `123456789`). In spreadsheet tools, import
  `staff.sample.csv` with every column set to *Text*.
- **Money is a string with two decimals** (`"385.50"`). The generators convert it to integer
  halalas; never use floats.
- **Testimonials:** set `consent_on_file` to `true` only when written consent exists, and remove
  the `FICTIONAL SAMPLE` label only when the quote is real.
- **Results:** replace with measured figures, and put the source and baseline in the `source` column.
- Keep Arabic in Arabic script. Plates, VINs and IDs stay Latin; the generators isolate them for
  correct bidi order.

## Placeholders used in the blank templates

Blank templates (`*_template.*`) do not read company values. They show descriptive fields such as
`[Registered legal name]`, `[CR number]`, `[الاسم الكامل]`, shaded light blue in Word.

## Testing the regeneration

    python3 scripts/build.py --data /tmp/test-data --out /tmp/test-out

This writes to a separate folder, so the delivered package is not overwritten. `qa/regen-test.md`
records the test run for this package.
