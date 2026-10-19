# Ledger immutability — open questions

Companion to `REGISTER.md` (OC-01). `server/drizzle/0103_ledger_immutability.sql` makes a *posted* journal entry and its lines append-only in PostgreSQL: UPDATE, DELETE and TRUNCATE on them are refused with SQLSTATE 42501, and the only correction is a new, reversing entry. A draft entry is unaffected.

Nothing here has been confirmed with an authority. No code calls one, and none should until these are answered.

## 1. Retention of the general ledger itself (ZATCA / tax audit — register row G-06)

Our invoices already carry ZATCA's clearance state and hash chain (`server/src/zatca/`). The ledger they post into has no stated retention rule here.

- For how long must a posted journal entry be retained and producible to a Saudi tax auditor, and in what form (the live table, a signed export, a PDF trial balance)?
- Is archiving a posted entry out of `journal_entries` after that period permitted, or must it stay queryable? This decides whether 0103's refusal needs a narrow, audited exception for an archival move, or whether "never" is correct as written.
- Does an auditor expect the entry's own tamper-evidence (a hash chain over entries, as the invoices have) rather than only a database that refuses to change them? 0103 gives refusal, not proof: a database superuser can still disable a trigger, and nothing in the table records that it was never changed.

## 2. PDPL erasure versus an immutable ledger (register row G-07, task OC-03)

A posted entry's `narration` and `ref` can name a customer's documents — `Credit note CN-2026-0007 against INV-2026-0142`. After 0103 nobody can edit or delete those rows.

- Does the statutory duty to keep accounting records override a data subject's PDPL erasure request for general-ledger rows? Counsel to confirm; the answer is the whole design of OC-03's sweep.
- If it does: must erasure redact the *referenced* documents (invoice, customer) and leave the ledger's own codes and amounts, and is a code that still points at an erased customer acceptable?
- If it does not: an exception has to exist, and it has to be narrower than "allow UPDATE" — for example a column-scoped redaction applied by a function that logs what it redacted. Not built, deliberately: building it before the legal answer would be guessing at the shape of the exception.

OC-03 should read this file first. As things stand, an erasure sweep that touches `journal_entries` or `journal_lines` fails with 42501.

## 3. What "posted" means, if an authority ever defines it

0103 keys on the exact string `journal_entries.status = 'posted'`. `'draft'` (the column default) and `'unposted'` (what the seed fixtures carry) stay editable. If a regulator defines the point past which an entry is final differently — on period close rather than on posting — the predicate is the one line to change, and a period-close rule would sit beside it rather than replace it.
