/** Shared column builders used by every schema file: the ULID width, money
 *  in halalas and exact line quantities. Not re-exported from the index. */
import { bigint, numeric } from 'drizzle-orm/pg-core'

/** A ULID is 26 characters. The columns are `varchar`, not `char`: `char`
 *  blank-pads to its declared width, so an identifier that is not exactly 26
 *  characters would compare unequal to the value that was written — a class of
 *  bug that shows up as an authorization check silently failing. */
export const ULID_LENGTH = 26

export const money = (name: string) => bigint(name, { mode: 'number' })

/** A line quantity that multiplies money: exact decimal to three places,
 *  never a binary float (`drizzle/0030`). `mode: 'number'` makes drizzle map
 *  the driver's numeric string (`'0.700'`) back to a JS number, so the API
 *  keeps returning a JSON number and no route changes. A raw `db.execute` read
 *  bypasses that mapping and sees the string. The money arithmetic itself is
 *  done on thousandths in `@salis/contract/rules` `computeInvoiceTotals`. */
export const quantity = (name: string) => numeric(name, { precision: 12, scale: 3, mode: 'number' })
