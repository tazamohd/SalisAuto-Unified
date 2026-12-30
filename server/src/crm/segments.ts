/** Evaluates a saved customer segment against the organization's own data
 *  (V5-SEG). Read-only; it writes nothing.
 *
 *  **Criteria become parameterised SQL, never concatenated text.** Every value
 *  reaches Postgres as a bound parameter, and the one free-text criterion
 *  (`servicedKeyword`) has its `\`, `%` and `_` escaped so it is matched
 *  literally — a keyword of `%` finds invoices that say "%", not every invoice.
 *
 *  **Tenancy.** The caller runs this inside `withTenant`, so row-level security
 *  already confines every table to the caller's organization and branch scope.
 *  Each query also pins `org_id` explicitly: a platform-scope principal passes
 *  `p_tenant` for every organization, and a segment must only ever see the
 *  organization it belongs to.
 *
 *  **Membership is not consent.** `members` and `count` answer "who matches the
 *  filters". `reachable` and `audience` answer "who may be marketed to on a
 *  channel", which needs the customer's newest marketing-consent record to be a
 *  grant and no later withdrawal, and the customer not to have switched
 *  marketing off on that channel (`customer_notification_preferences`). A tie
 *  between a grant and a withdrawal counts as withdrawn: when the record cannot
 *  say which came last, the customer is not contacted.
 */
import { sql, type SQL } from 'drizzle-orm'
import {
  SEGMENT_AUDIENCE_MAX,
  type SegmentAudience,
  type SegmentCriteria,
  type SegmentMember,
} from '@salis/contract'
import type { Tx } from '../db/tenant'

type Channel = 'email' | 'sms' | 'whatsapp'
const CHANNELS: readonly Channel[] = ['email', 'sms', 'whatsapp']

/** Escapes `\`, `%` and `_` so a keyword is matched as plain text. */
export function likePattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
}

/** True when the customer's newest marketing decision on `channel` is a grant
 *  and they have not switched marketing off on it. `c` is the customers alias. */
export function marketingOn(channel: Channel): SQL {
  return sql`(
    exists (
      select 1 from marketing_consent_records g
       where g.customer_id = c.id and g.org_id = c.org_id and g.channel = ${channel}
         and g.decision = 'granted' and g.deleted_at is null
         and not exists (
           select 1 from marketing_consent_records w
            where w.customer_id = g.customer_id and w.org_id = g.org_id and w.channel = g.channel
              and w.decision = 'withdrawn' and w.deleted_at is null and w.created_at >= g.created_at
         )
    )
    and not exists (
      select 1 from customer_notification_preferences p
       where p.customer_id = c.id and p.org_id = c.org_id and p.channel = ${channel}
         and p.event = 'marketing' and p.enabled = false and p.deleted_at is null
    )
  )`
}

/** The WHERE clause for `criteria`, over `customers c`. */
function conditions(orgId: string, criteria: SegmentCriteria): SQL {
  const parts: SQL[] = [sql`c.org_id = ${orgId}`, sql`c.deleted_at is null`]
  if (criteria.customerType) parts.push(sql`c.type = ${criteria.customerType}`)
  if (criteria.noVisitForDays !== undefined) {
    parts.push(sql`c.last_visit_at < now() - (${criteria.noVisitForDays}::int * interval '1 day')`)
  }
  if (criteria.minTotalSpentHalalas !== undefined) parts.push(sql`c.total_spent_halalas >= ${criteria.minTotalSpentHalalas}`)
  if (criteria.maxTotalSpentHalalas !== undefined) parts.push(sql`c.total_spent_halalas <= ${criteria.maxTotalSpentHalalas}`)
  if (criteria.minVehicleCount !== undefined) parts.push(sql`c.vehicle_count >= ${criteria.minVehicleCount}`)
  if (criteria.servicedKeyword) {
    const pattern = likePattern(criteria.servicedKeyword.text)
    const since =
      criteria.servicedKeyword.withinMonths !== undefined
        ? sql`and coalesce(i.issued_at, i.created_at) >= now() - (${criteria.servicedKeyword.withinMonths}::int * interval '1 month')`
        : sql``
    /* A draft or cancelled invoice is not a service performed. */
    parts.push(sql`exists (
      select 1 from invoices i join invoice_lines l on l.invoice_id = i.id and l.org_id = i.org_id
       where i.customer_id = c.id and i.org_id = c.org_id and i.deleted_at is null and l.deleted_at is null
         and i.status not in ('draft', 'cancelled', 'rejected')
         and (l.description ilike ${pattern} or l.description_ar ilike ${pattern})
         ${since}
    )`)
  }
  if (criteria.marketingConsentOn) parts.push(marketingOn(criteria.marketingConsentOn))
  return sql.join(parts, sql` and `)
}

