/** CRM, loyalty and customer channels (BLK-013 wave 2, pack AG).
 *
 *   loyalty      GET  /crm/loyalty/summary               crm:v
 *                GET  /crm/loyalty/members               crm:v
 *                GET  /crm/loyalty/customers/:id         crm:v
 *                POST /crm/loyalty/entries               earn/redeem crm:c · adjust crm:e
 *                POST /crm/loyalty/expire                crm:e
 *   referrals    GET  /crm/referrals                     crm:v
 *                POST /crm/referrals                     crm:c
 *                POST /crm/referrals/:id/transition      crm:e
 *   automation   GET  /crm/automation/rules              crm:v
 *                POST /crm/automation/rules              crm:c
 *                POST /crm/automation/rules/:id/transition  crm:e
 *                POST /crm/automation/rules/:id/run      crm:e
 *                GET  /crm/automation/messages           crm:v
 *   chat         GET  /crm/portal-messages/threads       crm:v
 *   call centre  GET  /callcenter/calls                  callcenter:v
 *                GET  /callcenter/calls/summary          callcenter:v
 *                POST /callcenter/calls                  callcenter:c (+ crm:c for a follow-up task)
 *
 *  **Why bespoke routes, not the generic collection.** Every read here is a
 *  derivation the generic router cannot express — a balance summed from an
 *  append-only ledger, an audience resolved from recorded service dates, a
 *  thread list grouped per customer — and every write either checks a derived
 *  figure under a lock (a redemption against the balance) or moves along a
 *  transition table with server-stamped columns.
 *
 *  **Rows are the database's to narrow.** No query below names the caller's
 *  branch or customer; `p_tenant`/`r_branch`/`r_self` do (drizzle/0036). A
 *  referenced id the caller cannot see is a 404, never a 403.
 *
 *  **Configured, never guessed.** Loyalty's earn rate, point value, tiers and
 *  expiry (D-140..D-143), the referral reward (D-144), the service interval
 *  (D-050) and the lapse threshold (D-017) are ORG_DECISIONS keys with no
 *  defaults. Every response that depends on one names the decision and says
 *  when it is unset; a write that needs one refuses with 422 naming it.
 *
 *  **Sending is honest.** A rule's SMS/WhatsApp messages go through
 *  `integrations/messaging.ts`. Unconfigured, they stay `queued` and the run
 *  reports the transport as unconfigured; the mock transport marks them
 *  `dispatched` with `transportMock: true`. Nothing is ever `delivered` except
 *  an in-app message, which is delivered by being in the customer's own feed.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { z } from 'zod'
import {
  marketingAutomationRuleCreate,
  marketingAutomationRuleTransition,
  callLogCreate,
  canMarketingAutomationRuleTransition,
  canReferralTransition,
  loyaltyEntryCreate,
  referralCreate,
  referralTransition,
  type MarketingAutomationRuleStatus,
  type ReferralStatus,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { randomCode } from '../compliance-writers'
import type { Database } from '../db/client'
import {
  marketingAutomationRules,
  callLogs,
  campaigns,
  crmTasks,
  customerMessages,
  customers,
  invoices,
  loyaltyEntries,
  portalMessages,
  referrals,
  supportTickets,
} from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest, conflict, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { MessagingUnavailable, type MessagingChannel, type MessagingTransport } from '../integrations/messaging'
import { loyaltyConfig, lockLoyaltyAccount, pointsFor, standingOf, tierFor } from '../loyalty'
import { requirePermission } from '../security/permissions'
import { readOrgDecision } from './org-decisions'

export interface CrmChannelDeps {
  db: Database
  messaging: MessagingTransport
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

function parse<S extends z.ZodTypeAny>(schema: S, body: unknown): z.infer<S> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'The request failed validation.', issue?.path.join('.') || undefined)
  }
  return parsed.data
}

function isUniqueViolation(error: unknown): boolean {
  let current: unknown = error
  for (let depth = 0; current && depth < 5; depth += 1) {
    if ((current as { code?: string }).code === '23505') return true
    current = (current as { cause?: unknown }).cause
  }
  return false
}

const ULID = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/

/** A customer the caller can see, or 404. */
async function loadCustomer(tx: Tx, id: string): Promise<{ id: string; name: string; phone: string; branchId: string | null }> {
  if (!ULID.test(id)) throw notFound('Customer')
  const [row] = await tx
    .select({ id: customers.id, name: customers.name, phone: customers.phone, branchId: customers.branchId })
    .from(customers)
    .where(and(eq(customers.id, id), isNull(customers.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Customer')
  return row
}

function setting<T>(key: string, decision: string, value: T | null) {
  return { key, decision, configured: value !== null, value }
}

/* ================================================================= loyalty */

interface EntryRow {
  id: string
  customer_id: string
  customer_name?: string | null
  kind: string
  points: number
  invoice_id: string | null
  invoice_code: string | null
  value_halalas: string | number | null
  reason: string | null
  actor_name: string | null
  created_at: Date | string
}

function presentEntry(row: EntryRow) {
  return {
    id: row.id,
    customerId: row.customer_id,
    ...(row.customer_name !== undefined ? { customerName: row.customer_name } : {}),
    kind: row.kind,
    points: num(row.points),
    invoiceId: row.invoice_id,
    invoiceCode: row.invoice_code,
    valueHalalas: row.value_halalas == null ? null : num(row.value_halalas),
    reason: row.reason,
    actorName: row.actor_name,
    createdAt: iso(row.created_at),
  }
}

function presentConfig(config: Awaited<ReturnType<typeof loyaltyConfig>>) {
  return {
    earnHalalasPerPoint: setting('portal.loyaltyEarnHalalasPerPoint', 'D-140', config.earnHalalasPerPoint),
    pointValueHalalas: setting('portal.loyaltyPointValueHalalas', 'D-141', config.pointValueHalalas),
    tiers: setting('portal.loyaltyTiers', 'D-142', config.tiers),
    expiryDays: setting('portal.loyaltyPointsExpiryDays', 'D-143', config.expiryDays),
  }
}

function registerLoyaltyRoutes(app: FastifyInstance, deps: CrmChannelDeps): void {
  app.get('/crm/loyalty/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const config = await loyaltyConfig(tx, principal.orgId)
      const [totals] = await rows<{
        members: number
        outstanding: string | number
        earned: string | number
        redeemed: string | number
        expired: string | number
        adjusted: string | number
        redeemed_value: string | number
      }>(
        tx,
        sql`select count(distinct customer_id)::int as members,
                   coalesce(sum(points), 0)::bigint as outstanding,
                   coalesce(sum(points) filter (where kind = 'earn'), 0)::bigint as earned,
                   coalesce(-sum(points) filter (where kind = 'redeem'), 0)::bigint as redeemed,
                   coalesce(-sum(points) filter (where kind = 'expire'), 0)::bigint as expired,
                   coalesce(sum(points) filter (where kind = 'adjust'), 0)::bigint as adjusted,
                   coalesce(sum(value_halalas) filter (where kind = 'redeem'), 0)::bigint as redeemed_value
              from ${loyaltyEntries}`,
      )
      const outstanding = num(totals?.outstanding)

      /* Tier distribution over lifetime earned points, per member. */
      let tiers: { name: string; minPoints: number; members: number }[] | null = null
      if (config.tiers) {
        const perMember = await rows<{ lifetime: string | number }>(
          tx,
          sql`select coalesce(sum(points) filter (where points > 0), 0)::bigint as lifetime
                from ${loyaltyEntries} group by customer_id`,
        )
        const counts = new Map<string, number>()
        let untiered = 0
        for (const member of perMember) {
          const { tier } = tierFor(config.tiers, num(member.lifetime))
          if (tier) counts.set(tier.name, (counts.get(tier.name) ?? 0) + 1)
          else untiered += 1
        }
        tiers = [
          ...config.tiers.map((t) => ({ name: t.name, minPoints: t.minPoints, members: counts.get(t.name) ?? 0 })),
        ]
        if (untiered) tiers.unshift({ name: '', minPoints: 0, members: untiered })
      }

      /* Paid invoices of a known customer that have earned nothing — the
       * ones paid before an earn rate was configured, or on another path.
       * Only meaningful once a rate exists. */
      let unearnedPaidInvoices: number | null = null
      if (config.earnHalalasPerPoint !== null) {
        const [row] = await rows<{ n: number }>(
          tx,
          sql`select count(*)::int as n from ${invoices} i
               where i.deleted_at is null and i.status = 'paid' and i.customer_id is not null
                 and not exists (select 1 from ${loyaltyEntries} e where e.invoice_id = i.id and e.kind = 'earn')`,
        )
        unearnedPaidInvoices = num(row?.n)
      }

      let expirable: number | null = null
      if (config.expiryDays !== null) {
        const [row] = await rows<{ points: string | number }>(
          tx,
          sql`select coalesce(sum(greatest(0, least(balance, old_credits - debits))), 0)::bigint as points
                from (select coalesce(sum(points), 0) as balance,
                             coalesce(-sum(points) filter (where points < 0), 0) as debits,
                             coalesce(sum(points) filter (
                               where points > 0 and created_at < now() - make_interval(days => ${config.expiryDays}::int)), 0) as old_credits
                        from ${loyaltyEntries} group by customer_id) per_customer`,
        )
        expirable = num(row?.points)
      }

      return {
        config: presentConfig(config),
        autoEarn: config.earnHalalasPerPoint !== null,
        totals: {
          members: num(totals?.members),
          outstandingPoints: outstanding,
          earnedPoints: num(totals?.earned),
          redeemedPoints: num(totals?.redeemed),
          expiredPoints: num(totals?.expired),
          adjustedPoints: num(totals?.adjusted),
          redeemedValueHalalas: num(totals?.redeemed_value),
          /* The outstanding points at today's configured value — a liability
           * figure, and null rather than a guess when no value is set. */
          outstandingValueHalalas:
            config.pointValueHalalas === null ? null : outstanding * config.pointValueHalalas,
          expirablePoints: expirable,
          unearnedPaidInvoices,
        },
        tiers,
      }
    })
  })

  app.get<{ Querystring: { search?: string } }>('/crm/loyalty/members', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')
    const search = typeof request.query.search === 'string' ? request.query.search.trim().slice(0, 100) : ''
    return withTenant(deps.db, principal, async (tx) => {
      const config = await loyaltyConfig(tx, principal.orgId)
      const found = await rows<{
        id: string
        name: string
        phone: string
        balance: string | number | null
        lifetime: string | number | null
        last_at: Date | string | null
      }>(
        tx,
        sql`select c.id, c.name, c.phone,
                   agg.balance, agg.lifetime, agg.last_at
              from ${customers} c
              left join (select customer_id,
                                sum(points)::bigint as balance,
                                coalesce(sum(points) filter (where points > 0), 0)::bigint as lifetime,
                                max(created_at) as last_at
                           from ${loyaltyEntries} group by customer_id) agg on agg.customer_id = c.id
             where c.deleted_at is null
               ${search ? sql`and (c.name ilike ${`%${search}%`} or c.phone ilike ${`%${search}%`})` : sql`and agg.customer_id is not null`}
             order by agg.balance desc nulls last, c.name
             limit 101`,
      )
      return {
        rows: found.slice(0, 100).map((r) => {
          const lifetime = num(r.lifetime)
          return {
            customerId: r.id,
            name: r.name,
            phone: r.phone,
            balance: num(r.balance),
            lifetimeEarned: lifetime,
            tier: tierFor(config.tiers, lifetime).tier?.name ?? null,
            lastActivityAt: iso(r.last_at),
          }
        }),
        truncated: found.length > 100,
      }
    })
  })

  app.get('/crm/loyalty/customers/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const customer = await loadCustomer(tx, id)
      const config = await loyaltyConfig(tx, principal.orgId)
      const standing = await standingOf(tx, customer.id, config.expiryDays)
      const { tier, next } = tierFor(config.tiers, standing.lifetimeEarned)
      const entries = await rows<EntryRow>(
        tx,
        sql`select e.id, e.customer_id, e.kind, e.points, e.invoice_id, i.code as invoice_code,
                   e.value_halalas, e.reason, e.actor_name, e.created_at
              from ${loyaltyEntries} e
              left join ${invoices} i on i.id = e.invoice_id
             where e.customer_id = ${customer.id}
             order by e.created_at desc, e.id desc
             limit 201`,
      )
      /* Paid invoices that could still earn (manual backfill), only once a
       * rate is configured — before that nothing can earn at all. */
      const eligible =
        config.earnHalalasPerPoint === null
          ? []
          : await rows<{ id: string; code: string; total_halalas: string | number }>(
              tx,
              sql`select i.id, i.code, i.total_halalas from ${invoices} i
                   where i.deleted_at is null and i.status = 'paid' and i.customer_id = ${customer.id}
                     and not exists (select 1 from ${loyaltyEntries} e where e.invoice_id = i.id and e.kind = 'earn')
                   order by i.created_at desc limit 50`,
            )
      return {
        customer: { id: customer.id, name: customer.name, phone: customer.phone },
        config: presentConfig(config),
        standing: {
          ...standing,
          valueHalalas: config.pointValueHalalas === null ? null : standing.balance * config.pointValueHalalas,
          tier: tier?.name ?? null,
          nextTier: next ? { name: next.name, pointsToGo: next.minPoints - standing.lifetimeEarned } : null,
        },
        entries: entries.slice(0, 200).map(presentEntry),
        truncated: entries.length > 200,
        earnableInvoices: eligible.map((inv) => ({
          id: inv.id,
          code: inv.code,
          totalHalalas: num(inv.total_halalas),
          points: pointsFor(num(inv.total_halalas), config.earnHalalasPerPoint as number),
        })),
      }
    })
  })

  app.post('/crm/loyalty/entries', async (request, reply) => {
    const principal = principalOf(request)
    const body = parse(loyaltyEntryCreate, request.body)
    requirePermission(principal, 'crm', body.kind === 'adjust' ? 'e' : 'c')

    const created = await withTenant(deps.db, principal, async (tx) => {
      const customer = await loadCustomer(tx, body.customerId)
      await lockLoyaltyAccount(tx, customer.id)
      const config = await loyaltyConfig(tx, principal.orgId)

      let points: number
      let invoiceId: string | null = null
      let valueHalalas: number | null = null
      let reason: string | null = null

      if (body.kind === 'earn') {
        if (config.earnHalalasPerPoint === null) {
          throw ruleViolated('No earn rate is configured, so no invoice can earn points yet (D-140).', 'kind')
        }
        const [invoice] = await tx
          .select({ id: invoices.id, code: invoices.code, status: invoices.status, customerId: invoices.customerId, totalHalalas: invoices.totalHalalas })
          .from(invoices)
          .where(and(eq(invoices.id, body.invoiceId), isNull(invoices.deletedAt)))
          .limit(1)
        if (!invoice) throw notFound('Invoice')
        if (invoice.customerId !== customer.id) throw badRequest('That invoice is not this customer’s.', 'invoiceId')
        if (invoice.status !== 'paid') throw ruleViolated('Only a fully paid invoice earns points.', 'invoiceId')
        points = pointsFor(invoice.totalHalalas, config.earnHalalasPerPoint)
        if (points <= 0) throw ruleViolated('This invoice is too small to earn a whole point at the configured rate.', 'invoiceId')
        invoiceId = invoice.id
        reason = `Invoice ${invoice.code} paid`
      } else if (body.kind === 'redeem') {
        if (config.pointValueHalalas === null) {
          throw ruleViolated('No point value is configured, so points cannot be redeemed yet (D-141).', 'kind')
        }
        const standing = await standingOf(tx, customer.id, null)
        if (body.points > standing.balance) {
          throw ruleViolated(`The customer has ${standing.balance} points; ${body.points} cannot be redeemed.`, 'points')
        }
        if (body.invoiceId) {
          const [invoice] = await tx
            .select({ id: invoices.id, customerId: invoices.customerId })
            .from(invoices)
            .where(and(eq(invoices.id, body.invoiceId), isNull(invoices.deletedAt)))
            .limit(1)
          if (!invoice) throw notFound('Invoice')
          if (invoice.customerId !== customer.id) throw badRequest('That invoice is not this customer’s.', 'invoiceId')
          invoiceId = invoice.id
        }
        points = -body.points
        valueHalalas = body.points * config.pointValueHalalas
        reason = body.reason ?? null
      } else {
        const standing = await standingOf(tx, customer.id, null)
        if (standing.balance + body.points < 0) {
          throw ruleViolated(`The customer has ${standing.balance} points; the balance cannot go below zero.`, 'points')
        }
        points = body.points
        reason = body.reason
      }

      let row: EntryRow | undefined
      try {
        ;[row] = await rows<EntryRow>(
          tx,
          sql`insert into ${loyaltyEntries}
                (id, org_id, branch_id, customer_id, kind, points, invoice_id, value_halalas, reason, actor_name, created_by, updated_by)
              values (${ulid()}, ${principal.orgId}, null, ${customer.id}, ${body.kind}, ${points}, ${invoiceId},
                      ${valueHalalas}, ${reason}, ${principal.name ?? principal.role}, ${principal.userId}, ${principal.userId})
              returning id, customer_id, kind, points, invoice_id, null::text as invoice_code, value_halalas, reason, actor_name, created_at`,
        )
      } catch (error) {
        if (isUniqueViolation(error)) throw conflict('That invoice has already earned its points.')
        throw error
      }
      if (!row) throw notFound('Loyalty entry')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'loyalty_entry',
        entityId: row.id,
        after: { customerId: customer.id, kind: body.kind, points, invoiceId, valueHalalas },
        reason,
        ...metaOf(request),
      })
      return presentEntry(row)
    })
    reply.code(201)
    return created
  })

  app.post('/crm/loyalty/expire', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'e')
    return withTenant(deps.db, principal, async (tx) => {
      const config = await loyaltyConfig(tx, principal.orgId)
      if (config.expiryDays === null) {
        throw ruleViolated('No expiry period is configured, so no points expire (D-143).')
      }
      const candidates = await rows<{ customer_id: string }>(
        tx,
        sql`select customer_id from ${loyaltyEntries}
             group by customer_id
            having coalesce(sum(points) filter (
                     where points > 0 and created_at < now() - make_interval(days => ${config.expiryDays}::int)), 0)
                   > coalesce(-sum(points) filter (where points < 0), 0)`,
      )
      let customersAffected = 0
      let pointsExpired = 0
      for (const { customer_id: customerId } of candidates) {
        await lockLoyaltyAccount(tx, customerId)
        const standing = await standingOf(tx, customerId, config.expiryDays)
        const expiring = standing.expirable ?? 0
        if (expiring <= 0) continue
        await tx.execute(
          sql`insert into ${loyaltyEntries}
                (id, org_id, branch_id, customer_id, kind, points, reason, actor_name, created_by, updated_by)
              values (${ulid()}, ${principal.orgId}, null, ${customerId}, 'expire', ${-expiring},
                      ${`Unspent points older than ${config.expiryDays} days`}, ${principal.name ?? principal.role},
                      ${principal.userId}, ${principal.userId})`,
        )
        customersAffected += 1
        pointsExpired += expiring
      }
      await writeAudit(tx, {
        actor: principal,
        action: 'command',
        entity: 'loyalty_expiry',
        entityId: null,
        after: { expiryDays: config.expiryDays, customersAffected, pointsExpired },
        ...metaOf(request),
      })
      return { expiryDays: config.expiryDays, customersAffected, pointsExpired }
    })
  })
}

