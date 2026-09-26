/** The customer app's wallet, notifications and marketplace (BLK-013 wave 2,
 *  pack AG). Same persona gate as `routes/portal.ts`: `portalcustomer` and the
 *  `self` scope, so staff previewing the customer app are refused 403 — "my
 *  own" has no meaning for them.
 *
 *    GET /portal/customer/wallet         loyalty standing + money on record
 *    GET /portal/customer/notifications  in-app messages + service-desk replies
 *    GET /portal/customer/marketplace    the packages the workshop published
 *
 *  **Whose rows these are is the database's answer.** No query names the
 *  customer: `r_self` on `loyalty_entries`, `customer_messages`, `refunds`,
 *  `invoices` and `portal_messages` narrows each to `app_customer()`, and on
 *  `canned_jobs` to packages the workshop marked `customer_visible`
 *  (drizzle/0036). `tests/portal-channels.test.ts` proves a neighbour's rows
 *  never appear.
 *
 *  **Derived, configured, dropped.** The wallet is a derivation, not a stored
 *  balance: points are the sum of the customer's own ledger, their money value
 *  needs the configured point value (D-141) and is null without it, a tier
 *  needs configured tiers (D-142). Invoice totals are sums over the customer's
 *  own invoices, refunds over their own refunds. There is no stored credit or
 *  top-up balance — this system records none — so none is shown.
 */
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import type { Database } from '../db/client'
import { cannedJobs, customerMessages, invoices, loyaltyEntries, portalMessages, refunds } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { principalOf } from '../http/context'
import { loyaltyConfig, standingOf, tierFor } from '../loyalty'
import { CUSTOMER, ownCustomer, requirePersona } from './portal'

export interface PortalChannelDeps {
  db: Database
}

async function rows<T>(tx: Tx, query: ReturnType<typeof sql>): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

function iso(value: Date | string | null | undefined): string | null {
  if (value == null) return null
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString()
}

