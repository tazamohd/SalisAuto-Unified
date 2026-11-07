/** The `BankFeed` port (Finance parity Phase 3, register row **G-19**).
 *
 *  A **port** is our own interface, not a provider's. What a statement line is
 *  and what asking for a date window means are decided here, so the day a bank
 *  or an aggregator is contracted the change is one adapter — not a rewrite of
 *  the route, the table or the reconciliation screen.
 *
 *  **No provider is configured, and nothing about one is guessed.** There is
 *  no adapter registered, no endpoint, no host, no field name, no authentication
 *  scheme and no signing scheme anywhere in this file or under
 *  `server/src/gov/adapters/` for a bank. Asking for a feed raises
 *  `GovAccessNotConfigured`, which `POST /bank-statements/sync` turns into a
 *  503 carrying the message in both languages. The open questions — which is
 *  the authority, what a consent mandate looks like, whether an aggregator is
 *  permissible at all under SAMA Open Banking — are in
 *  `docs/gov-access/bank-feed.md`. They are questions, not TODOs in code.
 *
 *  **What the port can do with no provider: nothing but refuse.** It cannot
 *  list accounts, cannot fetch a line, and cannot report "no new lines" —
 *  which would be a claim about the bank. The one thing that *does* work in
 *  this phase is the CSV import (`POST /bank-statements/import`), which asks
 *  no third party anything: the accountant downloads the statement their bank
 *  already gives them and hands us the file.
 *
 *  **A fetched line is still only a line.** Even with a provider, nothing in
 *  this interface returns a *match*, a balance assertion or a "reconciled"
 *  verdict. A feed supplies the bank side of the reconciliation; the match is
 *  a person's decision, taken in `POST /bank-statements/:id/match`, and it
 *  posts nothing to the general ledger (see the header of `routes/bank.ts`).
 */
import { BANK_FEED_NOT_CONFIGURED_MESSAGE } from '@salis/contract'
import { GovAccessNotConfigured } from './document-verifier'

export const BANK_FEED_INTEGRATION = 'bank_feed'
export const BANK_FEED_DOC = 'docs/gov-access/bank-feed.md'
export const BANK_FEED_PORT = 'BankFeedProvider'

/** Which account we would be asking about.
 *
 *  `label` is the free-text account name the organization types on its own
 *  statement lines (`bank_statements.bank_account`), because that is the only
 *  identifier this product holds today. It is deliberately **not** an IBAN
 *  field: we have never asked a tenant for one, and inventing a column for an
 *  identifier no provider has asked us for would be guessing at the
 *  integration's shape. `docs/gov-access/bank-feed.md` §2 records that as an
 *  open question. */
export interface BankFeedAccountRef {
  label: string
}

/** The period a caller wants lines for, both `YYYY-MM-DD` inclusive. A window
 *  rather than a cursor: a cursor is a provider's concept and we have not met
 *  one. */
export interface BankFeedWindow {
  from: string
  to: string
}

/** One line as this port would hand it over — the same six facts the CSV
 *  importer accepts, plus the provider's own reference for it.
 *
 *  `amountHalalas` is a positive magnitude and `direction` says which way, for
 *  the reason stated in `entities/bank-reconciliation.ts`: a signed amount
 *  makes `-50` and `50 debit` two spellings of one line. */
export interface BankFeedLine {
  statementDate: string
  description: string
  reference: string | null
  amountHalalas: number
  direction: 'credit' | 'debit'
  /** The provider's own id for this line, when it has one — what a future
   *  adapter would deduplicate on instead of the importer's field-by-field
   *  comparison. Null means the provider offered none. */
  providerReference: string | null
}

export interface BankFeedProvider {
  /** The accounts this provider can serve for the calling organization.
   *  Throws rather than returning an empty list when it cannot ask: "no
   *  accounts" and "we could not reach the bank" are different answers and
   *  only one of them is safe to show an accountant. */
  listAccounts(): Promise<BankFeedAccountRef[]>
  /** The lines the bank reports for that account in that window. Throws rather
   *  than returning an empty array when it cannot reach its source. */
  fetchLines(account: BankFeedAccountRef, window: BankFeedWindow): Promise<BankFeedLine[]>
}

/** The explicit refusal: no bank has been asked and nothing was invented. */
export function bankFeedNotConfigured(): GovAccessNotConfigured {
  return new GovAccessNotConfigured({
    integration: BANK_FEED_INTEGRATION,
    doc: BANK_FEED_DOC,
    port: BANK_FEED_PORT,
    messageEn: BANK_FEED_NOT_CONFIGURED_MESSAGE.en,
    messageAr: BANK_FEED_NOT_CONFIGURED_MESSAGE.ar,
  })
}

/** The configured provider, or the explicit refusal. No provider exists. */
export function bankFeedProvider(): BankFeedProvider {
  throw bankFeedNotConfigured()
}