/* =============================================================== referrals */

interface ReferralRow {
  id: string
  code: string
  referrer_customer_id: string
  referrer_name: string | null
  referred_customer_id: string | null
  referred_customer_name: string | null
  referred_name: string
  referred_phone: string | null
  status: string
  converted_at: Date | string | null
  rewarded_at: Date | string | null
  reward_halalas: string | number | null
  cancelled_at: Date | string | null
  notes: string | null
  version: number
  created_at: Date | string
}

function presentReferral(row: ReferralRow) {
  return {
    id: row.id,
    code: row.code,
    referrerCustomerId: row.referrer_customer_id,
    referrerName: row.referrer_name,
    referredCustomerId: row.referred_customer_id,
    referredName: row.referred_customer_name ?? row.referred_name,
    referredPhone: row.referred_phone,
    status: row.status,
    convertedAt: iso(row.converted_at),
    rewardedAt: iso(row.rewarded_at),
    rewardHalalas: row.reward_halalas == null ? null : num(row.reward_halalas),
    cancelledAt: iso(row.cancelled_at),
    notes: row.notes,
    version: row.version,
    createdAt: iso(row.created_at),
  }
}

const REFERRAL_SELECT = (where: ReturnType<typeof sql>) => sql`
  select r.id, r.code, r.referrer_customer_id, rc.name as referrer_name, r.referred_customer_id,
         dc.name as referred_customer_name, r.referred_name, r.referred_phone, r.status, r.converted_at,
         r.rewarded_at, r.reward_halalas, r.cancelled_at, r.notes, r.version, r.created_at
    from ${referrals} r
    left join ${customers} rc on rc.id = r.referrer_customer_id
    left join ${customers} dc on dc.id = r.referred_customer_id
   where r.deleted_at is null ${where}`

