# SALIS decisions

Product and architecture decisions that more than one task has to respect. Each
has an id, a date, what was decided and why, and what it rules out.

## S-001 — Tenant brand colours apply to documents only, never to the app UI

**Decided 2026-10-19 (V5-02 · P0-11, P0-12).**

An organization can set a primary, accent and text colour for its printed
documents (`brand_profiles`, `packages/contract/src/entities/brand-profile.ts`).
Those colours are written into **the document HTML the server returns** and
nowhere else.

The app's own interface stays on the SALIS blue and orange tokens
(`app/src/styles/tokens/*.css`). CI enforces that — `check-tokens` allows no
other hue and no hex literal in `app/src` — and ADR 0021 records why: the
product reads as one system, and success/warning are told apart by icon and
text on top of blue and orange. A tenant who picks red as a brand colour does
not get a red button.

How the two are kept apart:

- The editor (`BrandIdentity.tsx`) holds a colour only as a string in component
  state, shown through the browser's own `<input type="color">`. No brand colour
  is ever turned into a class, a style attribute or a CSS variable of the app.
- The preview, print, download, archive and e-mail all use the **server's
  finished HTML**. The app shows it in an `<iframe sandbox>` with no script
  permission (`srcDoc`), so the document's stylesheet cannot reach the app's, and
  the app's cannot reach the document's.
- The renderer validates every colour against `#RRGGBB` before it reaches the
  stylesheet and falls back to the default if it does not match; the database
  carries the same CHECK.
- The app holds no colour literal for this feature. The contrast hint uses
  `contrastOnWhite` from the contract, so there is no `#FFFFFF` in `app/src`.

Rules out: theming the app per tenant; showing a tenant colour in a badge, chart
or button; adding a brand colour to `tokens/*.css`.

## S-002 — The legal blocks of a document are not the brand's to move

**Decided 2026-10-19 (V5-02 · P0-12).**

A tax document has a fixed core: the document's title, the seller's registered
identity, the number, the issue date and time, the buyer, the lines, the totals
with VAT, and — for an invoice — the ZATCA QR payload. `LOCKED_BLOCKS` in the
contract names them per kind. They are emitted by `renderBrandedDocument` in
that order, from the record, with fixed bilingual labels and fixed colours.

A brand profile, a layout or a template has **no field that names a locked
block**: the schemas are `.strict()`, a layout can place only the seven optional
blocks, a `layouts` key outside the three printable kinds is refused (also by a
CHECK on the column), and `resolveLayout` drops anything else before rendering.
Template wording is escaped text placed in the optional `body` block.

Consequences worth knowing:

- The seller block prints the **organization's registered names and VAT number**
  (on an issued invoice, the VAT number frozen on the invoice at issue), not the
  brand's trade name. The brand name is the header's.
- Locked text never prints below 9 pt, whatever body size the brand sets.
- The QR payload is printed exactly as stored on the invoice; the engine never
  recomputes it, so it cannot change the hash chain, the XML or the QR
  (`docs/gov-access/REGISTER.md` G-06).
- A draft invoice is drawn with a "Draft — not a tax invoice" notice and no QR,
  and is not archived.

`server/tests/branded-document-locked.test.ts` pins this: the locked sections are
byte-identical across brands, layouts, fonts, paper sizes and hostile template
text.

## S-003 — The archive holds the finished HTML, append-only

**Decided 2026-10-19 (V5-02 · P0-12).**

`branded_documents` stores the document as it was drawn (images inlined as
`data:` URIs), its SHA-256 and the brand version used. The database refuses
UPDATE, DELETE and TRUNCATE. Replacing a logo later does not change an archived
copy.

The format is self-contained HTML, not PDF: the repository carries no PDF
library and this task may not add a dependency. The same limitation is why the
QR is printed as its payload text rather than a scannable image — see
`docs/gov-access/branded-documents.md` for the open questions that follow.
