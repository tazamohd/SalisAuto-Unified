/** Shared pieces of the fleet payer flow (C5): the bilingual refusals, the
 *  caller's fleet, the fleet's partner, the pickup code and the "fleet
 *  notified" log. No billing import here: the payer strategy imports this
 *  module and billing imports the strategy registry. */
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { FLEET_FLOW_MESSAGES, type ErrorCode, type FleetFlowMessageKey } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import { customers, fleetEvents, fleets, invoices, partners } from '../../db/schema'
import { applyTenantContext, systemPrincipal, type Principal, type Tx } from '../../db/tenant'
import { ApiError, notFound } from '../../http/errors'
import type { RequestMeta } from '../../http/context'

export type FleetRow = typeof fleets.$inferSelect

/** The only invoices a payer (fleet or insurer) ever sees: ZATCA cleared or
 *  reported. Drafts, pending, sending and rejected stay inside the garage. */
export const payerVisibleInvoice = () => inArray(invoices.zatcaStatus, ['cleared', 'reported'])

/** A fleet refusal: the named message in both languages. */
export function fleetError(code: ErrorCode, key: FleetFlowMessageKey, field?: string): ApiError {
  const m = FLEET_FLOW_MESSAGES[key]
  return new ApiError(code, m.en, { field, messages: { en: m.en, ar: m.ar } })
}

/** A bilingual refusal with words of its own. */
export function refusal(code: ErrorCode, en: string, ar: string, field?: string): ApiError {
  return new ApiError(code, en, { field, messages: { en, ar } })
}

/** Runs `fn` under the system's context and restores the caller's after.
 *  Only for a caller the route has already bound to its own fleet or insurer:
 *  every read under it filters to that binding. */
export async function asSystem<T>(tx: Tx, principal: Principal, fn: () => Promise<T>): Promise<T> {
  await applyTenantContext(tx, systemPrincipal(principal.orgId, principal.userId))
  try {
    return await fn()
  } finally {
    await applyTenantContext(tx, principal)
  }
}

/** The fleet the signed-in fleet manager manages, read through `app_fleet()`
 *  under their own context (0164). Staff previewing the portal, or an account
 *  that manages no fleet, are refused. */
export async function callerFleet(tx: Tx, principal: Principal): Promise<FleetRow> {
  if (principal.scope !== 'self') {
    throw refusal(
      'forbidden',
      `This is the fleet manager's own portal. The ${principal.role} role manages no fleet, so it has no rows of its own here.`,
      'هذه بوابة مدير الأسطول الخاصة، وهذا الدور لا يدير أي أسطول.',
    )
  }
  const [own] = (await tx.execute(sql`select app_fleet() as fleet_id`)) as unknown as Array<{ fleet_id: string | null }>
  const fleetId = own?.fleet_id ?? null
  if (!fleetId) throw refusal('forbidden', 'This account is not a fleet portal manager.', 'هذا الحساب ليس مدير بوابة أسطول.')
  const fleet = await asSystem(tx, principal, () => loadFleet(tx, fleetId))
  return fleet
}

export async function loadFleet(tx: Tx, id: string, forUpdate = false): Promise<FleetRow> {
  const q = tx.select().from(fleets).where(and(eq(fleets.id, id), isNull(fleets.deletedAt))).limit(1)
  const [row] = forUpdate ? await q.for('update') : await q
  if (!row) throw notFound('Fleet')
  return row
}

/** The fleet a payer partner stands for, or null. */
export async function fleetOfPartner(tx: Tx, partnerId: string | null): Promise<FleetRow | null> {
  if (!partnerId) return null
  const [row] = await tx.select().from(fleets).where(and(eq(fleets.partnerId, partnerId), isNull(fleets.deletedAt))).limit(1)
  return row ?? null
}

/** The partner the fleet is billed as. Linked on first use: the fleet's own
 *  billing customer (its name and contact phone, `type = 'fleet'`, on the
 *  fleet), whose partner row the 0151 sync trigger writes. A fleet with no
 *  contact phone cannot be linked, and says so. */
