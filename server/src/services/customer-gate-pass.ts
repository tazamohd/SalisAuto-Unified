/** The customer's view of a job card's gate pass — one read, one meaning.
 *
 *  Two endpoints show a customer the same pass: the portal's
 *  `GET /portal/customer/job-cards/:id/gate-pass` and the pickup block of
 *  `GET /customer-app/work`. Both go through this module, so "which pass is the
 *  latest", "is it issued, used or expired" and "is the code withheld for
 *  payment" (D-221) are each decided in exactly one place:
 *
 *  - the latest pass is the newest by `created_at`, then `id`, spent or not;
 *  - a pass is `used` once scanned, else `expired` when `expires_at` has
 *    passed, else `issued`;
 *  - with no pass, the card is *awaiting payment* when the garage's D-221
 *    switch is on and `jobInvoiceSettlement` (the same count the invoiced /
 *    closed gates and the issuing route use) finds an issued invoice that is
 *    not paid in full; otherwise it is awaiting the workshop.
 *
 *  Callers run inside `withTenant`; RLS (`r_self`) decides which cards and
 *  passes a customer sees. Nothing here widens that. */
import { and, desc, inArray, isNull } from 'drizzle-orm'
import type { CustomerGatePass, CustomerWorkPickup } from '@salis/contract'
import { GATE_PASS_PAYMENT_DECISION } from '@salis/contract/rules'
import { gatePasses } from '../db/schema'
import type { Tx } from '../db/tenant'
import { readOrgDecision } from '../services/org-decisions'
import { jobInvoiceSettlement } from './invoice-settlement'

export type GatePassRow = typeof gatePasses.$inferSelect

/** The newest pass of each card, spent or not, keyed by job card id. */
export async function latestGatePasses(tx: Tx, jobCardIds: readonly string[]): Promise<Map<string, GatePassRow>> {
  const latest = new Map<string, GatePassRow>()
  if (jobCardIds.length === 0) return latest
  const rows = await tx
    .select()
    .from(gatePasses)
    .where(and(inArray(gatePasses.jobCardId, [...jobCardIds]), isNull(gatePasses.deletedAt)))
    .orderBy(desc(gatePasses.createdAt), desc(gatePasses.id))
  for (const row of rows) if (!latest.has(row.jobCardId)) latest.set(row.jobCardId, row)
  return latest
}

export function latestGatePass(tx: Tx, jobCardId: string): Promise<GatePassRow | undefined> {
  return latestGatePasses(tx, [jobCardId]).then((byCard) => byCard.get(jobCardId))
}

export type GatePassState = 'issued' | 'used' | 'expired'

export function gatePassState(pass: Pick<GatePassRow, 'status' | 'expiresAt'>, now: number = Date.now()): GatePassState {
  if (pass.status === 'used') return 'used'
  return new Date(pass.expiresAt).getTime() <= now ? 'expired' : 'issued'
}

/** The pass as the portal endpoint presents it. */
export function presentCustomerPass(row: GatePassRow, now: number = Date.now()): CustomerGatePass {
  return {
    id: row.id,
    jobCardId: row.jobCardId,
    jobCardCode: row.jobCardCode ?? null,
    vehicleLabel: row.vehicleLabel ?? null,
    code: row.code,
    status: row.status === 'used' ? 'used' : 'issued',
    expiresAt: new Date(row.expiresAt).toISOString(),
    expired: gatePassState(row, now) === 'expired',
    usedAt: row.usedAt ? new Date(row.usedAt).toISOString() : null,
  }
}

/** Why a card with no pass has none yet. */
export async function missingPassReason(
  tx: Tx,
  orgId: string,
  jobCardId: string,
): Promise<'awaiting_payment' | 'awaiting_pass'> {
  const requiresPayment = (await readOrgDecision(tx, orgId, GATE_PASS_PAYMENT_DECISION)) ?? true
  if (!requiresPayment) return 'awaiting_pass'
  const { unpaidInvoices } = await jobInvoiceSettlement(tx, jobCardId)
  return unpaidInvoices > 0 ? 'awaiting_payment' : 'awaiting_pass'
}

/** The pickup block of a work card, from the card's latest pass (if any). */
export async function pickupOf(
  tx: Tx,
  orgId: string,
  jobCardId: string,
  pass: GatePassRow | undefined,
  now: number = Date.now(),
): Promise<CustomerWorkPickup> {
  const base: CustomerWorkPickup = { state: 'not_issued', code: null, expiresAt: null, usedAt: null, reason: null }
  if (!pass) return { ...base, reason: await missingPassReason(tx, orgId, jobCardId) }
  const state = gatePassState(pass, now)
  if (state === 'used') return { ...base, state, usedAt: pass.usedAt ? new Date(pass.usedAt).toISOString() : null }
  const expiresAt = new Date(pass.expiresAt).toISOString()
  if (state === 'expired') return { ...base, state, expiresAt }
  return { ...base, state, code: pass.code, expiresAt }
}
