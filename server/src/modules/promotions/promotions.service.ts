/** Promotions and discount codes (MM-11 · N32): the catalogue an organization
 *  runs, and applying or releasing a code on an estimate or an invoice.
 *
 *  The money a code produces is computed by `quoteDiscountCode` in
 *  `@salis/contract/rules`; the header totals by `computeInvoiceTotals`, which
 *  puts VAT on the net — the ZATCA treatment a discount has to have. This file
 *  reads the facts those rules need, under the right lock, and records the
 *  outcome. Queries live in `promotions.repository.ts`; the grants
 *  (`settings:e`, `estimates:c`, `invoices:c`) are checked by the route.
 *
 *  The database guard on redemptions is the last word on a cap. The checks
 *  here catch the common case under the code lock; `capError` translates the
 *  guard's answer for a request that lost the race, so a losing request is a
 *  409 or 422 and not a 500.
 */
import { ulid } from 'ulid'
import type {
  DiscountCodeCreate,
  DiscountCodeRow,
  DiscountCodeUpdate,
  DiscountCodeValidateBody,
} from '@salis/contract'
import { computeInvoiceTotals, discountAvailability, quoteDiscountCode, type DiscountFacts } from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import { driverErrorOf } from '../../db/driver-error'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import { assertTransition } from '../../writers/writers'
import { ESTIMATE_SIGNED } from '../estimates/refusals'
import * as repo from './promotions.repository'
import type { CodeRow, DocumentKind, DocumentTotals } from './promotions.repository'

export type { CodeRow, DocumentKind } from './promotions.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** One page of the catalogue. Codes are few (a garage runs a handful at a
 *  time) and every one of them is wanted by a picker, so this is not paged and
 *  says so rather than pretending to be. */
const CATALOGUE_LIMIT = 500
const REDEMPTIONS_LIMIT = 200

/** An estimate may not be approved while a code is being applied, and an invoice
 *  that has been issued is a signed document — its discount is part of the hash
 *  chain now. Which statuses can still change is named here rather than left to
 *  a comparison at each site. */
const EDITABLE: Record<DocumentKind, ReadonlySet<string>> = {
  estimate: new Set(['draft', 'sent', 'expired', 'rejected']),
  invoice: new Set(['draft']),
}

const NOUN: Record<DocumentKind, string> = { estimate: 'Estimate', invoice: 'Invoice' }

function iso(value: Date | string | null | undefined): string | null {
  if (!value) return null
  return new Date(value).toISOString()
}

/* ─────────────────────────────────────────────────────────── presenting */

function valueLabelOf(code: Pick<CodeRow, 'kind' | 'value' | 'maxDiscountHalalas'>): string {
  const main =
    code.kind === 'percent'
      ? `${(code.value / 100).toFixed(code.value % 100 === 0 ? 0 : 2)} %`
      : `${(code.value / 100).toFixed(2)} SAR`
  return code.maxDiscountHalalas === null
    ? main
    : `${main} (max ${(code.maxDiscountHalalas / 100).toFixed(2)} SAR)`
}

function factsOf(code: CodeRow): DiscountFacts {
  return {
    status: code.status as DiscountFacts['status'],
    startsAt: iso(code.startsAt),
    endsAt: iso(code.endsAt),
    minSubtotalHalalas: code.minSubtotalHalalas,
    maxRedemptions: code.maxRedemptions,
    redeemedCount: code.redeemedCount,
    maxPerCustomer: code.maxPerCustomer,
    customerRedemptionCount: 0,
  }
}

/** The code as the screens read it, with the "how much is left" figures beside
 *  the count so no screen has to subtract a null. */
export function presentCode(code: CodeRow): DiscountCodeRow {
  const availability = discountAvailability(factsOf(code))
  return {
    /* `_id` is the ULID every mutating route takes; `id` stays the human code,
     * the convention `entities/common.ts` describes — the row already carries the
     * same string as `code`, and a screen that keys on `id` keeps working. */
    _id: code.id,
    _version: code.version,
    _createdAt: iso(code.createdAt) ?? '',
    _updatedAt: iso(code.updatedAt) ?? '',
    id: code.code,
    code: code.code,
    label: code.label,
    labelAr: code.labelAr,
    kind: code.kind as DiscountCodeRow['kind'],
    value: code.value,
    valueLabel: valueLabelOf(code),
    status: code.status as DiscountCodeRow['status'],
    maxDiscountHalalas: code.maxDiscountHalalas,
    minSubtotalHalalas: code.minSubtotalHalalas,
    startsAt: iso(code.startsAt),
    endsAt: iso(code.endsAt),
    maxRedemptions: code.maxRedemptions,
    maxPerCustomer: code.maxPerCustomer,
    redeemedCount: code.redeemedCount,
    redemptionsRemaining: availability.redemptionsRemaining,
    notes: code.notes,
  }
}