function registerReferralRoutes(app: FastifyInstance, deps: CrmChannelDeps): void {
  app.get('/crm/referrals', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const reward = await readOrgDecision(tx, principal.orgId, 'crm.referralRewardHalalas')
      const found = await rows<ReferralRow>(tx, sql`${REFERRAL_SELECT(sql``)} order by r.created_at desc, r.id desc limit 501`)
      const byStatus = await rows<{ status: string; n: number; reward: string | number }>(
        tx,
        sql`select status, count(*)::int as n, coalesce(sum(reward_halalas), 0)::bigint as reward
              from ${referrals} where deleted_at is null group by status`,
      )
      const count = (status: string) => num(byStatus.find((s) => s.status === status)?.n)
      const total = byStatus.reduce((sum, s) => sum + num(s.n), 0)
      return {
        reward: setting('crm.referralRewardHalalas', 'D-144', reward as number | null),
        totals: {
          total,
          invited: count('invited'),
          converted: count('converted'),
          rewarded: count('rewarded'),
          cancelled: count('cancelled'),
          rewardedHalalas: num(byStatus.find((s) => s.status === 'rewarded')?.reward),
        },
        rows: found.slice(0, 500).map(presentReferral),
        truncated: found.length > 500,
      }
    })
  })

  app.post('/crm/referrals', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'c')
    const body = parse(referralCreate, request.body)
    const created = await withTenant(deps.db, principal, async (tx) => {
      const referrer = await loadCustomer(tx, body.referrerCustomerId)
      const referred = body.referredCustomerId ? await loadCustomer(tx, body.referredCustomerId) : null
      if (referred && referred.id === referrer.id) {
        throw badRequest('A customer cannot refer themselves.', 'referredCustomerId')
      }
      const id = ulid()
      try {
        await tx.insert(referrals).values({
          id,
          orgId: principal.orgId,
          branchId: principal.branchId,
          code: randomCode('REF'),
          referrerCustomerId: referrer.id,
          referredCustomerId: referred?.id ?? null,
          referredName: referred?.name ?? body.referredName ?? '',
          referredPhone: referred?.phone ?? body.referredPhone ?? null,
          status: 'invited',
          notes: body.notes ?? null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
      } catch (error) {
        if (isUniqueViolation(error)) throw conflict('That customer has already been referred.')
        throw error
      }
      const [row] = await rows<ReferralRow>(tx, sql`${REFERRAL_SELECT(sql`and r.id = ${id}`)}`)
      if (!row) throw notFound('Referral')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'referral',
        entityId: id,
        after: { referrerCustomerId: referrer.id, referredCustomerId: referred?.id ?? null },
        ...metaOf(request),
      })
      return presentReferral(row)
    })
    reply.code(201)
    return created
  })

  app.post('/crm/referrals/:id/transition', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'e')
    const body = parse(referralTransition, request.body)
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      if (!ULID.test(id)) throw notFound('Referral')
      const [before] = await tx
        .select()
        .from(referrals)
        .where(and(eq(referrals.id, id), isNull(referrals.deletedAt)))
        .limit(1)
        .for('update')
      if (!before) throw notFound('Referral')
      const from = before.status as ReferralStatus
      if (!canReferralTransition(from, body.to)) {
        throw ruleViolated(`A ${from} referral cannot move to ${body.to}.`, 'to')
      }

      const set: Partial<typeof referrals.$inferInsert> = { status: body.to, updatedBy: principal.userId }
      if (body.to === 'converted') {
        let referredId = before.referredCustomerId
        if (body.referredCustomerId) {
          if (referredId && referredId !== body.referredCustomerId) {
            throw badRequest('This referral already names the customer it converted to.', 'referredCustomerId')
          }
          const referred = await loadCustomer(tx, body.referredCustomerId)
          referredId = referred.id
          set.referredName = referred.name
        }
        if (!referredId) {
          throw ruleViolated('Converting a referral needs the customer record the referred person became.', 'referredCustomerId')
        }
        if (referredId === before.referrerCustomerId) {
          throw badRequest('A customer cannot refer themselves.', 'referredCustomerId')
        }
        set.referredCustomerId = referredId
        set.convertedAt = sql`now()` as unknown as Date
      } else if (body.to === 'rewarded') {
        const reward = await readOrgDecision(tx, principal.orgId, 'crm.referralRewardHalalas')
        if (reward === null) {
          throw ruleViolated('No referral reward is configured, so a referral cannot be marked rewarded yet (D-144).', 'to')
        }
        set.rewardHalalas = reward as number
        set.rewardedAt = sql`now()` as unknown as Date
        set.rewardedBy = principal.userId
      } else if (body.to === 'cancelled') {
        set.cancelledAt = sql`now()` as unknown as Date
      }

      let after
      try {
        ;[after] = await tx
          .update(referrals)
          .set(set)
          .where(and(eq(referrals.id, before.id), eq(referrals.status, before.status)))
          .returning({ id: referrals.id })
      } catch (error) {
        if (isUniqueViolation(error)) throw conflict('That customer has already been referred by someone else.')
        throw error
      }
      if (!after) throw conflict('This referral changed since you loaded it.')
      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'referral',
        entityId: before.id,
        before: { status: before.status },
        after: { status: body.to },
        ...metaOf(request),
      })
      const [row] = await rows<ReferralRow>(tx, sql`${REFERRAL_SELECT(sql`and r.id = ${before.id}`)}`)
      return presentReferral(row!)
    })
  })
}

