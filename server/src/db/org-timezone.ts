/** The organization's own time zone, for the reads that date something by the
 *  org's calendar day (franchise royalty windows, tool calibrations due).
 *
 *  It is the org row of `org_settings` (drizzle/0035), the one place the
 *  locale lives and the one Advanced Settings edits. NULL there means "not
 *  configured", and these reads fall back to Asia/Riyadh — every org in this
 *  deployment is Saudi, and a fallback that moved invoices across a day
 *  boundary would be worse than one that names its default. */
import { and, eq, isNull, sql } from 'drizzle-orm'
import { orgSettings } from './schema'
import type { Principal, Tx } from './tenant'

export const DEFAULT_ORG_TIMEZONE = 'Asia/Riyadh'

export async function orgTimeZone(tx: Tx, orgId: string): Promise<string> {
  const [row] = await tx
    .select({ timezone: orgSettings.timezone })
    .from(orgSettings)
    .where(and(eq(orgSettings.orgId, orgId), isNull(orgSettings.branchId), isNull(orgSettings.deletedAt)))
    .limit(1)
  return row?.timezone ?? DEFAULT_ORG_TIMEZONE
}

/** The `YYYY-MM-DD` calendar day an instant falls on in the organization's own
 *  zone — today, when no instant is given. A document or a payment is dated by
 *  this, never by the UTC day, which in Riyadh is still yesterday until 03:00. */
export async function orgDay(tx: Tx, orgId: string, at: Date = new Date()): Promise<string> {
  return dayInZone(await orgTimeZone(tx, orgId), at)
}

/** The `YYYY-MM-DD` calendar day an instant falls on in `timeZone`. */
export function dayInZone(timeZone: string, at: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at)
}

/** `orgTimeZone` for a read a customer can make as well as staff.
 *
 *  A customer (`self` scope) may not read `org_settings` at all (`r_self`,
 *  drizzle/0035), so `orgTimeZone` finds no row for them and answers with the
 *  fallback whatever the organization configured. Which day it is at the
 *  workshop is not a secret, but the rest of that row is, so the policy stays
 *  and only this one lookup runs at organization scope (`all`, which
 *  `p_tenant` still confines to `app.org_id`). The caller's own scope is put
 *  back before this returns; a failure in between aborts the transaction and
 *  the setting goes with it. Await it on its own, never beside another query
 *  on the same transaction. */
export async function orgTimeZoneForCaller(tx: Tx, principal: Pick<Principal, 'orgId' | 'scope'>): Promise<string> {
  if (principal.scope !== 'self') return orgTimeZone(tx, principal.orgId)
  await tx.execute(sql`select set_config('app.scope', 'all', true)`)
  const timeZone = await orgTimeZone(tx, principal.orgId)
  await tx.execute(sql`select set_config('app.scope', ${principal.scope}, true)`)
  return timeZone
}

/** The scope this transaction runs under, as `withTenant()` set it: for code
 *  that is handed the transaction and not the principal. */
export async function scopeOf(tx: Tx): Promise<Principal['scope']> {
  const [row] = (await tx.execute(sql`select current_setting('app.scope', true) as scope`)) as unknown as {
    scope: Principal['scope']
  }[]
  return row?.scope ?? 'self'
}