/** The guard's own answers, translated. These are the cases that lost the
 *  race past the checks made under the lock. */
export function capError(error: unknown): unknown {
  const driver = driverErrorOf(error)
  const name = driver?.constraint_name ?? driver?.constraint ?? ''
  const message = driver?.message ?? ''
  if (driver?.code === '23505' && name.includes('discount_codes_org_code_idx')) {
    return conflict('That discount code already exists.')
  }
  if (driver?.code === '23505' && name.includes('discount_code_redemptions_')) {
    return conflict('This document already has a discount code on it.')
  }
  if (driver?.code === '23514') {
    if (message.includes('reached its limit')) {
      return conflict('That discount code has reached its limit.')
    }
    if (message.includes('already used this discount code')) {
      return conflict('That customer has already used this discount code.')
    }
    if (message.includes('has not started')) {
      return ruleViolated('That discount code has not started yet.', 'code')
    }
    if (message.includes('has ended')) {
      return ruleViolated('That discount code has ended.', 'code')
    }
    if (message.includes('is paused')) {
      return ruleViolated('That discount code is paused.', 'code')
    }
    if (name === 'discount_codes_cap_check') {
      return conflict('That discount code has reached its limit.')
    }
    if (name === 'discount_code_redemptions_one_document_check') {
      return ruleViolated('A discount code belongs to exactly one document.', 'code')
    }
  }
  return error
}

/* ──────────────────────────────────────────────────────────── lookups */

async function codeById(tx: Tx, orgId: string, id: string): Promise<CodeRow> {
  const row = await repo.findCodeById(tx, orgId, id)
  if (!row) throw notFound('Discount code')
  return row
}

/** By its typed characters. Unlocked for a preview — a screen asking "what
 *  would this do?" must not queue behind everybody else's real applications —
 *  and locked for an apply. */
async function codeByText(tx: Tx, orgId: string, code: string, forUpdate: boolean): Promise<CodeRow> {
  const row = await repo.findCodeByText(tx, orgId, code, { forUpdate })
  if (!row) throw notFound('Discount code')
  return row
}

/** A customer may hold a code `max_per_customer` times. Counted rather than
 *  kept in a column, inside the transaction that holds the code lock, so the
 *  answer is the answer at the moment of use. A document with no customer
 *  counts zero — there is nobody for a per-customer cap to be about. */
async function customerUses(tx: Tx, orgId: string, codeId: string, customerId: string | null): Promise<number> {
  if (!customerId) return 0
  return repo.countCustomerUses(tx, orgId, codeId, customerId)
}

/** Recompute a document's header from its stored lines and a discount. The lines
 *  are the truth and the header is a cache of them. */
async function recompute(tx: Tx, kind: DocumentKind, id: string, discountHalalas: number): Promise<DocumentTotals> {
  return computeInvoiceTotals(await repo.documentLines(tx, kind, id), discountHalalas)
}

/* ──────────────────────────────────────────────────────────── catalogue */

export async function catalogue(tx: Tx, principal: Principal): Promise<DiscountCodeRow[]> {
  return (await repo.listCodes(tx, principal.orgId, CATALOGUE_LIMIT)).map(presentCode)
}

export async function createCode(
  tx: Tx,
  principal: Principal,
  input: DiscountCodeCreate,
  meta: AuditMeta = {},
): Promise<DiscountCodeRow> {
  const id = ulid()
  let created: CodeRow | undefined
  try {
    created = await repo.insertCode(tx, {
      id,
      orgId: principal.orgId,
      code: input.code,
      label: input.label,
      labelAr: input.labelAr ?? null,
      kind: input.kind,
      value: input.value,
      maxDiscountHalalas: input.maxDiscountHalalas ?? null,
      minSubtotalHalalas: input.minSubtotalHalalas ?? null,
      startsAt: input.startsAt ? new Date(input.startsAt) : null,
      endsAt: input.endsAt ? new Date(input.endsAt) : null,
      maxRedemptions: input.maxRedemptions ?? null,
      maxPerCustomer: input.maxPerCustomer ?? null,
      notes: input.notes ?? null,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
  } catch (error) {
    /* The unique index on (org_id, code) is the arbiter for two offers typed
     * differently but normalising to the same code: 409, not 500. */
    throw capError(error)
  }
  const row = presentCode(created as CodeRow)
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'discount_code',
    entityId: id,
    before: null,
    after: row,
    ...meta,
  })
  return row
}

/** The code is looked up before the body is read, as the route always did, so
 *  an unknown id is a 404 whatever the body says. */
