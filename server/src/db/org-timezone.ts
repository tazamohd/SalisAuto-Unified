/** The organization's own time zone, for the reads that date something by the
 *  org's calendar day (franchise royalty windows, tool calibrations due).
 *
 *  It is the org row of `org_settings` (drizzle/0035), the one place the
 *  locale lives and the one Advanced Settings edits. NULL there means "not
 *  configured", and these reads fall back to Asia/Riyadh — every org in this
 *  deployment is Saudi, and a fallback that moved invoices across a day
 *  boundary would be worse than one that names its default. */
import { and, eq, isNull } from 'drizzle-orm'
import { orgSettings } from './schema'
import type { Tx } from './tenant'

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
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: await orgTimeZone(tx, orgId),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at)
}