export function registerPortalChannelRoutes(app: FastifyInstance, deps: PortalChannelDeps): void {
  app.get('/portal/customer/wallet', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, CUSTOMER, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const customer = await ownCustomer(tx)
      const config = await loyaltyConfig(tx, principal.orgId)
      if (!customer) {
        return { linked: false, loyalty: null, money: null, entries: [], refunds: [] }
      }
      const standing = await standingOf(tx, customer.id, config.expiryDays)
      const { tier, next } = tierFor(config.tiers, standing.lifetimeEarned)
      const entries = await rows<{
        id: string
        kind: string
        points: number
        invoice_code: string | null
        value_halalas: string | number | null
        reason: string | null
        created_at: Date | string
      }>(
        tx,
        sql`select e.id, e.kind, e.points, i.code as invoice_code, e.value_halalas, e.reason, e.created_at
              from ${loyaltyEntries} e
              left join ${invoices} i on i.id = e.invoice_id
             order by e.created_at desc, e.id desc
             limit 50`,
      )
      const [money] = await rows<{
        invoiced: string | number
        paid: string | number
        outstanding: string | number
        refunded: string | number
        refunds_pending: string | number
      }>(
        tx,
        sql`select
              (select coalesce(sum(total_halalas), 0)::bigint from ${invoices} where deleted_at is null and status not in ('draft','cancelled')) as invoiced,
              (select coalesce(sum(paid_halalas), 0)::bigint from ${invoices} where deleted_at is null and status not in ('draft','cancelled')) as paid,
              (select coalesce(sum(total_halalas - paid_halalas), 0)::bigint from ${invoices} where deleted_at is null and status in ('unpaid','partial','overdue')) as outstanding,
              (select coalesce(sum(amount_halalas), 0)::bigint from ${refunds} where deleted_at is null and status = 'paid') as refunded,
              (select coalesce(sum(amount_halalas), 0)::bigint from ${refunds} where deleted_at is null and status in ('requested','approved')) as refunds_pending`,
      )
      const ownRefunds = await rows<{
        id: string
        code: string
        invoice_code: string | null
        amount_halalas: string | number
        status: string
        requested_at: Date | string
        paid_at: Date | string | null
      }>(
        tx,
        sql`select r.id, r.code, i.code as invoice_code, r.amount_halalas, r.status, r.requested_at, r.paid_at
              from ${refunds} r
              left join ${invoices} i on i.id = r.invoice_id
             where r.deleted_at is null and r.status <> 'rejected'
             order by r.requested_at desc
             limit 20`,
      )
      return {
        linked: true,
        loyalty: {
          balance: standing.balance,
          lifetimeEarned: standing.lifetimeEarned,
          redeemed: standing.redeemed,
          expired: standing.expired,
          valueHalalas: config.pointValueHalalas === null ? null : standing.balance * config.pointValueHalalas,
          pointValueConfigured: config.pointValueHalalas !== null,
          earnConfigured: config.earnHalalasPerPoint !== null,
          tier: tier?.name ?? null,
          nextTier: next ? { name: next.name, pointsToGo: next.minPoints - standing.lifetimeEarned } : null,
          tiersConfigured: config.tiers !== null,
        },
        money: {
          invoicedHalalas: num(money?.invoiced),
          paidHalalas: num(money?.paid),
          outstandingHalalas: num(money?.outstanding),
          refundedHalalas: num(money?.refunded),
          refundsPendingHalalas: num(money?.refunds_pending),
          /* No stored credit, top-up or prepaid balance exists anywhere in
           * this system, so none is claimed. */
          storedCreditTracked: false,
        },
        entries: entries.map((e) => ({
          id: e.id,
          kind: e.kind,
          points: num(e.points),
          invoiceCode: e.invoice_code,
          valueHalalas: e.value_halalas == null ? null : num(e.value_halalas),
          reason: e.reason,
          createdAt: iso(e.created_at),
        })),
        refunds: ownRefunds.map((r) => ({
          id: r.id,
          code: r.code,
          invoiceCode: r.invoice_code,
          amountHalalas: num(r.amount_halalas),
          status: r.status,
          requestedAt: iso(r.requested_at),
          paidAt: iso(r.paid_at),
        })),
      }
    })
  })

  app.get('/portal/customer/notifications', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, CUSTOMER, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      /* Only the in-app channel: an SMS or WhatsApp message is not
       * "delivered to the app", and whether it reached the phone is not
       * recorded. */
      const messages = await rows<{ id: string; body: string; created_at: Date | string }>(
        tx,
        sql`select id, body, created_at from ${customerMessages}
             where deleted_at is null and channel = 'in_app'
             order by created_at desc, id desc limit 100`,
      )
      const replies = await rows<{ id: string; body: string; author_name: string; created_at: Date | string; job_code: string | null }>(
        tx,
        sql`select m.id, m.body, m.author_name, m.created_at, j.code as job_code
              from ${portalMessages} m
              left join job_cards j on j.id = m.job_card_id
             where m.deleted_at is null and m.author_kind = 'staff'
             order by m.created_at desc, m.id desc limit 100`,
      )
      const items = [
        ...messages.map((m) => ({
          id: m.id,
          kind: 'workshop_message' as const,
          body: m.body,
          from: null as string | null,
          jobCode: null as string | null,
          createdAt: iso(m.created_at),
        })),
        ...replies.map((r) => ({
          id: r.id,
          kind: 'service_desk_reply' as const,
          body: r.body,
          from: r.author_name,
          jobCode: r.job_code,
          createdAt: iso(r.created_at),
        })),
      ].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
      return { items: items.slice(0, 100), truncated: items.length > 100 }
    })
  })

  app.get('/portal/customer/marketplace', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, CUSTOMER, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      /* `r_self` leaves exactly the published, active packages; the
       * predicate is repeated here only so a staff preview (refused above
       * anyway) could never be handed an unpublished one. */
      const found = await rows<{
        id: string
        name: string
        name_ar: string | null
        category: string | null
        description: string | null
        price_halalas: string | number
      }>(
        tx,
        sql`select id, name, name_ar, category, description, price_halalas
              from ${cannedJobs}
             where deleted_at is null and active and customer_visible
             order by category nulls last, name
             limit 200`,
      )
      return {
        offerings: found.map((o) => ({
          id: o.id,
          name: o.name,
          nameAr: o.name_ar,
          category: o.category,
          description: o.description,
          /* The package's list price before VAT, as the catalog records it. */
          priceHalalas: num(o.price_halalas),
        })),
        /* No cart, checkout or shipment exists; a package is booked through an
         * appointment. */
        checkout: false,
      }
    })
  })
}
