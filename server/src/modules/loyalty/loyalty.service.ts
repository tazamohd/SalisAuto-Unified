/** Loyalty (BLK-013 wave 2, pack AG): the rules of the points ledger and the
 *  use cases behind the program settings, the staff ledger screens and the
 *  customer's own read.
 *
 *  The ledger is the balance: every figure here is summed from the entries on
 *  each read. Every write locks the customer, sums, checks, then inserts, and
 *  the database's insert guard repeats the check under the same lock;
 *  `ledgerError` translates that guard's answer for a write that raced past
 *  the check here. Queries live in `loyalty.repository.ts`; the grants
 *  (`crm`, `settings:e`, `portalcustomer:v`) are checked by the route.
 *
 *  `loadCustomer` and `appendEntry` are shared with the referral and chat
 *  routes: a referral reward is an ordinary ledger write.
 */
import { ulid } from 'ulid'
import {
  pointsForSpend,
  tierFor,
  type LoyaltyEntryCreate,
  type LoyaltyReversalCreate,
  type LoyaltySettingsUpdate,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import { driverErrorOf, type DriverError } from '../../db/driver-error'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { ApiError, conflict, notFound, ruleViolated } from '../../http/errors'
import * as repo from './loyalty.repository'
import type { EntryRow } from './loyalty.repository'

export type { EntryRow } from './loyalty.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** The newest entries a ledger read returns. The balance and lifetime are
 *  computed over every entry regardless; this caps only the listed history,
 *  and `entryCount` says how many exist. */
const LEDGER_PAGE = 500
const MEMBERS_PAGE = 200

/** The driver returns bigint sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

function iso(value: Date | string | null | undefined): string | null {
  if (!value) return null
  return new Date(value).toISOString()
}

export interface TierView {
  id: string
  name: string
  minLifetimePoints: number
}

export async function readTiers(tx: Tx): Promise<TierView[]> {
  return repo.listTiers(tx)
}

async function readSettings(tx: Tx) {
  return (await repo.findSettings(tx)) ?? null
}

function constraintOf(driver: DriverError): string {
  return driver.constraint_name ?? driver.constraint ?? ''
}

/** Translates the ledger's own database guards into the answers this service
 *  gives when it catches the same case first. The service checks under the
 *  customer lock before inserting; these only fire for a write that raced
 *  past that check, and they answer the same thing rather than a 500. */
export function ledgerError(error: unknown): unknown {
  if (error instanceof ApiError) return error
  const driver = driverErrorOf(error)
  if (!driver) return error
  const name = constraintOf(driver)
  if (driver.code === '23514' && name === 'loyalty_entries_balance_non_negative') {
    return conflict('That would leave the customer with a negative points balance.')
  }
  if (driver.code === '23514' && name === 'loyalty_entries_reversal_of_reversal') {
    return conflict('A reversal cannot itself be reversed.')
  }
  if (driver.code === '23505' && name === 'loyalty_entries_reverses_idx') {
    return conflict('That entry has already been reversed.')
  }
  if (driver.code === '23505' && name === 'loyalty_entries_org_invoice_idx') {
    return conflict('That invoice has already earned points.')
  }
  return error
}

/** The customer row, under the caller's RLS — so a customer in another tenant
 *  or another branch is the same 404 as one that never existed. `forUpdate`
 *  takes the lock every ledger write for this customer serializes on. */
export async function loadCustomer(tx: Tx, id: string, options: { forUpdate?: boolean } = {}) {
  const row = await repo.findCustomer(tx, id, options)
  if (!row) throw notFound('Customer')
  return row
}

/** Balance and lifetime points for one customer, over every entry. Lifetime is
 *  earns net of the reversals of earns — what the customer has genuinely
 *  earned, which is what a tier rewards. */
export async function ledgerTotals(tx: Tx, customerId: string): Promise<{ balance: number; lifetime: number; entries: number }> {
  const totals = await repo.ledgerTotals(tx, customerId)
  return { balance: num(totals?.balance), lifetime: num(totals?.lifetime), entries: num(totals?.entries) }
}

export interface PresentedEntry {
  id: string
  kind: string
  points: number
  source: string
  spendHalalas: number | null
  invoiceId: string | null
  invoiceCode: string | null
  reversesEntryId: string | null
  reversedByEntryId: string | null
  note: string | null
  createdAt: string
  createdBy: string | null
}

async function listEntries(tx: Tx, customerId: string): Promise<PresentedEntry[]> {
  const found = await repo.listEntries(tx, customerId, LEDGER_PAGE)
  return found.map((row) => ({
    id: row.id,
    kind: row.kind,
    points: num(row.points),
    source: row.source,
    spendHalalas: row.spend_halalas == null ? null : num(row.spend_halalas),
    invoiceId: row.invoice_id,
    invoiceCode: row.invoice_code,
    reversesEntryId: row.reverses_entry_id,
    reversedByEntryId: row.reversed_by,
    note: row.note,
    createdAt: iso(row.created_at) ?? '',
    createdBy: row.created_by,
  }))
}

function tierView(lifetime: number, tiers: readonly TierView[]) {
  const tier = tierFor(lifetime, tiers)
  const next = tiers.find((candidate) => candidate.minLifetimePoints > lifetime) ?? null
  return {
    tier: tier ? { name: tier.name, minLifetimePoints: tier.minLifetimePoints } : null,
    nextTier: next ? { name: next.name, minLifetimePoints: next.minLifetimePoints, pointsToGo: next.minLifetimePoints - lifetime } : null,
  }
}

/** Refuses an entry that would take the balance below zero. Called under the
 *  customer lock, so the balance it reads cannot move before the insert. */
function assertAffordable(balance: number, delta: number): void {
  if (delta < 0 && balance + delta < 0) {
    throw conflict(
      `That would leave the customer with a negative points balance: the balance is ${balance} and this entry is ${delta}.`,
    )
  }
}

async function insertEntry(tx: Tx, values: Parameters<typeof repo.insertEntry>[1]): Promise<EntryRow> {
  try {
    const row = await repo.insertEntry(tx, values)
    if (!row) throw notFound('Loyalty entry')
    return row
  } catch (error) {
    throw ledgerError(error)
  }
}

/** Appends one entry for a customer, the path every ledger write in this pack
 *  takes (the referral reward included): lock the customer, check the
 *  balance, insert, audit. Returns the entry and the balance after it. */
export async function appendEntry(
  tx: Tx,
  input: {
    principal: Principal
    customerId: string
    kind: 'earn' | 'redeem' | 'reversal' | 'adjust'
    points: number
    source: 'invoice' | 'referral' | 'staff'
    spendHalalas?: number | null
    invoiceId?: string | null
    reversesEntryId?: string | null
    note?: string | null
    meta?: AuditMeta
  },
): Promise<{ entry: EntryRow; balance: number }> {
  const customer = await loadCustomer(tx, input.customerId, { forUpdate: true })
  const before = await ledgerTotals(tx, customer.id)
  assertAffordable(before.balance, input.points)

  const entry = await insertEntry(tx, {
    id: ulid(),
    orgId: input.principal.orgId,
    /* The guard trigger overwrites this with the customer's branch anyway;
     * set here too so the row says the same thing before and after it. */
    branchId: customer.branchId,
    customerId: customer.id,
    kind: input.kind,
    points: input.points,
    source: input.source,
    spendHalalas: input.spendHalalas ?? null,
    invoiceId: input.invoiceId ?? null,
    reversesEntryId: input.reversesEntryId ?? null,
    note: input.note ?? null,
    createdBy: input.principal.userId,
    updatedBy: input.principal.userId,
  })

  await writeAudit(tx, {
    actor: input.principal,
    action: 'create',
    entity: 'loyalty_entry',
    entityId: entry.id,
    after: entry,
    reason: input.note ?? null,
    ...input.meta,
  })
  return { entry, balance: before.balance + input.points }
}

/* ───────────────────────────────────────────────────────────── settings */

export async function settings(tx: Tx) {
  const current = await readSettings(tx)
  return {
    configured: current !== null,
    earnHalalasPerPoint: current?.earnHalalasPerPoint ?? null,
    tiers: await readTiers(tx),
    updatedAt: iso(current?.updatedAt),
  }
}

export async function updateSettings(tx: Tx, principal: Principal, input: LoyaltySettingsUpdate, meta: AuditMeta = {}) {
  const before = await readSettings(tx)
  const beforeTiers = await readTiers(tx)
  if (before) {
    await repo.updateSettingsRate(tx, before.id, input.earnHalalasPerPoint, principal.userId)
  } else {
    await repo.insertSettings(tx, {
      id: ulid(),
      orgId: principal.orgId,
      earnHalalasPerPoint: input.earnHalalasPerPoint,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
  }
  /* The tier list is replaced whole: a tier is a threshold and a name,
   * with nothing hanging off it — a customer's tier is computed from
   * their lifetime points on every read, never stored against a tier. */
  await repo.deleteOrgTiers(tx, principal.orgId)
  if (input.tiers.length) {
    await repo.insertTiers(
      tx,
      input.tiers.map((tier) => ({
        id: ulid(),
        orgId: principal.orgId,
        name: tier.name,
        minLifetimePoints: tier.minLifetimePoints,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      })),
    )
  }
  const after = await readSettings(tx)
  const tiers = await readTiers(tx)
  await writeAudit(tx, {
    actor: principal,
    action: before ? 'update' : 'create',
    entity: 'loyalty_settings',
    entityId: after?.id ?? null,
    before: before ? { earnHalalasPerPoint: before.earnHalalasPerPoint, tiers: beforeTiers } : null,
    after: { earnHalalasPerPoint: input.earnHalalasPerPoint, tiers },
    ...meta,
  })
  return {
    configured: true,
    earnHalalasPerPoint: after?.earnHalalasPerPoint ?? input.earnHalalasPerPoint,
    tiers,
    updatedAt: iso(after?.updatedAt),
  }
}

/* ────────────────────────────────────────────────────────────── summary */

/** Program-wide totals over every entry (§A10): the members list caps at
 *  200, so tiles counted from it would be a page wearing the program's
 *  label. */
export async function summary(tx: Tx) {
  const totals = await repo.programTotals(tx)
  return {
    members: num(totals?.members),
    entries: num(totals?.entries),
    outstandingPoints: num(totals?.outstanding),
    earnedPoints: num(totals?.earned),
    redeemedPoints: num(totals?.redeemed),
    reversals: num(totals?.reversals),
    adjustedPoints: num(totals?.adjusted),
    /* Nothing records an expiry policy, so no "expiring soon" figure
     * exists to report — named rather than shown as zero. */
    expiryTracked: false,
  }
}

/* ────────────────────────────────────────────────────────────── members */

/** `q` is the trimmed search text, matched against name and phone. */
export async function members(tx: Tx, q: string) {
  const tiers = await readTiers(tx)
  const count = await repo.countMembers(tx, q)
  const found = await repo.listMembers(tx, q, MEMBERS_PAGE)
  return {
    total: num(count?.members),
    limit: MEMBERS_PAGE,
    rows: found.map((row) => {
      const lifetime = num(row.lifetime)
      return {
        customerId: row.id,
        name: row.name,
        phone: row.phone,
        balance: num(row.balance),
        lifetime,
        entries: num(row.entries),
        tier: tierFor(lifetime, tiers)?.name ?? null,
        lastEntryAt: iso(row.last_entry_at),
      }
    }),
  }
}

/* ─────────────────────────────────────────────── one customer's ledger */

export async function customerLedger(tx: Tx, customerId: string) {
  const customer = await loadCustomer(tx, customerId)
  const totals = await ledgerTotals(tx, customer.id)
  const tiers = await readTiers(tx)
  const current = await readSettings(tx)
  /* The customer's invoices that could still earn: issued, with cleared
   * payments, and not yet earned on. The points are what the server would
   * compute right now — the screen offers these instead of asking anyone
   * to type an invoice id or a spend. */
  const earnable = await repo.listEarnableInvoices(tx, customer.id)
  return {
    customer: { id: customer.id, name: customer.name, phone: customer.phone },
    balance: totals.balance,
    lifetime: totals.lifetime,
    entryCount: totals.entries,
    ...tierView(totals.lifetime, tiers),
    entries: await listEntries(tx, customer.id),
    earnableInvoices: earnable.map((row) => ({
      id: row.id,
      code: row.code,
      status: row.status,
      paidHalalas: num(row.paid_halalas),
      points: current ? pointsForSpend(num(row.paid_halalas), current.earnHalalasPerPoint) : null,
    })),
  }
}

/* ─────────────────────────────────────────────────── earn/redeem/adjust */

export async function createEntry(
  tx: Tx,
  principal: Principal,
  customerId: string,
  input: LoyaltyEntryCreate,
  meta: AuditMeta = {},
): Promise<{ entry: EntryRow; balance: number }> {
  if (input.kind === 'earn') {
    const current = await readSettings(tx)
    if (!current) {
      throw ruleViolated('No loyalty program is configured: set an earn rate before points can be earned.')
    }
    /* Lock the customer before looking at the invoice, so a second earn
     * for the same invoice waits here and then meets the one-earn check. */
    const customer = await loadCustomer(tx, customerId, { forUpdate: true })
    const invoice = await repo.findInvoice(tx, input.invoiceId)
    if (!invoice) throw notFound('Invoice')
    if (invoice.customerId !== customer.id) {
      throw ruleViolated('That invoice belongs to a different customer.', 'invoiceId')
    }
    if (invoice.status === 'draft' || invoice.status === 'cancelled') {
      throw ruleViolated(`A ${invoice.status} invoice earns no points.`, 'invoiceId')
    }
    const already = await repo.findEarnForInvoice(tx, invoice.id)
    if (already) throw conflict('That invoice has already earned points.')
    const spend = invoice.paidHalalas
    const earned = pointsForSpend(spend, current.earnHalalasPerPoint)
    if (earned <= 0) {
      throw ruleViolated('The paid amount on that invoice earns no points at the current rate.', 'invoiceId')
    }
    return appendEntry(tx, {
      principal,
      customerId: customer.id,
      kind: 'earn',
      points: earned,
      source: 'invoice',
      spendHalalas: spend,
      invoiceId: invoice.id,
      note: input.note ?? null,
      meta,
    })
  }
  if (input.kind === 'redeem') {
    return appendEntry(tx, {
      principal,
      customerId,
      kind: 'redeem',
      points: -input.points,
      source: 'staff',
      note: input.note ?? null,
      meta,
    })
  }
  return appendEntry(tx, {
    principal,
    customerId,
    kind: 'adjust',
    points: input.points,
    source: 'staff',
    note: input.note,
    meta,
  })
}

/* ───────────────────────────────────────────────────────────── reversal */

export async function reverseEntry(
  tx: Tx,
  principal: Principal,
  entryId: string,
  input: LoyaltyReversalCreate,
  meta: AuditMeta = {},
): Promise<{ entry: EntryRow; balance: number }> {
  const original = await repo.findEntry(tx, entryId)
  if (!original) throw notFound('Loyalty entry')
  if (original.kind === 'reversal') throw conflict('A reversal cannot itself be reversed.')
  /* Lock first, then look for an existing reversal: a second reversal
   * racing this one waits on the lock and then finds this one. */
  await loadCustomer(tx, original.customerId, { forUpdate: true })
  const existing = await repo.findReversalOf(tx, original.id)
  if (existing) throw conflict('That entry has already been reversed.')
  return appendEntry(tx, {
    principal,
    customerId: original.customerId,
    kind: 'reversal',
    points: -original.points,
    source: 'staff',
    reversesEntryId: original.id,
    note: input.note ?? `Reverses ${original.kind} ${original.id}`,
    meta,
  })
}

/* ────────────────────────────────────────────── the customer's own ledger */

export async function portalLedger(tx: Tx, principal: Principal) {
  /* RLS answers "which customer": under `self`, `customers` narrows to
   * `id = app_customer()` and `loyalty_entries` to
   * `customer_id = app_customer()`. A login with no customer link sees
   * no customer row, and gets the same 404 as anyone else with nothing. */
  if (!principal.customerId) throw notFound('Loyalty account')
  const customer = await loadCustomer(tx, principal.customerId).catch(() => {
    throw notFound('Loyalty account')
  })
  const totals = await ledgerTotals(tx, customer.id)
  const tiers = await readTiers(tx)
  return {
    balance: totals.balance,
    lifetime: totals.lifetime,
    entryCount: totals.entries,
    ...tierView(totals.lifetime, tiers),
    entries: await listEntries(tx, customer.id),
  }
}