const rowsOf = <T>(result: unknown): T[] => result as T[]

export async function countMembers(tx: Tx, orgId: string, criteria: SegmentCriteria): Promise<number> {
  const rows = rowsOf<{ n: string }>(await tx.execute(sql`select count(*) as n from customers c where ${conditions(orgId, criteria)}`))
  return Number(rows[0]?.n ?? 0)
}

/** Of the members, how many may be marketed to on each channel. */
export async function reachableCounts(tx: Tx, orgId: string, criteria: SegmentCriteria): Promise<Record<Channel, number>> {
  const rows = rowsOf<Record<Channel, string>>(
    await tx.execute(sql`
      select
        count(*) filter (where ${marketingOn('email')} and nullif(btrim(c.email), '') is not null) as email,
        count(*) filter (where ${marketingOn('sms')} and nullif(btrim(c.phone), '') is not null) as sms,
        count(*) filter (where ${marketingOn('whatsapp')} and nullif(btrim(c.phone), '') is not null) as whatsapp
        from customers c where ${conditions(orgId, criteria)}`),
  )
  const row = rows[0]
  return { email: Number(row?.email ?? 0), sms: Number(row?.sms ?? 0), whatsapp: Number(row?.whatsapp ?? 0) }
}

interface MemberRow {
  id: string
  name: string
  type: 'individual' | 'fleet'
  vehicle_count: number | string
  total_spent_halalas: number | string
  last_visit_at: Date | string | null
  email_ok: boolean
  sms_ok: boolean
  whatsapp_ok: boolean
}

export async function listMembers(
  tx: Tx,
  orgId: string,
  criteria: SegmentCriteria,
  page: { limit: number; offset: number },
): Promise<SegmentMember[]> {
  const rows = rowsOf<MemberRow>(
    await tx.execute(sql`
      select c.id, c.name, c.type, c.vehicle_count, c.total_spent_halalas, c.last_visit_at,
             ${marketingOn('email')} as email_ok, ${marketingOn('sms')} as sms_ok, ${marketingOn('whatsapp')} as whatsapp_ok
        from customers c
       where ${conditions(orgId, criteria)}
       order by c.name asc, c.id asc
       limit ${page.limit} offset ${page.offset}`),
  )
  return rows.map((r) => ({
    customerId: r.id,
    name: r.name,
    type: r.type,
    vehicleCount: Number(r.vehicle_count),
    totalSpentHalalas: Number(r.total_spent_halalas),
    lastVisitAt: r.last_visit_at ? new Date(r.last_visit_at).toISOString() : null,
    marketingChannels: CHANNELS.filter((ch) => (ch === 'email' ? r.email_ok : ch === 'sms' ? r.sms_ok : r.whatsapp_ok)),
  }))
}

/** The customers who may be marketed to on `channel`, with the address to use:
 *  e-mail for `email`, the phone number for `sms` and `whatsapp`. A consented
 *  customer with no address on file is not a recipient. */
export async function audience(tx: Tx, orgId: string, criteria: SegmentCriteria, channel: Channel): Promise<SegmentAudience> {
  const addressColumn = channel === 'email' ? sql`btrim(c.email)` : sql`btrim(c.phone)`
  const matched = await countMembers(tx, orgId, criteria)
  const rows = rowsOf<{ id: string; name: string; address: string }>(
    await tx.execute(sql`
      select c.id, c.name, ${addressColumn} as address
        from customers c
       where ${conditions(orgId, criteria)} and ${marketingOn(channel)} and nullif(${addressColumn}, '') is not null
       order by c.name asc, c.id asc
       limit ${SEGMENT_AUDIENCE_MAX + 1}`),
  )
  const truncated = rows.length > SEGMENT_AUDIENCE_MAX
  const recipients = rows.slice(0, SEGMENT_AUDIENCE_MAX).map((r) => ({ customerId: r.id, name: r.name, address: r.address }))
  return { channel, matched, consented: truncated ? SEGMENT_AUDIENCE_MAX : recipients.length, truncated, recipients }
}