/* ============================================================= automation */

interface RuleRow {
  id: string
  code: string
  name: string
  trigger: string
  channel: string
  campaign_id: string | null
  campaign_name: string | null
  message: string
  status: string
  last_run_at: Date | string | null
  version: number
  created_at: Date | string
  delivered?: number
  queued?: number
  dispatched?: number
  failed?: number
}

function presentRule(row: RuleRow) {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    trigger: row.trigger,
    channel: row.channel,
    campaignId: row.campaign_id,
    campaignName: row.campaign_name,
    message: row.message,
    status: row.status,
    lastRunAt: iso(row.last_run_at),
    version: row.version,
    createdAt: iso(row.created_at),
    messages: {
      delivered: num(row.delivered),
      queued: num(row.queued),
      dispatched: num(row.dispatched),
      failed: num(row.failed),
    },
  }
}

const RULE_SELECT = (where: ReturnType<typeof sql>) => sql`
  select r.id, r.code, r.name, r.trigger, r.channel, r.campaign_id, c.name as campaign_name, r.message,
         r.status, r.last_run_at, r.version, r.created_at,
         coalesce(m.delivered, 0)::int as delivered, coalesce(m.queued, 0)::int as queued,
         coalesce(m.dispatched, 0)::int as dispatched, coalesce(m.failed, 0)::int as failed
    from ${marketingAutomationRules} r
    left join ${campaigns} c on c.id = r.campaign_id
    left join (select rule_id,
                      count(*) filter (where status = 'delivered') as delivered,
                      count(*) filter (where status = 'queued') as queued,
                      count(*) filter (where status = 'dispatched') as dispatched,
                      count(*) filter (where status = 'failed') as failed
                 from ${customerMessages} where rule_id is not null group by rule_id) m on m.rule_id = r.id
   where r.deleted_at is null ${where}`