export async function updateCode(
  tx: Tx,
  principal: Principal,
  id: string,
  readInput: () => DiscountCodeUpdate,
  meta: AuditMeta = {},
): Promise<DiscountCodeRow> {
  const before = await codeById(tx, principal.orgId, id)
  const input = readInput()
  if (input.status !== undefined) assertTransition('discountCode', before.status, input.status, { via: 'edit' })
  const patched = await repo.updateCode(tx, before.id, {
    ...(input.label !== undefined ? { label: input.label } : {}),
    ...(input.labelAr !== undefined ? { labelAr: input.labelAr } : {}),
    ...(input.kind !== undefined ? { kind: input.kind } : {}),
    ...(input.value !== undefined ? { value: input.value } : {}),
    ...(input.maxDiscountHalalas !== undefined ? { maxDiscountHalalas: input.maxDiscountHalalas } : {}),
    ...(input.minSubtotalHalalas !== undefined ? { minSubtotalHalalas: input.minSubtotalHalalas } : {}),
    ...(input.startsAt !== undefined ? { startsAt: input.startsAt ? new Date(input.startsAt) : null } : {}),
    ...(input.endsAt !== undefined ? { endsAt: input.endsAt ? new Date(input.endsAt) : null } : {}),
    ...(input.maxRedemptions !== undefined ? { maxRedemptions: input.maxRedemptions } : {}),
    ...(input.maxPerCustomer !== undefined ? { maxPerCustomer: input.maxPerCustomer } : {}),
    ...(input.status !== undefined ? { status: input.status } : {}),
    ...(input.notes !== undefined ? { notes: input.notes } : {}),
    updatedBy: principal.userId,
  })
  const row = presentCode(patched as CodeRow)
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'discount_code',
    entityId: before.id,
    before: presentCode(before),
    after: row,
    ...meta,
  })
  return row
}

/** "What would this code do to a document worth this much?" — and consumes
 *  nothing: a cap is spent when a code is applied, not when somebody checks
 *  whether it still works. The figures come from the same
 *  `computeInvoiceTotals` call the apply makes, so what a screen shows while
 *  someone types the code is what ends up stored. */
export async function previewCode(tx: Tx, principal: Principal, input: DiscountCodeValidateBody) {
  const found = await codeByText(tx, principal.orgId, input.code, false)
  const facts = factsOf(found)
  facts.customerRedemptionCount = await customerUses(tx, principal.orgId, found.id, input.customerId ?? null)
  const quoted = quoteDiscountCode({
    facts,
    value: { kind: found.kind as 'percent' | 'fixed', value: found.value, maxDiscountHalalas: found.maxDiscountHalalas },
    subtotalHalalas: input.subtotalHalalas,
    nowIso: new Date().toISOString(),
  })
  if ('code' in quoted) throw ruleViolated(quoted.message, quoted.field)
  const totals = computeInvoiceTotals([{ qty: 1, unitPriceHalalas: input.subtotalHalalas }], quoted.discountHalalas)
  return {
    code: presentCode(found),
    subtotalHalalas: totals.subtotalHalalas,
    discountHalalas: totals.discountHalalas,
    taxHalalas: totals.taxHalalas,
    totalHalalas: totals.totalHalalas,
    remaining: discountAvailability(facts),
  }
}

export async function redemptions(tx: Tx, principal: Principal, codeId: string) {
  await codeById(tx, principal.orgId, codeId)
  const found = await repo.listRedemptions(tx, principal.orgId, codeId, REDEMPTIONS_LIMIT)
  return found.map((row) => ({
    ...row,
    code: row.code ?? '',
    customerName: row.customerName ?? null,
    redeemedAt: iso(row.redeemedAt) ?? '',
    releasedAt: iso(row.releasedAt),
    redeemedAtIso: iso(row.redeemedAt),
  }))
}

/* ───────────────────────────────────────────────────── apply and release */

/** A signature is for the total the customer was shown, so a code may neither
 *  lower nor restore it afterwards. */
async function assertNotSigned(tx: Tx, principal: Principal, kind: DocumentKind, id: string): Promise<void> {
  if (kind === 'estimate' && (await repo.estimateIsSigned(tx, principal.orgId, id))) {
    throw conflict(ESTIMATE_SIGNED.en, ESTIMATE_SIGNED)
  }
}

/** Applies a code to an estimate or invoice. The two documents differ in their
 *  table, their lock and the statuses that may still change; they do not
 *  differ in how a code is judged, quoted or recorded. */
