# Ledger immutability — open questions

Companion to `REGISTER.md` (OC-01). `server/drizzle/0106_ledger_immutability.sql` makes a *posted* journal entry and its lines append-only in PostgreSQL: UPDATE, DELETE and TRUNCATE on them are refused with SQLSTATE 42501, and the only correction is a new, reversing entry. A draft entry is unaffected.

Nothing here has been confirmed with an authority. No code calls one, and none should until these are answered.

## 1. Retention of the general ledger itself (ZATCA / tax audit — register row G-06)

Our invoices already carry ZATCA's clearance state and hash chain (`server/src/zatca/`). The ledger they post into has no stated retention rule here.

- For how long must a posted journal entry be retained and producible to a Saudi tax auditor, and in what form (the live table, a signed export, a PDF trial balance)?
- Is archiving a posted entry out of `journal_entries` after that period permitted, or must it stay queryable? This decides whether 0106's refusal needs a narrow, audited exception for an archival move, or whether "never" is correct as written.
- Does an auditor expect the entry's own tamper-evidence (a hash chain over entries, as the invoices have) rather than only a database that refuses to change them? 0106 gives refusal, not proof: a database superuser can still disable a trigger, and nothing in the table records that it was never changed.

## 2. PDPL erasure versus an immutable ledger — ANSWERED by OC-03 (register row G-07)

This was the open question when 0106 was written: a posted entry's `narration` and `ref` can name a customer's documents — `Credit note CN-2026-0007 against INV-2026-0142` — and nobody can edit or delete those rows. Did the statutory duty to keep accounting records override a PDPL erasure request for general-ledger rows?

**OC-03 / V5-04 (`e788a7c5`) answered it in code, and the answer is the ledger is exempt.** `packages/contract/src/entities/retention.ts` gives the `accounting_ledger` data class `exempt: true`, with the obligation stated rather than a legal opinion:

> The books are a statutory record, and an entry cannot be altered without unbalancing the ledger the database enforces. The retention period for accounting records is a legal question — see `docs/gov-access/pdpl-retention.md`.

That is the second of the three options this file originally listed: erasure redacts the *referenced* documents and leaves the ledger's codes and amounts. The shipped erasers in `server/src/retention/erasers/index.ts` target `customers`, `vehicles`, `leads` and `call_logs` only, and the run engine skips exempt classes, so **an erasure run never reaches `journal_entries` or `journal_lines`** and the 42501 collision this file used to predict cannot happen. Nothing in 0106 needs an exception, and none was built.

Two things still open, and one worth a second look:

- The retention *period* for accounting records is still a legal question, and OC-03 routes it to `docs/gov-access/pdpl-retention.md` rather than answering it. It is the same question as section 1 below; whichever file a human answers it in, the other should point there.
- Worth a second look: the `accounting_ledger` class lists `tables: ['journal_entries']`, while its own description is "Journal entries and the lines that balance them." `journal_lines` is where the narration actually sits, and it is equally statutory. Nothing today iterates that list to decide what is protected — the exemption works because the class is exempt, not because of the table list — so this is a documentation-accuracy point rather than a hole. Flagged by OC-01 because the lines are its subject; it is OC-03's file to change.

## 3. What "posted" means, if an authority ever defines it

0106 keys on the exact string `journal_entries.status = 'posted'`. `'draft'` (the column default) and `'unposted'` (what the seed fixtures carry) stay editable. If a regulator defines the point past which an entry is final differently — on period close rather than on posting — the predicate is the one line to change, and a period-close rule would sit beside it rather than replace it.