/** The customers a rule's trigger selects today, each with the occurrence key
 *  that makes a second run a no-op for them. Returns null (and the decision)
 *  when the trigger's threshold is not configured. */
async function audienceFor(
  tx: Tx,
  orgId: string,
  trigger: string,
): Promise<{ decision: string; audience: { customerId: string; key: string }[] | null }> {
  if (trigger === 'service_due') {
    const interval = await readOrgDecision(tx, orgId, 'portal.serviceIntervalDays')
    if (interval === null) return { decision: 'D-050', audience: null }
    const found = await rows<{ customer_id: string; key: string }>(
      tx,
      sql`select v.customer_id,
                 'due:' || v.id || ':' || to_char(v.last_service_at::date + ${interval}::int, 'YYYY-MM-DD') as key
            from vehicles v
            join ${customers} c on c.id = v.customer_id and c.deleted_at is null
           where v.deleted_at is null and v.customer_id is not null and v.last_service_at is not null
             and v.last_service_at::date + ${interval}::int <= current_date`,
    )
    return { decision: 'D-050', audience: found.map((r) => ({ customerId: r.customer_id, key: r.key })) }
  }
  const lapseDays = await readOrgDecision(tx, orgId, 'crm.lapsedCustomerDays')
  if (lapseDays === null) return { decision: 'D-017', audience: null }
  /* The same definition Customer LTV Analysis uses: the customer's most
   * recent live invoice is older than the threshold. A customer with no
   * invoice at all has not lapsed — they never started. */
  const found = await rows<{ customer_id: string; key: string }>(
    tx,
    sql`select i.customer_id, 'lapsed:' || max((i.created_at at time zone 'UTC')::date)::text as key
          from ${invoices} i
          join ${customers} c on c.id = i.customer_id and c.deleted_at is null
         where i.deleted_at is null and i.status not in ('draft','cancelled') and i.customer_id is not null
         group by i.customer_id
        having max((i.created_at at time zone 'UTC')::date) < current_date - ${lapseDays}::int`,
  )
  return { decision: 'D-017', audience: found.map((r) => ({ customerId: r.customer_id, key: r.key })) }
}

