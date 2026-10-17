# SALIS AUTO content bank

Undated, ready-to-post material. Nothing here is scheduled or published: pick an item when you need it.
All copy follows `brand-completion/handoff/CLAIMS_EVIDENCE.md` (pre-launch wording, no measured results,
no prices, messaging and payments described as planned). The full inventory, with the sign-off list,
is in [`copy/INDEX.md`](copy/INDEX.md).

| What | Copy | Ready files |
|---|---|---|
| 24 workshop tips, AR + EN | `copy/tips.json` (with captions and hashtags) | `designs/tips/<id>/`: square 1080×1080 and story 1080×1920 PNG, layered SVG |
| 4 carousels × 8 pages, AR + EN | `copy/carousels.json` | `designs/carousels/<id>/<lang>/`: PNG pages + `carousel.pdf` for LinkedIn |
| 6 SEO articles, AR + EN | `copy/articles/*.md` (front-matter: title, description, slug) | paste into the site or blog |
| 5 persona one-pagers | `copy/one-pagers.json` | `designs/one-pagers/`: A4 vector PDF (live text) + PNG preview |
| Shorts batch 3 (ids 11–18) | `copy/shorts-batch3.json` | `brand-completion/exports/video/shorts/` (not committed; rebuild below) |

## Hold before posting
- `carousel-02-zatca`, `carousel-05-faq` (slide 5), `preparing-for-e-invoicing`, the accountant one-pager:
  tax-adviser sign-off on the e-invoicing wording.
- Arabic: read aloud once by a native Saudi speaker.

## Rebuild
```
python3 marketing/content-bank/render_bank.py            # tips, carousels, one-pagers
```
Review sheets: `designs/contact-sheet_*.jpg`.
