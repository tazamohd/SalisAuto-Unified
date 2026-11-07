/* Row shapes for the chart of accounts and account groups (finance F1-01),
 * kept beside `rows.ts` rather than in it so that file stays under the
 * 1000-line ratchet. */
import * as T from '../generated/tables'
import type { WithMeta } from './rows'
import type { EntityMeta } from './types'

/** An account, as `GET /accounting/coa` presents it (finance F1-01): the
 *  design fixture's shape plus Odoo's fields (`drizzle/0146`). The Odoo
 *  fields are optional because the fixture build's seed rows predate them;
 *  the server always sends them. `type` is the derived five-class view. */
export type AccountRow = WithMeta<(typeof T.ACCOUNTS_COA)[number]> & {
  nameAr?: string
  accountType?: string
  reconcile?: boolean
  deprecated?: boolean
  currency?: string
  note?: string
  groupId?: string | null
  parentId?: string | null
  odooExternalId?: string
  balanceHalalas?: number
}

/** An account group (Odoo's `account.group`), as
 *  `GET /accounting/account-groups` presents it (finance F1-01). No design
 *  fixture, so declared here. */
export interface AccountGroupRow extends EntityMeta {
  codePrefixStart: string
  codePrefixEnd: string
  name: string
  nameAr: string
  parentId: string | null
  odooExternalId?: string
}

/** A journal entry, as `GET /accounting/journal-entries` presents it: the
 *  design fixture's shape plus the journal it was posted in (finance F1-03).
 *  `journal` is the journal's code (`INV`); an entry posted before journals
 *  existed has no `journalId` and is shown as a legacy entry. Optional because
 *  the fixture build's rows predate journals. */
export type JournalEntryRow = WithMeta<(typeof T.JOURNAL_ENTRIES)[number]> & {
  journal?: string
  journalAr?: string
  journalId?: string | null
  /** Finance F1-04 (Odoo `account.move`): `entry`, `out_invoice`, `out_refund`,
   *  `in_invoice` or `in_refund`; and the payment state of an invoice or refund
   *  (`not_paid`, `partial`, `in_payment`, `paid`, `reversed`), null for a plain
   *  entry. Optional because the fixture build's rows predate both. */
  moveType?: string
  paymentState?: string | null
}