function registerAutomationRoutes(app: FastifyInstance, deps: CrmChannelDeps): void {
  app.get('/crm/automation/rules', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const found = await rows<RuleRow>(tx, sql`${RULE_SELECT(sql``)} order by r.created_at desc, r.id desc limit 200`)
      const interval = await readOrgDecision(tx, principal.orgId, 'portal.serviceIntervalDays')
      const lapse = await readOrgDecision(tx, principal.orgId, 'crm.lapsedCustomerDays')
      /* Over every rule and every message, not the rows listed above. */
      const [totals] = await rows<{ rules: number; active: number; delivered: number; queued: number; dispatched: number; failed: number }>(
        tx,
        sql`select (select count(*)::int from ${marketingAutomationRules} where deleted_at is null) as rules,
                   (select count(*)::int from ${marketingAutomationRules} where deleted_at is null and status = 'active') as active,
                   count(*) filter (where status = 'delivered')::int as delivered,
                   count(*) filter (where status = 'queued')::int as queued,
                   count(*) filter (where status = 'dispatched')::int as dispatched,
                   count(*) filter (where status = 'failed')::int as failed
              from ${customerMessages} where deleted_at is null and rule_id is not null`,
      )
      return {
        totals: {
          rules: num(totals?.rules),
          active: num(totals?.active),
          delivered: num(totals?.delivered),
          queued: num(totals?.queued),
          dispatched: num(totals?.dispatched),
          failed: num(totals?.failed),
        },
        triggers: {
          service_due: setting('portal.serviceIntervalDays', 'D-050', interval as number | null),
          lapsed: setting('crm.lapsedCustomerDays', 'D-017', lapse as number | null),
        },
        /* Birthdays are not offered: no birth date is recorded for anyone. */
        birthdayTracked: false,
        transport: { name: deps.messaging.name, configured: deps.messaging.configured },
        rows: found.map(presentRule),
      }
    })
  })

  app.post('/crm/automation/rules', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'c')
    const body = parse(marketingAutomationRuleCreate, request.body)
    const created = await withTenant(deps.db, principal, async (tx) => {
      if (body.campaignId) {
        const [campaign] = await tx
          .select({ id: campaigns.id })
          .from(campaigns)
          .where(and(eq(campaigns.id, body.campaignId), isNull(campaigns.deletedAt)))
          .limit(1)
        if (!campaign) throw notFound('Campaign')
      }
      const id = ulid()
      await tx.insert(marketingAutomationRules).values({
        id,
        orgId: principal.orgId,
        branchId: null,
        code: randomCode('AUT'),
        name: body.name,
        trigger: body.trigger,
        channel: body.channel,
        campaignId: body.campaignId ?? null,
        message: body.message,
        status: 'draft',
        createdBy: principal.userId,
        updatedBy: principal.userId,
      })
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'automation_rule',
        entityId: id,
        after: { name: body.name, trigger: body.trigger, channel: body.channel },
        ...metaOf(request),
      })
      const [row] = await rows<RuleRow>(tx, sql`${RULE_SELECT(sql`and r.id = ${id}`)}`)
      return presentRule(row!)
    })
    reply.code(201)
    return created
  })

  app.post('/crm/automation/rules/:id/transition', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'e')
    const body = parse(marketingAutomationRuleTransition, request.body)
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadRule(tx, id)
      const from = before.status as MarketingAutomationRuleStatus
      if (!canMarketingAutomationRuleTransition(from, body.to)) {
        throw ruleViolated(`A ${from} rule cannot move to ${body.to}.`, 'to')
      }
      const [after] = await tx
        .update(marketingAutomationRules)
        .set({ status: body.to, updatedBy: principal.userId })
        .where(and(eq(marketingAutomationRules.id, before.id), eq(marketingAutomationRules.status, before.status)))
        .returning({ id: marketingAutomationRules.id })
      if (!after) throw conflict('This rule changed since you loaded it.')
      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'automation_rule',
        entityId: before.id,
        before: { status: before.status },
        after: { status: body.to },
        ...metaOf(request),
      })
      const [row] = await rows<RuleRow>(tx, sql`${RULE_SELECT(sql`and r.id = ${before.id}`)}`)
      return presentRule(row!)
    })
  })

  app.post('/crm/automation/rules/:id/run', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'e')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const rule = await loadRule(tx, id, true)
      if (rule.status !== 'active') throw ruleViolated('Only an active rule can run.', 'status')
      const { decision, audience } = await audienceFor(tx, principal.orgId, rule.trigger)
      if (audience === null) {
        throw ruleViolated(`This rule's trigger needs a threshold the organization has not configured (${decision}).`, 'trigger')
      }

      const inApp = rule.channel === 'in_app'
      let enqueued = 0
      for (const target of audience) {
        const inserted = await rows<{ id: string }>(
          tx,
          sql`insert into ${customerMessages}
                (id, org_id, branch_id, customer_id, rule_id, campaign_id, trigger_key, channel, body, status, created_by, updated_by)
              values (${ulid()}, ${principal.orgId}, null, ${target.customerId}, ${rule.id}, ${rule.campaignId},
                      ${target.key}, ${rule.channel}, ${rule.message}, ${inApp ? 'delivered' : 'queued'},
                      ${principal.userId}, ${principal.userId})
              on conflict (org_id, rule_id, customer_id, trigger_key) where rule_id is not null do nothing
              returning id`,
        )
        enqueued += inserted.length
      }

      /* Hand the rule's pending messages to the transport — this run's and
       * any an earlier run left queued. */
      let transport: {
        name: string
        state: 'not_needed' | 'nothing_pending' | 'dispatched' | 'unconfigured'
        mock?: boolean
        requires?: readonly string[]
        detail?: string
      } = { name: deps.messaging.name, state: inApp ? 'not_needed' : 'nothing_pending' }
      let dispatched = 0
      if (!inApp) {
        const [pending] = await rows<{ n: number }>(
          tx,
          sql`select count(*)::int as n from ${customerMessages} where rule_id = ${rule.id} and status = 'queued'`,
        )
        if (num(pending?.n) > 0) {
          try {
            const result = await deps.messaging.dispatch({
              campaignId: rule.campaignId ?? rule.id,
              campaignName: rule.name,
              channel: rule.channel as MessagingChannel,
            })
            const updated = await rows<{ id: string }>(
              tx,
              sql`update ${customerMessages}
                     set status = 'dispatched', dispatched_at = ${result.dispatchedAt}::timestamptz,
                         transport_mock = ${result.mock}, updated_by = ${principal.userId}
                   where rule_id = ${rule.id} and status = 'queued'
                  returning id`,
            )
            dispatched = updated.length
            transport = { name: deps.messaging.name, state: 'dispatched', mock: result.mock }
          } catch (error) {
            if (!(error instanceof MessagingUnavailable)) throw error
            /* Refused: the messages stay queued, and the caller is told why. */
            transport = { name: deps.messaging.name, state: 'unconfigured', requires: error.requires, detail: error.detail }
          }
        }
      }

      await tx
        .update(marketingAutomationRules)
        .set({ lastRunAt: sql`now()` as unknown as Date, updatedBy: principal.userId })
        .where(eq(marketingAutomationRules.id, rule.id))
      const [queuedRow] = await rows<{ n: number }>(
        tx,
        sql`select count(*)::int as n from ${customerMessages} where rule_id = ${rule.id} and status = 'queued'`,
      )
      await writeAudit(tx, {
        actor: principal,
        action: 'command',
        entity: 'automation_rule',
        entityId: rule.id,
        after: { command: 'run', matched: audience.length, enqueued, dispatched, transport: transport.state },
        ...metaOf(request),
      })
      return {
        ruleId: rule.id,
        decision,
        matched: audience.length,
        enqueued,
        alreadyMessaged: audience.length - enqueued,
        dispatched,
        stillQueued: num(queuedRow?.n),
        transport,
      }
    })
  })

  app.get<{ Querystring: { ruleId?: string } }>('/crm/automation/messages', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')
    const ruleId = typeof request.query.ruleId === 'string' && ULID.test(request.query.ruleId) ? request.query.ruleId : null
    return withTenant(deps.db, principal, async (tx) => {
      const found = await rows<{
        id: string
        customer_id: string
        customer_name: string | null
        rule_id: string | null
        rule_name: string | null
        channel: string
        body: string
        status: string
        dispatched_at: Date | string | null
        transport_mock: boolean | null
        created_at: Date | string
      }>(
        tx,
        sql`select m.id, m.customer_id, c.name as customer_name, m.rule_id, r.name as rule_name, m.channel, m.body,
                   m.status, m.dispatched_at, m.transport_mock, m.created_at
              from ${customerMessages} m
              left join ${customers} c on c.id = m.customer_id
              left join ${marketingAutomationRules} r on r.id = m.rule_id
             where m.deleted_at is null ${ruleId ? sql`and m.rule_id = ${ruleId}` : sql``}
             order by m.created_at desc, m.id desc
             limit 201`,
      )
      return {
        rows: found.slice(0, 200).map((m) => ({
          id: m.id,
          customerId: m.customer_id,
          customerName: m.customer_name,
          ruleId: m.rule_id,
          ruleName: m.rule_name,
          channel: m.channel,
          body: m.body,
          status: m.status,
          dispatchedAt: iso(m.dispatched_at),
          transportMock: m.transport_mock,
          createdAt: iso(m.created_at),
        })),
        truncated: found.length > 200,
      }
    })
  })
}