export async function applyCode(
  tx: Tx,
  principal: Principal,
  kind: DocumentKind,
  documentId: string,
  codeText: string,
  meta: AuditMeta = {},
): Promise<DocumentTotals & { row: DiscountCodeRow }> {
  const document = await repo.lockDocument(tx, principal.orgId, kind, documentId)
  if (!document) throw notFound(NOUN[kind])
  if (!EDITABLE[kind].has(document.status)) {
    throw conflict(
      kind === 'estimate'
        ? 'This estimate has been approved. Raise a revision or discount the invoice instead.'
        : /* An issued invoice is a signed ZATCA document: its discount is inside
           * the hash and the QR. The answer is a credit note. */
          'This invoice has been issued. Correct it with a credit note rather than by editing the signed document.',
    )
  }

  await assertNotSigned(tx, principal, kind, document.id)

  const now = new Date().toISOString()
  const locked = await codeByText(tx, principal.orgId, codeText, true)
  const facts = factsOf(locked)
  facts.customerRedemptionCount = await customerUses(tx, principal.orgId, locked.id, document.customerId)
  const subtotalHalalas = (await recompute(tx, kind, document.id, 0)).subtotalHalalas

  const quoted = quoteDiscountCode({
    facts,
    value: { kind: locked.kind as 'percent' | 'fixed', value: locked.value, maxDiscountHalalas: locked.maxDiscountHalalas },
    subtotalHalalas,
    nowIso: now,
    documentHasCode: document.discountCodeId !== null,
  })
  if ('code' in quoted) {
    /* Cap exhaustion is contention over a scarce slot — the same case the DB
     * guard answers through capError when two applies race — so it is 409,
     * not a 422 asking the client to edit its request. The other refusals
     * (paused, window, minimum subtotal, already-carrying) stay rule errors. */
    if (quoted.message.includes('reached its limit') || quoted.message.includes('already used this discount code')) {
      throw conflict(quoted.message)
    }
    throw ruleViolated(quoted.message, quoted.field)
  }

  const totals = await recompute(tx, kind, document.id, quoted.discountHalalas)
  await repo.setDocumentDiscount(tx, kind, document.id, {
    discountCodeId: locked.id,
    subtotalHalalas: totals.subtotalHalalas,
    discountHalalas: totals.discountHalalas,
    taxHalalas: totals.taxHalalas,
    totalHalalas: totals.totalHalalas,
    updatedBy: principal.userId,
  })

  /* The insert is the enforcement point. If another apply of this code got here
   * first, the guard refuses and the whole transaction — the discount on the
   * document included — rolls back with it. */
  await repo.insertRedemption(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: principal.branchId,
    discountCodeId: locked.id,
    customerId: document.customerId,
    estimateId: kind === 'estimate' ? document.id : null,
    invoiceId: kind === 'invoice' ? document.id : null,
    discountHalalas: quoted.discountHalalas,
    redeemedAt: new Date(now),
    createdBy: principal.userId,
  })

  const after = await repo.documentTotals(tx, kind, documentId)
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: kind,
    entityId: documentId,
    before: { discountCodeId: document.discountCodeId },
    after: { discountCodeId: locked.id, discountHalalas: quoted.discountHalalas },
    ...meta,
  })
  return { ...(after as DocumentTotals), row: presentCode(locked) }
}

/** Releasing hands the code back: the redemption is stamped, not deleted, and
 *  the discount leaves with it, so the document and the redemption never
 *  disagree about whether this document was discounted. */
export async function releaseCode(
  tx: Tx,
  principal: Principal,
  kind: DocumentKind,
  documentId: string,
  meta: AuditMeta = {},
): Promise<{ discountHalalas: number }> {
  const document = await repo.lockDocument(tx, principal.orgId, kind, documentId)
  if (!document) throw notFound(NOUN[kind])
  if (!EDITABLE[kind].has(document.status)) {
    throw conflict(
      kind === 'estimate'
        ? 'This estimate has been approved and its discount is part of what was agreed.'
        : 'This invoice has been issued and cannot change.',
    )
  }

  await assertNotSigned(tx, principal, kind, document.id)

  const now = new Date()
  const redemption = await repo.lockLiveRedemption(tx, principal.orgId, kind, documentId, document.discountCodeId ?? '')
  if (redemption) await repo.markRedemptionReleased(tx, redemption.id, now, principal.userId)

  const totals = await recompute(tx, kind, documentId, 0)
  await repo.setDocumentDiscount(tx, kind, documentId, {
    discountCodeId: null,
    subtotalHalalas: totals.subtotalHalalas,
    discountHalalas: totals.discountHalalas,
    taxHalalas: totals.taxHalalas,
    totalHalalas: totals.totalHalalas,
    updatedBy: principal.userId,
  })

  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: kind,
    entityId: documentId,
    before: { released: true },
    after: { discountCodeId: null, discountHalalas: totals.discountHalalas },
    ...meta,
  })
  return { discountHalalas: totals.discountHalalas }
}
