# Live bank feed — open questions

Written by **finance F2-10** (bank statement import and ranked reconciliation),
2026-11-14. Register row: **G-21**.

## Status: port built, no provider, no endpoint, nothing guessed

What exists: `server/src/gov/ports/bank-feed.ts` — our own interface
(`BankFeedProvider`), our own types (`BankFeedAccountRef`, `BankFeedWindow`,
`BankFeedLine`), and an explicit refusal. `bankFeedProvider()` raises
`GovAccessNotConfigured`, and `POST /bank-statements/sync`
(`server/src/routes/bank.ts`) turns that into a 503 carrying
`BANK_FEED_NOT_CONFIGURED_MESSAGE` in Arabic and English. There is **no**
adapter, no host name, no path, no field name, no authentication scheme and no
signing scheme anywhere in the tree for a bank. Nothing returns a statement
line, and nothing returns "no new lines" — which would itself be a claim about
what a bank reported.

What works instead, asking no third party anything: the accountant downloads
the statement their bank already exports and imports it as a CSV through
`POST /bank-statements/import`, in the published column set
(`BANK_STATEMENT_IMPORT_SPEC` in
`packages/contract/src/entities/bank-reconciliation.ts`). The screen offers that
column set as a downloadable template, so the file a user starts from is the
file the server accepts.

This is the same arrangement row **G-16** (online payment) has: a port, a
refusal, and a doc of questions, with no provider contracted.

## 1. Who would we even be integrating with — and may we?

1. **Is the counterparty the bank, or an aggregator?** SAMA's Open Banking
   framework contemplates licensed Account Information Service Providers. A
   direct per-bank integration and an AISP are different contracts, different
   onboarding and different data-sharing consents, and they are not
   interchangeable at the adapter level: one would be N adapters, the other
   one.
2. **Does reading a company's own account through a third party need a
   licence we do not hold?** This product would be reading the *tenant's* bank
   account, with the tenant's authority — but "with the tenant's authority"
   is a legal instrument, not a checkbox, and whether SALIS AUTO may hold it
   is not a question this repository can answer.
3. **Which banks do our tenants actually use?** Nobody has asked. A feed that
   covers one bank and silently covers none of the others is worse than no feed,
   because the reconciliation screen would then be half-automatic in a way the
   user cannot see.
4. **Is this per organization or per branch?** `bank_statements` carries
   `branch_id`, and a multi-branch garage may hold one account or several. The
   port takes an account reference, not an organization, precisely because this
   is unanswered.

## 2. What identifies an account — the one thing we have no column for

`BankFeedAccountRef` carries a free-text `label`, which is
`bank_statements.bank_account`: whatever the person typed on the statement they
imported. That is deliberately **not** an IBAN field.

1. **Would a provider key on an IBAN?** Almost certainly, and we have never
   asked a tenant for one. Adding an `iban` column now would be inventing the
   integration's shape before meeting it, and an IBAN is also a piece of
   personal/financial data with its own retention question (row **G-07**,
   `DATA_CLASSES` in `packages/contract/src/entities/retention.ts`).
2. **Does the free-text label have to be reconciled to a real account first?**
   Today two spellings of one account ("SNB Current 1000", "SNB current") are
   two accounts to the importer's duplicate check and one account to the
   person. Whether that matters depends on whether an account ever becomes a
   record of its own.
3. **Is the bank account the same thing as a chart-of-accounts account?** The
   seeded fixture chart carries one account of Odoo's `asset_cash` type (1000
   "Cash & Bank"), but a tenant's chart is its own: `ACCOUNT_ROLES` has three
   liquid roles (`cash`, `bank`, `madaClearing`) that
   `company_accounting_settings` points at whichever accounts that
   organization keeps. The journal-entry side of the match queue already reads
   the account *type* rather than any code (`server/src/routes/bank.ts`), so it
   does not care how many there are. Whether a
   `bank_statements.bank_account` **label** should point at one of those
   accounts is a real modelling question this task did not need to answer, and
   did not: a label is what a bank's own export carries, and an account id is
   not.