async function loadRule(tx: Tx, id: string, forUpdate = false) {
  if (!ULID.test(id)) throw notFound('Rule')
  const base = tx
    .select()
    .from(marketingAutomationRules)
    .where(and(eq(marketingAutomationRules.id, id), isNull(marketingAutomationRules.deletedAt)))
    .limit(1)
  const [row] = forUpdate ? await base.for('update') : await base
  if (!row) throw notFound('Rule')
  return row
}

/* ==================================================================== chat */

function registerChatRoutes(app: FastifyInstance, deps: CrmChannelDeps): void {
  /* One row per customer conversation: the latest message, how many there
   * are, and whether the customer is waiting on a reply (their message is the
   * last one). Aggregated here rather than grouped from a page of messages in
   * the browser, so an old thread is not lost off the end of a page. */
  app.get('/crm/portal-messages/threads', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const found = await rows<{
        customer_id: string
        customer_name: string | null
        messages: number
        last_at: Date | string
        last_author_kind: string
        last_body: string
      }>(
        tx,
        sql`select t.customer_id, c.name as customer_name, t.messages, t.last_at, l.author_kind as last_author_kind,
                   l.body as last_body
              from (select customer_id, count(*)::int as messages, max(created_at) as last_at
                      from ${portalMessages} where deleted_at is null group by customer_id) t
              join lateral (select author_kind, body from ${portalMessages} m
                             where m.customer_id = t.customer_id and m.deleted_at is null
                             order by m.created_at desc, m.id desc limit 1) l on true
              left join ${customers} c on c.id = t.customer_id
             order by t.last_at desc
             limit 201`,
      )
      return {
        rows: found.slice(0, 200).map((r) => ({
          customerId: r.customer_id,
          customerName: r.customer_name,
          messages: num(r.messages),
          lastAt: iso(r.last_at),
          lastAuthorKind: r.last_author_kind,
          lastBody: r.last_body.slice(0, 160),
          awaitingReply: r.last_author_kind === 'customer',
        })),
        truncated: found.length > 200,
        awaitingReply: found.filter((r) => r.last_author_kind === 'customer').length,
      }
    })
  })
}

/* ============================================================ call centre */

interface CallRow {
  id: string
  code: string
  customer_id: string | null
  customer_name: string | null
  caller_name: string
  phone: string | null
  direction: string
  outcome: string
  subject: string
  notes: string | null
  called_at: Date | string
  duration_seconds: number | null
  follow_up_task_id: string | null
  follow_up_due: string | null
  follow_up_status: string | null
  support_ticket_id: string | null
  agent_name: string
}

function presentCall(row: CallRow) {
  return {
    id: row.id,
    code: row.code,
    customerId: row.customer_id,
    customerName: row.customer_name,
    callerName: row.caller_name,
    phone: row.phone,
    direction: row.direction,
    outcome: row.outcome,
    subject: row.subject,
    notes: row.notes,
    calledAt: iso(row.called_at),
    durationSeconds: row.duration_seconds == null ? null : num(row.duration_seconds),
    followUpTaskId: row.follow_up_task_id,
    followUpDue: row.follow_up_due,
    followUpStatus: row.follow_up_status,
    supportTicketId: row.support_ticket_id,
    agentName: row.agent_name,
  }
}

const CALL_SELECT = (where: ReturnType<typeof sql>) => sql`
  select l.id, l.code, l.customer_id, c.name as customer_name, l.caller_name, l.phone, l.direction, l.outcome,
         l.subject, l.notes, l.called_at, l.duration_seconds, l.follow_up_task_id,
         to_char(t.due_date, 'YYYY-MM-DD') as follow_up_due, t.status as follow_up_status,
         l.support_ticket_id, l.agent_name
    from ${callLogs} l
    left join ${customers} c on c.id = l.customer_id
    left join ${crmTasks} t on t.id = l.follow_up_task_id
   where l.deleted_at is null ${where}`

