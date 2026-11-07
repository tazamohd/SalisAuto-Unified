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