4. **Does a provider report the balance, and does that replace the opening
   balance a person typed?** (Asked 2026-12-17, with FI6.) An account is now a
   record of its own, by label: `bank_accounts` holds one opening balance per
   label, typed by the accountant from the bank's statement, and the summary's
   balance is that figure plus the lines dated on or after its as-of day. A
   feed that reported a balance per account would be the better source for
   that figure and the way to check the typed one against the bank. The port
   carries none — `BankFeedAccountRef` has a label and no balance — and adding
   a field now would be guessing a provider's shape. When a provider is
   chosen, decide whether its balance replaces the typed figure, corrects it,
   or only warns when the two disagree; and the comparison depends on question
   2, because the label is still free text.

## 3. Deduplication, which a feed changes

`BankFeedLine.providerReference` exists because a feed would plausibly carry a
stable per-line id, which is what an adapter *should* deduplicate on. The CSV
importer cannot: a bank statement in a spreadsheet carries no id we can rely
on, so it keys on the whole line (account, date, amount, direction, reference,
description) and refuses a repeat with its line number.

1. **Is a provider's line id stable across two reads of one window?** If it is
   not, deduplicating on it is worse than the field-by-field comparison.
2. **Does a provider ever revise a line?** A pending card authorisation that
   settles at a different amount is one row that changed, not two rows. The
   importer has no concept of that and the port makes no promise about it.
3. **What happens to a line already matched when the feed re-reports it
   changed?** `bank_statements` has three book-side references and
   `bank_statements_one_book_side_check`; nothing here un-matches a line,
   because nothing here can discover that it should.

## 4. What must not happen

- **No guessed endpoint, host, path, header or signing scheme.** Not in code,
  not in a comment, not in a test, not in `.env.example`. A plausible-looking
  URL in this repository would be read by the next agent as a fact.
- **No adapter that returns an empty list when it cannot reach a bank.** "The
  bank reported no movements" and "we could not ask" are different answers and
  only one of them is safe to put in front of an accountant. The port's two
  methods are documented to throw rather than return empty.
- **No `verified`, `cleared` or `reconciled` result from a provider.** A feed
  supplies the bank side of a reconciliation. The match is a person's decision,
  recorded by `POST /bank-statements/:id/match`, and it posts nothing to the
  general ledger (see the header of `server/src/routes/bank.ts`).
- **No auto-matching on a high score.** `scoreBankMatch` ranks; it never
  decides. A workshop that takes four identical payments on one Tuesday
  produces four candidates scoring 100 for one statement line.

## 5. What F2-10 built that a feed would land on

So that whoever builds it does not re-derive any of it:

- `POST /bank-statements/import` (`server/src/routes/bank.ts`) — the
  all-or-nothing writer of `bank_statements` rows, including the duplicate
  check. An adapter would call the same insert path, not a parallel one.
- `GET /bank-statements/match-queue` — the ranked suggestions. It reads
  `bank_statements` and the three book-side candidate sets (receipts,
  `account_payments`, posted journal entries with a leg on an `asset_cash`
  account); it does not care how a line arrived.
- `bank_statements.matched_account_payment_id` and
  `matched_journal_entry_id` (`server/drizzle/0159_bank_statement_match_targets.sql`),
  each with a tenant-scoped composite foreign key, and
  `bank_statements_one_book_side_check` holding at most one of the three.
- `scoreBankMatch` and `compareBankMatches`
  (`packages/contract/src/rules/bank-reconciliation.ts`) — the one ranking, with
  its weights and its reasons documented at the top of the file.
- `bank_accounts` and `PUT /accounting/bank-accounts/opening-balance` (FI6,
  `server/drizzle/0186_bank_account_opening_balance.sql`) — the opening balance
  each account's on-screen balance starts from, one per label. A feed would
  land on the same per-label account; whether it should supply that figure is
  question 4 in section 2.