const callFilters = z.object({
  direction: z.enum(['inbound', 'outbound']).optional(),
  outcome: z.enum(['resolved', 'follow_up', 'booked', 'no_answer', 'voicemail', 'wrong_number']).optional(),
  since: z.string().datetime({ offset: true }).optional(),
  until: z.string().datetime({ offset: true }).optional(),
  search: z.string().trim().max(100).optional(),
})

function filterSql(f: z.infer<typeof callFilters>) {
  return sql`${f.direction ? sql`and l.direction = ${f.direction}` : sql``}
             ${f.outcome ? sql`and l.outcome = ${f.outcome}` : sql``}
             ${f.since ? sql`and l.called_at >= ${f.since}::timestamptz` : sql``}
             ${f.until ? sql`and l.called_at < ${f.until}::timestamptz` : sql``}
             ${f.search ? sql`and (l.caller_name ilike ${`%${f.search}%`} or l.phone ilike ${`%${f.search}%`} or l.subject ilike ${`%${f.search}%`} or l.code ilike ${`%${f.search}%`})` : sql``}`
}

function registerCallRoutes(app: FastifyInstance, deps: CrmChannelDeps): void {
  app.get('/callcenter/calls', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'callcenter', 'v')
    const filters = parse(callFilters, request.query)
    return withTenant(deps.db, principal, async (tx) => {
      const found = await rows<CallRow>(
        tx,
        sql`${CALL_SELECT(filterSql(filters))} order by l.called_at desc, l.id desc limit 201`,
      )
      return { rows: found.slice(0, 200).map(presentCall), truncated: found.length > 200 }
    })
  })

  /* Aggregated over every matching call, not over the page the list returns.
   * Average duration is over the calls whose duration the agent recorded —
   * the count of those is returned beside it, and the division happens once. */
  app.get('/callcenter/calls/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'callcenter', 'v')
    const filters = parse(callFilters, request.query)
    return withTenant(deps.db, principal, async (tx) => {
      const [totals] = await rows<{
        total: number
        inbound: number
        outbound: number
        timed: number
        seconds: string | number
        follow_ups_open: number
      }>(
        tx,
        sql`select count(*)::int as total,
                   count(*) filter (where l.direction = 'inbound')::int as inbound,
                   count(*) filter (where l.direction = 'outbound')::int as outbound,
                   count(l.duration_seconds)::int as timed,
                   coalesce(sum(l.duration_seconds), 0)::bigint as seconds,
                   count(*) filter (where t.id is not null and t.status <> 'done')::int as follow_ups_open
              from ${callLogs} l
              left join ${crmTasks} t on t.id = l.follow_up_task_id
             where l.deleted_at is null ${filterSql(filters)}`,
      )
      const byOutcome = await rows<{ outcome: string; n: number }>(
        tx,
        sql`select l.outcome, count(*)::int as n from ${callLogs} l
             where l.deleted_at is null ${filterSql(filters)} group by l.outcome order by 2 desc`,
      )
      const timed = num(totals?.timed)
      const seconds = num(totals?.seconds)
      return {
        total: num(totals?.total),
        inbound: num(totals?.inbound),
        outbound: num(totals?.outbound),
        timedCalls: timed,
        averageDurationSeconds: timed === 0 ? null : Math.round(seconds / timed),
        followUpsOpen: num(totals?.follow_ups_open),
        byOutcome: byOutcome.map((o) => ({ outcome: o.outcome, calls: num(o.n) })),
        /* Nothing here comes from a phone system: queue length, wait time,
         * abandonment and recordings would need one. */
        telephonyIntegrated: false,
      }
    })
  })

  app.post('/callcenter/calls', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'callcenter', 'c')
    const body = parse(callLogCreate, request.body)
    /* A follow-up is a CRM task, so opening one needs that grant as well. */
    if (body.followUpDate) requirePermission(principal, 'crm', 'c')
    const created = await withTenant(deps.db, principal, async (tx) => {
      const customer = body.customerId ? await loadCustomer(tx, body.customerId) : null
      if (body.supportTicketId) {
        const [ticket] = await tx
          .select({ id: supportTickets.id })
          .from(supportTickets)
          .where(and(eq(supportTickets.id, body.supportTicketId), isNull(supportTickets.deletedAt)))
          .limit(1)
        if (!ticket) throw notFound('Support ticket')
      }
      const code = randomCode('CALL')
      const callerName = body.callerName ?? customer?.name ?? ''
      let followUpTaskId: string | null = null
      if (body.followUpDate) {
        followUpTaskId = ulid()
        await tx.insert(crmTasks).values({
          id: followUpTaskId,
          orgId: principal.orgId,
          branchId: principal.branchId,
          title: `Call back ${callerName} (${code}): ${body.subject}`.slice(0, 300),
          assignedTo: principal.name ?? null,
          dueDate: body.followUpDate,
          priority: 'medium',
          status: 'todo',
          type: 'call',
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
      }
      const id = ulid()
      await tx.insert(callLogs).values({
        id,
        orgId: principal.orgId,
        branchId: principal.branchId,
        code,
        customerId: customer?.id ?? null,
        callerName,
        phone: body.phone ?? customer?.phone ?? null,
        direction: body.direction,
        outcome: body.outcome,
        subject: body.subject,
        notes: body.notes ?? null,
        calledAt: body.calledAt ? new Date(body.calledAt) : (sql`now()` as unknown as Date),
        durationSeconds: body.durationSeconds ?? null,
        followUpTaskId,
        supportTicketId: body.supportTicketId ?? null,
        agentUserId: principal.userId,
        agentName: principal.name ?? principal.role,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      })
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'call_log',
        entityId: id,
        after: { code, customerId: customer?.id ?? null, direction: body.direction, outcome: body.outcome, followUpTaskId },
        ...metaOf(request),
      })
      const [row] = await rows<CallRow>(tx, sql`${CALL_SELECT(sql`and l.id = ${id}`)}`)
      return presentCall(row!)
    })
    reply.code(201)
    return created
  })
}

export function registerCrmChannelRoutes(app: FastifyInstance, deps: CrmChannelDeps): void {
  registerLoyaltyRoutes(app, deps)
  registerReferralRoutes(app, deps)
  registerAutomationRoutes(app, deps)
  registerChatRoutes(app, deps)
  registerCallRoutes(app, deps)
}

