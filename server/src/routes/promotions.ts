/** Promotions and discount codes (MM-11 · N32): the catalogue an organization
 *  runs, and the two places a code may be used — an estimate and an invoice.
 *
 *  The money a code produces is not computed here. `quoteDiscountCode` in
 *  `@salis/contract/rules` owns the arithmetic, this file owns the reading and
 *  the locking, and the figure that ends up in `discount_halalas` is always the
 *  one those rules returned — a client never sends an amount for a code, because
 *  a client that can send an amount can send a wrong one.
 *
 *  ── Where the cap is enforced ──
 *
 *  Twice, deliberately. Under the row lock this route takes on the code, the cap
 *  is read and answered with a 409 before anything is written — that is the
 *  common case and the one that can explain itself ("that code has reached its
 *  limit"). Then the database guard `discount_code_redeem_guard()` re-checks the
 *  same cap under the same lock at the moment of insert, and is the thing that
 *  actually decides: two advisors applying the last remaining use of a code
 *  arrive here in either order, and whichever loses the guard race is translated
 *  by `capError` into the same 409 rather than a 500.
 *
 *  The route's check is an optimisation and an explanation. The guard is the
 *  enforcement point, exactly as the loyalty ledger's balance guard is
 *  (`crm-loyalty-common.ledgerError`).
 *
 *  ── ZATCA ──
 *
 *  Nothing here touches the signed document. `discount_halalas` is the field the
 *  invoice header already carried, `ubl.ts` already renders it as a
 *  document-level `cac:AllowanceCharge` with VAT computed on the net
 *  (`total = subtotal + tax − discount`), and the hash chain and QR are taken
 *  over whatever document is issued. A code changes who chose the number, never
 *  the shape of the document. An invoice raised from an estimate that carried a
 *  code inherits `discount_halalas` the way it always has and inherits
 *  `discount_code_id` so the screen can still say which promotion it was; **no
 *  second redemption is consumed**, because the customer used the code once.
 *
 *  ── Permissions ──
 *
 *  Editing the catalogue is org configuration — `settings:e`, owner /
 *  superadmin / manager, the same module loyalty settings use — because a
 *  promotion is priced by the company, not by the advisor who happens to apply
 *  it. Reading it and applying it are the documents' own permissions:
 *  `estimates:c` on an estimate, `invoices:c` on an invoice.
 */
