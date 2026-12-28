/** Accounts payable — what the workshop owes its suppliers: the bills list, the
 *  bill form it opens (`?bill=`), and one bill's own record.
 *
 *  A barrel of its own rather than two more names in `domains/accounting.ts`,
 *  because a barrel is a chunk: `routes/index.tsx` loads each one with a single
 *  dynamic import, and the accounting barrel had reached the per-chunk budget
 *  in `scripts/check-bundle.mjs`. A screen a role opens to pay a supplier need
 *  not arrive with every ledger and statement. */
import type { DomainScreens } from '../registry'
import { AccountsPayable } from '../accounting/AccountsPayable'
/* The supplier bill itself — its lines, the journal items it posted and the
 * order behind it. Reached from the Accounts Payable list. */
import { SupplierBillDetail } from '../accounting/SupplierBillDetail'

export const SCREENS: DomainScreens = {
  'Accounts-Payable': AccountsPayable,
  /* Reached by opening a row in the list, and routed explicitly (see
   * `FLOOR_ROUTES` in `routes/index.tsx`): no design source names it. */
  'Supplier-Bill-Detail': SupplierBillDetail,
}
