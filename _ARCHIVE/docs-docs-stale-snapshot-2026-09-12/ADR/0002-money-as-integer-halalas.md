# ADR-0002: Money is an integer count of halalas

- **Status:** Accepted
- **Date:** 2026-09-06 (recorded retrospectively)
- **Owner:** 12 Accounting & Finance
- **Source:** `packages/contract/src/primitives.ts`, `packages/contract/src/rules/money.ts`, `server/drizzle/0013_money_and_quantity_invariants.sql`

## Context

A workshop invoice is a sum of many lines, taxed, discounted and rounded. A
binary floating-point representation cannot hold 0.1 exactly, so a long invoice
accumulates error, and two systems that round at different moments disagree
about the total. In an accounting system that disagreement is not a rounding
artifact; it is a reconciliation failure.

## Decision

Money is an **integer count of halalas** everywhere it crosses a boundary and
everywhere it rests in a column. SAR 1,840 is 184000. Columns are named
`*_halalas` so the unit is visible at the point of use.

The browser never computes a financial value the server then trusts. It may
*format* one for display — that is what `formatSar` is for.

Rounding is half-up at the last halala and is applied **once**: at the subtotal
and at the tax, never per line. A 500-line invoice therefore does not drift by
500 halalas.

Total = subtotal + tax − discount, with tax computed on the discounted net.

The VAT rate is stored in **basis points** (`VAT_RATE_BPS`, 1500 = 15%) so the
rate itself is exact, and it is a deployment setting rather than a literal in a
handler — a Saudi rate change is a configuration change, and the tax-return
endpoint always names the rate it computed under.

## Alternatives considered

- **`numeric`/`decimal` in the database with a decimal library in the app.**
  Correct, but every boundary crossing becomes a string parse, and one
  forgotten parse reintroduces a float silently.
- **Floats with rounding at the edges.** The failure is invisible until
  reconciliation, which is the worst possible time to discover it.
- **Storing the VAT rate as a decimal fraction.** 0.15 is representable; a
  future 0.155 is not exactly. Basis points avoid the question.

## Consequences

- No monetary value in the schema is a float, and CHECK constraints backstop
  the sign — `amount_halalas > 0` on payments, `>= 0` elsewhere.
- Any export path that passes money through a float-defaulting parser — a
  spreadsheet, a CSV round trip — corrupts it. Called out in
  [Backup and Restore](../BACKUP_RESTORE.md).
- The system is single-currency by construction. There is no currency column,
  and adding one is a schema-wide change, not a field addition.
- `Number.MAX_SAFE_INTEGER` is the practical ceiling, which no one will meet.

## Related

[ADR-0001](0001-shared-contract-package.md) · [Data Model](../DATA_MODEL.md) · [Database](../DATABASE.md)