import { and, asc, count, desc, eq, isNull, type SQL } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  discountCodeApplyBody,
  discountCodeCreate,
  discountCodeUpdate,
  discountCodeValidateBody,
  type DiscountCodeRow,
} from '@salis/contract'
import {
  checkDiscountCode,
  computeInvoiceTotals,
  discountAvailability,
  quoteDiscountCode,
  type DiscountFacts,
} from '@salis/contract/rules'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import {
  customers,
  discountCodeRedemptions,
  discountCodes,
  estimateLines,
  estimates,
  invoiceLines,
  invoices,
} from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { conflict, forbidden, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { hasPermission, requirePermission } from '../security/permissions'
import { driverErrorOf, iso, parseBody } from './crm-loyalty-common'

export interface PromotionsDeps {
  db: Database
}

/** One page of the catalogue. Codes are few (a garage runs a handful at a
 *  time) and every one of them is wanted by a picker, so this is not paged and
 *  says so rather than pretending to be. */
const CATALOGUE_LIMIT = 500
const REDEMPTIONS_LIMIT = 200

/** An estimate may not be approved while a code is being applied, and an invoice
 *  that has been issued is a signed document — its discount is part of the hash
 *  chain now. Which statuses can still change is named here rather than left to
 *  a comparison at each site. */
const EDITABLE_ESTIMATE = new Set(['draft', 'sent', 'expired', 'rejected'])
const EDITABLE_INVOICE = new Set(['draft'])

type CodeRow = typeof discountCodes.$inferSelect

function valueLabelOf(code: Pick<CodeRow, 'kind' | 'value' | 'maxDiscountHalalas'>): string {
  const main =
    code.kind === 'percent'
      ? `${(code.value / 100).toFixed(code.value % 100 === 0 ? 0 : 2)} %`
      : `${(code.value / 100).toFixed(2)} SAR`
  return code.maxDiscountHalalas === null
    ? main
    : `${main} (max ${(code.maxDiscountHalalas / 100).toFixed(2)} SAR)`
}

/** The code as the screens read it, with the "how much is left" figures beside
 *  the count so no screen has to subtract a null. */
function presentCode(code: CodeRow): DiscountCodeRow {
  const availability = discountAvailability({
    status: code.status as DiscountFacts['status'],
    startsAt: iso(code.startsAt),
    endsAt: iso(code.endsAt),
    minSubtotalHalalas: code.minSubtotalHalalas,
    maxRedemptions: code.maxRedemptions,
    redeemedCount: code.redeemedCount,
    maxPerCustomer: code.maxPerCustomer,
    customerRedemptionCount: 0,
  })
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

/** A customer may hold a code `max_per_customer` times. Counted here rather than
 *  kept in a column, so there is no second figure to drift; the count runs
 *  inside the same transaction that holds the code lock, so the answer is the
 *  answer at the moment of use. A document with no customer behind it counts
 *  zero — there is nobody for a per-customer cap to be about. */
async function customerUses(tx: Tx, codeId: string, orgId: string, customerId: string | null): Promise<number> {
  if (!customerId) return 0
  const [row] = await tx
    .select({ uses: count() })
    .from(discountCodeRedemptions)
    .where(
      and(
        eq(discountCodeRedemptions.orgId, orgId),
        eq(discountCodeRedemptions.discountCodeId, codeId),
        eq(discountCodeRedemptions.customerId, customerId),
        isNull(discountCodeRedemptions.releasedAt),
      ),
    )
  return Number(row?.uses ?? 0)
}

/** Read the code by its typed characters, normalized. No lock: this is the
 *  preview path, and a screen asking "what would this do?" must not queue behind
 *  everybody else's real applications. */
async function readCode(tx: Tx, orgId: string, code: string): Promise<CodeRow> {
  const found = await tx
    .select()
    .from(discountCodes)
    .where(and(eq(discountCodes.orgId, orgId), eq(discountCodes.code, code), isNull(discountCodes.deletedAt)))
  const row = found[0]
  if (!row) throw notFound('Discount code')
  return row
}

/** `SELECT … FOR UPDATE` on the code. This is the serialisation point for every
 *  concurrent apply of this code; the guard trigger takes the same lock, so the
 *  check made here and the insert that follows cannot be interleaved with
 *  another apply's. */
async function lockCode(tx: Tx, orgId: string, code: string): Promise<CodeRow> {
  const found = await tx
    .select()
    .from(discountCodes)
    .where(and(eq(discountCodes.orgId, orgId), eq(discountCodes.code, code), isNull(discountCodes.deletedAt)))
    .for('update')
  const row = found[0]
  if (!row) throw notFound('Discount code')
  return row
}

async function requireCode(tx: Tx, orgId: string, id: string): Promise<CodeRow> {
  const found = await tx
    .select()
    .from(discountCodes)
    .where(and(eq(discountCodes.orgId, orgId), eq(discountCodes.id, id), isNull(discountCodes.deletedAt)))
  const row = found[0]
  if (!row) throw notFound('Discount code')
  return row
}

/** The guard's own answers, translated. The route has already caught these cases
 *  under the lock in the common path; these are the ones that lost the race, and
 *  a losing request is not a server error. */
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

/** The catalogue is read from both the estimate and the invoice side, so either
 *  grant opens it. `requirePermission` takes one module; this takes the pair,
 *  because an accountant who may not open estimates still has to be able to
 *  price an invoice.
 *
 *  A customer portal login is refused outright rather than left to the `r_self`
 *  policy, which would answer 200 with an empty list: a customer must not be
 *  able to read the running offers and share one. The code they may use is on
 *  their own document, which they read through the invoice. This is the same
 *  question `requireStaff` answers for the loyalty endpoints. */
function requireCatalogueRead(principal: Principal): void {
  if (principal.scope === 'self') throw forbidden('This is a workshop staff tool.')
  if (hasPermission(principal, 'estimates', 'v') || hasPermission(principal, 'invoices', 'v')) return
  requirePermission(principal, 'estimates', 'v')
}

type DocumentTotals = ReturnType<typeof computeInvoiceTotals>

/** The stored lines of one document. An estimate and an invoice keep their lines
 *  in different tables, so the caller says which with the predicate rather than
 *  this function reaching across both. */
async function linesOf(
  tx: Tx,
  table: typeof estimateLines | typeof invoiceLines,
  where: SQL,
): Promise<{ qty: number; unitPriceHalalas: number }[]> {
  return tx
    .select({ qty: table.qty, unitPriceHalalas: table.unitPriceHalalas })
    .from(table)
    .where(where)
}

/** Recompute a document's header from its stored lines and a discount. The lines
 *  are the truth and the header is a cache of them — which is why the discount
 *  is fed in rather than read back: `computeInvoiceTotals` computes VAT on the
 *  *net*, which is the ZATCA treatment a discount has to have, and the returned
 *  figure is what both the header and the eventual XML will hold. */
async function recompute(
  tx: Tx,
  table: typeof estimateLines | typeof invoiceLines,
  where: SQL,
  discountHalalas: number,
): Promise<DocumentTotals> {
  const stored = await linesOf(tx, table, where)
  return computeInvoiceTotals(stored, discountHalalas)
}

/** The shared body of applying a code to an estimate and to an invoice. The two
 *  documents differ in their table, their lock and the statuses that may still
 *  change; they do not differ in how a code is judged, quoted or recorded. */
async function applyCode(args: {
  tx: Tx
  principal: Principal
  document: { id: string; code: string; customerId: string | null; discountCodeId: string | null }
  kind: 'estimate' | 'invoice'
  code: string
  now: string
}): Promise<{ discountHalalas: number; code: CodeRow }> {
  const { tx, principal, document, kind, code, now } = args
  const locked = await lockCode(tx, principal.orgId, code)
  const facts = factsOf(locked)
  facts.customerRedemptionCount = await customerUses(tx, locked.id, principal.orgId, document.customerId)

  const table = kind === 'estimate' ? estimateLines : invoiceLines
  const where = kind === 'estimate' ? eq(estimateLines.estimateId, document.id) : eq(invoiceLines.invoiceId, document.id)
  const subtotalHalalas = (await recompute(tx, table, where, 0)).subtotalHalalas

  const quoted = quoteDiscountCode({
    facts,
    value: { kind: locked.kind as 'percent' | 'fixed', value: locked.value, maxDiscountHalalas: locked.maxDiscountHalalas },
    subtotalHalalas,
    nowIso: now,
    documentHasCode: document.discountCodeId !== null,
  })
  if ('code' in quoted) {
    /* A spent cap is a **conflict**, the same 409 `capError` gives the request
     * that lost the race to the database guard: the code is fine, somebody else
     * took the last one. Every other refusal is a 422 — the code is real and
     * running, it just does not apply to this document. The two are told apart
     * by asking the rules again with the caps lifted, rather than by reading
     * the message they produced. */
    const withoutCaps = checkDiscountCode({
      facts: { ...facts, maxRedemptions: null, maxPerCustomer: null },
      subtotalHalalas,
      nowIso: now,
      documentHasCode: document.discountCodeId !== null,
    })
    throw withoutCaps === null ? conflict(quoted.message) : ruleViolated(quoted.message, quoted.field)
    /* Cap exhaustion is contention over a scarce slot — the same case the DB
     * guard answers through capError when two applies race — so it is 409,
     * not a 422 asking the client to edit its request. The other refusals
     * (paused, window, minimum subtotal, already-carrying) stay rule errors. */
    if (quoted.message.includes('reached its limit') || quoted.message.includes('already used this discount code')) {
      throw conflict(quoted.message)
    }
    throw ruleViolated(quoted.message, quoted.field)
  }

  const totals = await recompute(tx, table, where, quoted.discountHalalas)
  const documentTable = kind === 'estimate' ? estimates : invoices
  await tx
    .update(documentTable)
    .set({
      discountCodeId: locked.id,
      subtotalHalalas: totals.subtotalHalalas,
      discountHalalas: totals.discountHalalas,
      taxHalalas: totals.taxHalalas,
      totalHalalas: totals.totalHalalas,
      updatedBy: principal.userId,
    })
    .where(eq(documentTable.id, document.id))

  /* The insert is the enforcement point. If another apply of this code got here
   * first, the guard refuses and the whole transaction — the discount on the
   * document included — rolls back with it. */
  await tx.insert(discountCodeRedemptions).values({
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
  return { discountHalalas: quoted.discountHalalas, code: locked }
}

/** Releasing hands the code back: the redemption is stamped, not deleted, and
 *  the counter follows in the same transaction. The discount leaves with it, so
 *  the document and the redemption never disagree about whether this document
 *  was discounted. */
async function releaseCode(args: {
  tx: Tx
  principal: Principal
  kind: 'estimate' | 'invoice'
  documentId: string
  now: string
}): Promise<{ discountHalalas: number }> {
  const { tx, principal, kind, documentId, now } = args
  const documentTable = kind === 'estimate' ? estimates : invoices
  const held = await tx
    .select({ id: documentTable.id, discountCodeId: documentTable.discountCodeId })
    .from(documentTable)
    .where(and(eq(documentTable.orgId, principal.orgId), eq(documentTable.id, documentId)))
    .for('update')
  const document = held[0]
  if (!document) throw notFound(kind === 'estimate' ? 'Estimate' : 'Invoice')

  const redeemed = await tx
    .select({ id: discountCodeRedemptions.id })
    .from(discountCodeRedemptions)
    .where(
      and(
        eq(discountCodeRedemptions.orgId, principal.orgId),
        eq(discountCodeRedemptions.discountCodeId, document.discountCodeId ?? ''),
        isNull(discountCodeRedemptions.releasedAt),
        kind === 'estimate'
          ? eq(discountCodeRedemptions.estimateId, documentId)
          : eq(discountCodeRedemptions.invoiceId, documentId),
      ),
    )
    .for('update')
  const redemption = redeemed[0]
  if (redemption) {
    await tx
      .update(discountCodeRedemptions)
      .set({ releasedAt: new Date(now), releasedBy: principal.userId, updatedBy: principal.userId })
      .where(eq(discountCodeRedemptions.id, redemption.id))
  }

  const table = kind === 'estimate' ? estimateLines : invoiceLines
  const where = kind === 'estimate' ? eq(estimateLines.estimateId, documentId) : eq(invoiceLines.invoiceId, documentId)
  const totals = await recompute(tx, table, where, 0)
  await tx
    .update(documentTable)
    .set({
      discountCodeId: null,
      subtotalHalalas: totals.subtotalHalalas,
      discountHalalas: totals.discountHalalas,
      taxHalalas: totals.taxHalalas,
      totalHalalas: totals.totalHalalas,
      updatedBy: principal.userId,
    })
    .where(eq(documentTable.id, documentId))
  return { discountHalalas: totals.discountHalalas }
}

export function registerPromotionRoutes(app: FastifyInstance, deps: PromotionsDeps): void {
  /* --------------------------------------------------------- catalogue */
  app.get('/discount-codes', async (request) => {
    const principal = principalOf(request)
    requireCatalogueRead(principal)
    return withTenant(deps.db, principal, async (tx) => {
      const found = await tx
        .select()
        .from(discountCodes)
        .where(and(eq(discountCodes.orgId, principal.orgId), isNull(discountCodes.deletedAt)))
        .orderBy(asc(discountCodes.status), asc(discountCodes.code))
        .limit(CATALOGUE_LIMIT)
      return { rows: found.map(presentCode) }
    })
  })

  app.post('/discount-codes', async (request, reply) => {
    const principal = principalOf(request)
    /* Org configuration, so `settings:e` — owner, superadmin, manager — and not
     * a module an advisor holds. Pricing an offer is the company's decision. */
    requirePermission(principal, 'settings', 'e')
    const input = parseBody(discountCodeCreate, request.body, 'Invalid discount code.')
    const created = await withTenant(deps.db, principal, async (tx) => {
      const id = ulid()
      const inserted = await tx
        .insert(discountCodes)
        .values({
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
        .returning()
      let created
      try {
        created = await tx
          .insert(discountCodes)
          .values({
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
          .returning()
      } catch (error) {
        /* The unique index on (org_id, code) is the arbiter for two offers
         * typed differently but normalising to the same code: 409, not 500. */
        throw capError(error)
      }
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'discount_code',
        entityId: id,
        before: null,
        after: presentCode(inserted[0]),
        ...metaOf(request),
      })
      return { row: presentCode(inserted[0]) }
      reply.code(201)
      return { row: presentCode(created[0]) }
    })

    reply.code(201)
    return created
  })

  app.patch('/discount-codes/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'settings', 'e')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const before = await requireCode(tx, principal.orgId, id)
      const input = parseBody(discountCodeUpdate, request.body, 'Invalid discount code change.')
      const patched = await tx
        .update(discountCodes)
        .set({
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
        .where(eq(discountCodes.id, before.id))
        .returning()
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'discount_code',
        entityId: before.id,
        before: presentCode(before),
        after: presentCode(patched[0]),
        ...metaOf(request),
      })
      return { row: presentCode(patched[0]) }
    })
  })

  /* --------------------------------------------------------- validate */
  /* Answers "what would this code do to a document worth this much?" and
   * consumes nothing: a cap is spent when a code is applied, not when somebody
   * checks whether it still works. A customer testing three codes at the counter
   * must not burn three redemptions of any of them. */
  app.post('/discount-codes/validate', async (request) => {
    const principal = principalOf(request)
    requireCatalogueRead(principal)
    const input = parseBody(discountCodeValidateBody, request.body, 'Invalid discount code.')
    return withTenant(deps.db, principal, async (tx) => {
      const locked = await readCode(tx, principal.orgId, input.code)
      const facts = factsOf(locked)
      facts.customerRedemptionCount = await customerUses(tx, locked.id, principal.orgId, input.customerId ?? null)
      const quoted = quoteDiscountCode({
        facts,
        value: {
          kind: locked.kind as 'percent' | 'fixed',
          value: locked.value,
          maxDiscountHalalas: locked.maxDiscountHalalas,
        },
        subtotalHalalas: input.subtotalHalalas,
        nowIso: new Date().toISOString(),
      })
      if ('code' in quoted) throw ruleViolated(quoted.message, quoted.field)
      /* The same `computeInvoiceTotals` call the apply route makes, with the
       * same discount — so the figures a screen shows while someone types the
       * code are the figures that end up stored. VAT lands on the net, which is
       * the ZATCA treatment a discount has to have. */
      const totals = computeInvoiceTotals(
        [{ qty: 1, unitPriceHalalas: input.subtotalHalalas }],
        quoted.discountHalalas,
      )
      return {
        code: presentCode(locked),
        subtotalHalalas: totals.subtotalHalalas,
        discountHalalas: totals.discountHalalas,
        taxHalalas: totals.taxHalalas,
        totalHalalas: totals.totalHalalas,
        remaining: discountAvailability(facts),
      }
    })
  })

  /* ------------------------------------------------------- redemptions */
  app.get('/discount-codes/:id/redemptions', async (request) => {
    const principal = principalOf(request)
    requireCatalogueRead(principal)
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      await requireCode(tx, principal.orgId, id)
      const found = await tx
        .select({
          id: discountCodeRedemptions.id,
          discountCodeId: discountCodeRedemptions.discountCodeId,
          code: discountCodes.code,
          customerId: discountCodeRedemptions.customerId,
          customerName: customers.name,
          estimateId: discountCodeRedemptions.estimateId,
          estimateCode: estimates.code,
          invoiceId: discountCodeRedemptions.invoiceId,
          invoiceCode: invoices.code,
          discountHalalas: discountCodeRedemptions.discountHalalas,
          redeemedAt: discountCodeRedemptions.redeemedAt,
          releasedAt: discountCodeRedemptions.releasedAt,
          createdAt: discountCodeRedemptions.createdAt,
        })
        .from(discountCodeRedemptions)
        .leftJoin(discountCodes, eq(discountCodes.id, discountCodeRedemptions.discountCodeId))
        .leftJoin(customers, eq(customers.id, discountCodeRedemptions.customerId))
        .leftJoin(estimates, eq(estimates.id, discountCodeRedemptions.estimateId))
        .leftJoin(invoices, eq(invoices.id, discountCodeRedemptions.invoiceId))
        .where(
          and(
            eq(discountCodeRedemptions.orgId, principal.orgId),
            eq(discountCodeRedemptions.discountCodeId, id),
          ),
        )
        .orderBy(desc(discountCodeRedemptions.redeemedAt), asc(discountCodeRedemptions.id))
        .limit(REDEMPTIONS_LIMIT)
      return {
        rows: found.map((row) => ({
          ...row,
          code: row.code ?? '',
          customerName: row.customerName ?? null,
          redeemedAt: iso(row.redeemedAt) ?? '',
          releasedAt: iso(row.releasedAt),
          redeemedAtIso: iso(row.redeemedAt),
        })),
      }
    })
  })

  /* ------------------------------------------------------------ apply */
  app.post('/estimates/:id/apply-discount-code', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'c')
    const { id } = request.params as { id: string }
    const input = parseBody(discountCodeApplyBody, request.body, 'Invalid discount code.')
    try {
      return await withTenant(deps.db, principal, async (tx) => {
        const held = await tx
          .select({
            id: estimates.id,
            code: estimates.code,
            customerId: estimates.customerId,
            discountCodeId: estimates.discountCodeId,
            status: estimates.status,
          })
          .from(estimates)
          .where(and(eq(estimates.orgId, principal.orgId), eq(estimates.id, id)))
          .for('update')
        const estimate = held[0]
        if (!estimate) throw notFound('Estimate')
        if (!EDITABLE_ESTIMATE.has(estimate.status)) {
          throw conflict(
            'This estimate has been approved. Raise a revision or discount the invoice instead.',
          )
        }
        const applied = await applyCode({
          tx,
          principal,
          document: estimate,
          kind: 'estimate',
          code: input.code,
          now: new Date().toISOString(),
        })
        const after = await tx
          .select({
            subtotalHalalas: estimates.subtotalHalalas,
            discountHalalas: estimates.discountHalalas,
            taxHalalas: estimates.taxHalalas,
            totalHalalas: estimates.totalHalalas,
          })
          .from(estimates)
          .where(eq(estimates.id, id))
        await writeAudit(tx, {
          actor: principal,
          action: 'update',
          entity: 'estimate',
          entityId: id,
          before: { discountCodeId: estimate.discountCodeId },
          after: { discountCodeId: applied.code.id, discountHalalas: applied.discountHalalas },
          ...metaOf(request),
        })
        return { estimateId: id, ...after[0], row: presentCode(applied.code) }
      })
    } catch (error) {
      throw capError(error)
    }
  })

  app.delete('/estimates/:id/apply-discount-code', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'c')
    const { id } = request.params as { id: string }
    try {
      return await withTenant(deps.db, principal, async (tx) => {
        const held = await tx
          .select({ status: estimates.status })
          .from(estimates)
          .where(and(eq(estimates.orgId, principal.orgId), eq(estimates.id, id)))
        if (!held[0]) throw notFound('Estimate')
        if (!EDITABLE_ESTIMATE.has(held[0].status)) {
          throw conflict('This estimate has been approved and its discount is part of what was agreed.')
        }
        const result = await releaseCode({ tx, principal, kind: 'estimate', documentId: id, now: new Date().toISOString() })
        await writeAudit(tx, {
          actor: principal,
          action: 'update',
          entity: 'estimate',
          entityId: id,
          before: { released: true },
          after: { discountCodeId: null, discountHalalas: result.discountHalalas },
          ...metaOf(request),
        })
        return { estimateId: id, discountCodeId: null, discountHalalas: result.discountHalalas }
      })
    } catch (error) {
      throw capError(error)
    }
  })

  app.post('/invoices/:id/apply-discount-code', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'c')
    const { id } = request.params as { id: string }
    const input = parseBody(discountCodeApplyBody, request.body, 'Invalid discount code.')
    try {
      return await withTenant(deps.db, principal, async (tx) => {
        const held = await tx
          .select({
            id: invoices.id,
            code: invoices.code,
            customerId: invoices.customerId,
            discountCodeId: invoices.discountCodeId,
            status: invoices.status,
          })
          .from(invoices)
          .where(and(eq(invoices.orgId, principal.orgId), eq(invoices.id, id)))
          .for('update')
        const invoice = held[0]
        if (!invoice) throw notFound('Invoice')
        if (!EDITABLE_INVOICE.has(invoice.status)) {
          /* An issued invoice is a signed ZATCA document: its discount is inside
           * the hash and the QR. The answer is a credit note, which is the route
           * that already exists for changing money that has been reported. */
          throw conflict(
            'This invoice has been issued. Correct it with a credit note rather than by editing the signed document.',
          )
        }
        const applied = await applyCode({
          tx,
          principal,
          document: invoice,
          kind: 'invoice',
          code: input.code,
          now: new Date().toISOString(),
        })
        const after = await tx
          .select({
            subtotalHalalas: invoices.subtotalHalalas,
            discountHalalas: invoices.discountHalalas,
            taxHalalas: invoices.taxHalalas,
            totalHalalas: invoices.totalHalalas,
          })
          .from(invoices)
          .where(eq(invoices.id, id))
        await writeAudit(tx, {
          actor: principal,
          action: 'update',
          entity: 'invoice',
          entityId: id,
          before: { discountCodeId: invoice.discountCodeId },
          after: { discountCodeId: applied.code.id, discountHalalas: applied.discountHalalas },
          ...metaOf(request),
        })
        return { invoiceId: id, ...after[0], row: presentCode(applied.code) }
      })
    } catch (error) {
      throw capError(error)
    }
  })

  app.delete('/invoices/:id/apply-discount-code', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'c')
    const { id } = request.params as { id: string }
    try {
      return await withTenant(deps.db, principal, async (tx) => {
        const held = await tx
          .select({ status: invoices.status })
          .from(invoices)
          .where(and(eq(invoices.orgId, principal.orgId), eq(invoices.id, id)))
        if (!held[0]) throw notFound('Invoice')
        if (!EDITABLE_INVOICE.has(held[0].status)) {
          throw conflict('This invoice has been issued and cannot change.')
        }
        const result = await releaseCode({ tx, principal, kind: 'invoice', documentId: id, now: new Date().toISOString() })
        await writeAudit(tx, {
          actor: principal,
          action: 'update',
          entity: 'invoice',
          entityId: id,
          before: { released: true },
          after: { discountCodeId: null, discountHalalas: result.discountHalalas },
          ...metaOf(request),
        })
        return { invoiceId: id, discountCodeId: null, discountHalalas: result.discountHalalas }
      })
    } catch (error) {
      throw capError(error)
    }
  })
}