export async function ensureFleetPartner(tx: Tx, principal: Principal, fleet: FleetRow, meta: Partial<RequestMeta> = {}): Promise<string> {
  if (fleet.partnerId) return fleet.partnerId
  const locked = await loadFleet(tx, fleet.id, true)
  if (locked.partnerId) return locked.partnerId
  if (!locked.contactPhone) {
    throw refusal(
      'rule_violated',
      `Fleet ${locked.name} has no contact phone, so it cannot be set up as a billing account. Add the fleet's contact phone first.`,
      `لا يوجد رقم تواصل للأسطول ${locked.name}، فلا يمكن إعداده كحساب فوترة. أضف رقم التواصل أولًا.`,
      'contactPhone',
    )
  }
  const [existing] = await tx
    .select({ id: customers.id, fleetId: customers.fleetId })
    .from(customers)
    .where(and(eq(customers.phone, locked.contactPhone), isNull(customers.deletedAt)))
    .limit(1)
  let customerId: string
  if (existing) {
    if (existing.fleetId !== locked.id) {
      throw refusal(
        'conflict',
        `The fleet's contact phone belongs to a customer outside fleet ${locked.name}; change the fleet's contact phone.`,
        `رقم تواصل الأسطول يخص عميلًا خارج الأسطول ${locked.name}؛ غيّر رقم التواصل.`,
        'contactPhone',
      )
    }
    customerId = existing.id
  } else {
    customerId = ulid()
    await tx.insert(customers).values({
      id: customerId,
      orgId: locked.orgId,
      branchId: null,
      name: locked.name,
      phone: locked.contactPhone,
      email: locked.contactEmail ?? null,
      type: 'fleet',
      fleetId: locked.id,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
  }
  const [partner] = await tx
    .select({ id: partners.id })
    .from(partners)
    .where(and(eq(partners.customerId, customerId), isNull(partners.deletedAt)))
    .limit(1)
  if (!partner) throw notFound('Fleet partner')
  await tx
    .update(partners)
    .set({ isCompany: true, customerKind: 'fleet', updatedBy: principal.userId })
    .where(eq(partners.id, partner.id))
  await tx.update(fleets).set({ partnerId: partner.id, updatedBy: principal.userId }).where(eq(fleets.id, locked.id))
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'fleet',
    entityId: locked.id,
    before: { partnerId: null },
    after: { kind: 'fleet_partner_linked', partnerId: partner.id, customerId },
    ...meta,
  })
  return partner.id
}

/* ── the pickup code (#15) ── */

/** `scrypt$<salt>$<hash>`; the code itself is never stored or returned. */
/** The one normal form of a pickup code, applied at hash and at compare. */
export const normalPickupCode = (code: string): string => code.trim()

/** Wrong codes on one card before the desk is locked out. */
export const PICKUP_CODE_MAX_WRONG = 5

export function hashPickupCode(code: string): string {
  const salt = randomBytes(16)
  return `scrypt$${salt.toString('hex')}$${scryptSync(normalPickupCode(code), salt, 32).toString('hex')}`
}

export function pickupCodeMatches(stored: string, code: string): boolean {
  const [scheme, saltHex, hashHex] = stored.split('$')
  if (scheme !== 'scrypt' || !saltHex || !hashHex) return false
  const expected = Buffer.from(hashHex, 'hex')
  const actual = scryptSync(normalPickupCode(code), Buffer.from(saltHex, 'hex'), expected.length)
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}

/* ── what the fleet was told ── */

export type FleetEventKind = 'walk_in_arrived' | 'pickup_code_wrong' | 'supplement_reminder' | 'released' | 'statement_issued'

export async function notifyFleet(
  tx: Tx,
  principal: Principal,
  input: { fleetId: string; jobCardId: string | null; branchId: string | null; kind: FleetEventKind; en: string; ar: string },
): Promise<void> {
  await tx.insert(fleetEvents).values({
    id: ulid(),
    orgId: principal.orgId,
    branchId: input.branchId,
    fleetId: input.fleetId,
    jobCardId: input.jobCardId,
    kind: input.kind,
    messageEn: input.en,
    messageAr: input.ar,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
}

export const today = () => new Date().toISOString().slice(0, 10)
export const iso = (d: Date | string | null | undefined): string | null => (d ? new Date(d).toISOString() : null)
