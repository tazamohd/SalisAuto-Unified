# Parts-shop launch kit

The retail parts shop next to the workshop platform: a storefront on Salla, a hand-built catalogue
for BMW and Toyota, delivery inside Riyadh, and terms a customer can read before ordering.

Owner decision, 2026-10-21. Everything in this folder follows it, and nothing here goes further
than it: two brands, one city, no parts database, and an invoice route that stays behind a gate
until the gate opens.

## What is here

| File | What it is | Rebuild |
|---|---|---|
| `CATALOGUE.md` | the 28 launch parts, Arabic first, English beside it, with the fitment for each | `python3 marketing/store/build_catalogue.py` |
| `catalogue.csv` | the listing sheet for the storefront — every column, prices and stock empty on purpose | same |
| `catalogue.json` | the same rows for the site page, so the site never carries a copy of the catalogue | same |
| `POLICIES.md` | the terms: delivery, price and VAT, payment, returns, warranty, batteries, invoices, contact — and the open inputs | — |
| `TAX_INVOICES.md` | the invoice gate: what has to be true, where our code stops, what may be said until then, and the questions only a human can answer | — |
| `ANNOUNCEMENTS.md` | the launch week: what posts, when, in which voice, and the WhatsApp catalogue card and quick replies | — |
| `launch-posts.json` | the posts themselves, in the social plan's shape (`days[]` → `morning` / `night` / `status` / `reel`) | — |
| `designs/` | the card designs — square and story, Arabic and English, already rendered | see below |
| `build_catalogue.py` | the catalogue source of truth, and the script that writes the three files above | — |

The site page lives with the site: `sites/salisauto/page-store.mjs`, generated into
`sites/salisauto/store.html` by `node build.mjs` in `sites/salisauto`.

## The scope at launch

| | |
|---|---|
| Public from the start | yes — the shop opens to the public, not to a pilot list |
| Brands | BMW and Toyota, and nothing else |
| City | Riyadh, delivery included |
| Storefront | Salla, with Salla Pay; Moyasar for a workshop ordering directly |
| Cash on delivery | up to SAR 1,000 |
| Catalogue | built by hand — no parts database behind it |
| Batteries | Riyadh only at launch |
| Returns | 7 days from delivery |
| Price | includes VAT, and is the final price |
| Tax invoice | issued by SALIS AUTO, behind the gate in `TAX_INVOICES.md`; Salla's own ZATCA app until then |

## Before the storefront opens

The owner inputs are listed in full in `POLICIES.md` §10 — the storefront URL, the prices, the stock
counts, the manufacturer part numbers, the delivery slots, the warranty period, the WhatsApp number
and the tax-adviser sign-off. None of them is published, and no caption mentions any of them, until
it has a value.

Two of them are gates on the announcements rather than on the store: the storefront has to be live
and the link published before the first post goes out, and the tax-adviser sign-off has to be in
place before the store page carries the VAT and invoice wording.

## The rules this kit follows

- **Arabic first**, Saudi dialect on the social platforms and professional Gulf Arabic on LinkedIn.
  Every Arabic line is read aloud by a native Saudi speaker before it is posted.
- **The brand palette only** — navy, blue, bright blue, orange, white and neutrals. No green, no
  red, no yellow. The warning-light icons are navy and the colour is a written label.
- **No manufacturer logo.** BMW and Toyota appear as words, to say which vehicles a part fits. A
  brand name is identification, never a partnership.
- **No claim the evidence does not carry** — no price, no delivery time, no order count, no ZATCA
  compliance, no discount without approved terms.

## What this kit does not do

- It does not call Salla. There is no Salla adapter in this repository and this work adds none; the
  order link that would issue the invoice from SALIS AUTO is a server task of its own, described in
  `TAX_INVOICES.md`.
- It does not issue a tax invoice. The e-invoice service in `server/src/zatca/` is unchanged and
  still waits for Fatoora onboarding.
- It does not set a price. No price has been agreed with a supplier, so no price is written down.
- It does not decide the warranty period, the delivery slots or the return shipping rule. Those are
  the owner's, and they are marked as open inputs until they are given.

## Re-rendering the designs

The renderer (`render_store_cards.py`) depends on the social plan's card layout and the brand
pipeline (`marketing/social-plan/`, `brand-completion/`), which left this repository with the
other design sources. All three are kept at the `pre-restructure` tag; re-render from there,
or from the design-assets repository once it exists, and commit the new PNGs into `designs/`.
