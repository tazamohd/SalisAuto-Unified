/** Settlements to workshops.
 *
 *    GET  /partner/insurer/payments                          ready claims by workshop + batches
 *    POST /partner/insurer/payments/batches                  gather ready claims into a batch
 *    POST /partner/insurer/payments/batches/:id/approve      a DIFFERENT member approves it
 *    POST /partner/insurer/payments/batches/:id/paid         record the bank reference of a transfer
 *    POST /partner/insurer/payments/batches/:id/cancel       free its claims again
 *    POST /partner/insurer/payments/batches/:id/release      send to a bank - port, 503 today
 *    POST /partner/insurer/claims/:id/payment-correction     ask the workshop to correct an invoice
 *
 *  Nothing here moves money or reads a bank. «Paid» is a person recording the
 *  reference of a transfer made elsewhere, with their name on it. Releasing a
 *  batch to a bank goes through `PayoutRail`, which raises
 *  `GovAccessNotConfigured` until a rail exists. */
import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  insurerBatchCreateBody,
  insurerBatchPaidBody,
  insurerCorrectionBody,
  ulid as ulidSchema,
  type InsurerBatch,
  type InsurerPayments,
  type InsurerSettlementItem,
  type InsurerWorkshopSettlement,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Database } from '../../db/client'
import { insurerBatchItems, insurerClaimReviews, insurerPaymentBatches } from '../../db/schema'
import type { Tx } from '../../db/tenant'
import { GovAccessNotConfigured } from '../../gov/ports/document-verifier'
import { payoutRailFor } from '../../gov/ports/payout-rail'
import { conflict, externalDependencyUnavailable, notFound, ruleViolated } from '../../http/errors'
import { metaOf, principalOf } from '../../http/context'
import { requirePermission } from '../../security/permissions'
import { requirePartnerGrant, requirePartnerKind, withPartner, type PartnerContext } from '../context'
import { MODULE, memberNameOf, parse, recordEvent, settingsOf } from './shared'
import { settlementItems } from './settlement'

export interface InsurerPaymentDeps {
  db: Database
}

const idOf = (params: unknown): string => {
  const parsed = ulidSchema.safeParse((params as { id?: unknown }).id)
  if (!parsed.success) throw notFound('Batch')
  return parsed.data
}

async function batchesOf(tx: Tx, ctx: PartnerContext): Promise<InsurerBatch[]> {
  const batches = await tx
    .select()
    .from(insurerPaymentBatches)
    .where(and(eq(insurerPaymentBatches.partnerOrgId, ctx.partnerOrgId), isNull(insurerPaymentBatches.deletedAt)))
    .orderBy(sql`${insurerPaymentBatches.createdAt} desc`)
  if (!batches.length) return []
  const items = await tx
    .select({ batchId: insurerBatchItems.batchId, orgId: insurerBatchItems.orgId })
    .from(insurerBatchItems)
    .where(and(inArray(insurerBatchItems.batchId, batches.map((b) => b.id)), isNull(insurerBatchItems.deletedAt)))
  return batches.map((b) => {
    const mine = items.filter((i) => i.batchId === b.id)
    return {
      id: b.id,
      batchNumber: b.batchNumber,
      status: b.status as InsurerBatch['status'],
      totalHalalas: b.totalHalalas,
      workshopCount: new Set(mine.map((i) => i.orgId)).size,
      itemCount: mine.length,
      createdByName: b.createdByName,
      approvedByName: b.approvedByName,
      approvedAt: b.approvedAt ? b.approvedAt.toISOString() : null,
      paidAt: b.paidAt ? b.paidAt.toISOString() : null,
      paymentReference: b.paymentReference,
      createdAt: b.createdAt.toISOString(),
    }
  })
}

export function registerInsurerPaymentRoutes(app: FastifyInstance, deps: InsurerPaymentDeps): void {
  const { db } = deps

  async function inPartner<T>(
    request: Parameters<typeof principalOf>[0],
    run: (tx: Tx, ctx: PartnerContext, principal: ReturnType<typeof principalOf>) => Promise<T>,
  ): Promise<T> {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'x')
    return withPartner(db, principal, async (tx, ctx) => {
      requirePartnerKind(ctx, 'insurer')
      requirePartnerGrant(ctx, MODULE, 'x')
      return run(tx, ctx, principal)
    })
  }

  app.get('/partner/insurer/payments', async (request): Promise<InsurerPayments> => {
    return inPartner(request, async (tx, ctx) => {
      const items = await settlementItems(tx, ctx)
      const open = items
        .filter((i) => i.state === 'ready' || i.state === 'mismatch' || i.state === 'no_invoice')
        .map(({ invoiceId: _invoiceId, ...item }): InsurerSettlementItem => item)
      const byWorkshop = new Map<string, InsurerWorkshopSettlement>()
      for (const item of open) {
        const group =
          byWorkshop.get(item.workshopOrgId) ??
          { workshopOrgId: item.workshopOrgId, workshopName: item.workshopName, items: [], readyHalalas: 0 }
        group.items.push(item)
        if (item.state === 'ready') group.readyHalalas += item.payableHalalas
        byWorkshop.set(item.workshopOrgId, group)
      }
      return {
        ready: [...byWorkshop.values()].sort((a, b) => b.readyHalalas - a.readyHalalas),
        batches: await batchesOf(tx, ctx),
        paymentTermsDays: (await settingsOf(tx, ctx)).paymentTermsDays,
      }
    })
  })

  app.post('/partner/insurer/payments/batches', async (request, reply) => {
    const body = parse(insurerBatchCreateBody, request.body)
    const created = await inPartner(request, async (tx, ctx, principal) => {
      const wanted = new Set(body.reviewIds)
      if (wanted.size !== body.reviewIds.length) throw ruleViolated('A claim can be in a batch only once.', 'reviewIds')
      const items = (await settlementItems(tx, ctx)).filter((i) => wanted.has(i.reviewId))
      if (items.length !== wanted.size) throw notFound('Claim')
      const notReady = items.find((i) => i.state !== 'ready')
      if (notReady) {
        throw ruleViolated(`Claim ${notReady.claimRef} is not ready to pay (${notReady.state.replace('_', ' ')}).`, 'reviewIds')
      }
      const total = items.reduce((a, i) => a + i.payableHalalas, 0)
      const actor = await memberNameOf(tx, ctx)
      const year = new Date().getUTCFullYear()
      const [{ n }] = await tx.execute<{ n: number }>(
        sql`select count(*)::int as n from insurer_payment_batches where partner_org_id = ${ctx.partnerOrgId} and extract(year from created_at) = ${year}`,
      )
      const batchNumber = `PAY-${String(year).slice(-2)}-${String((n ?? 0) + 1).padStart(4, '0')}`
      const batchId = ulid()
      try {
        await tx.insert(insurerPaymentBatches).values({
          id: batchId,
          orgId: principal.orgId,
          partnerOrgId: ctx.partnerOrgId,
          batchNumber,
          status: 'draft',
          totalHalalas: total,
          createdByMemberId: ctx.memberId,
          createdByName: actor,
          createdBy: ctx.userId,
          updatedBy: ctx.userId,
        })
      } catch (cause) {
        if ((cause as { code?: string; cause?: { code?: string } }).cause?.code === '23505') {
          throw conflict('Another batch was created at the same moment. Try again.')
        }
        throw cause
      }
      const reviews = await tx
        .select({ id: insurerClaimReviews.id, orgId: insurerClaimReviews.orgId })
        .from(insurerClaimReviews)
        .where(inArray(insurerClaimReviews.id, [...wanted]))
      for (const item of items) {
        const review = reviews.find((r) => r.id === item.reviewId)!
        await tx.insert(insurerBatchItems).values({
          id: ulid(),
          orgId: review.orgId,
          batchId,
          reviewId: item.reviewId,
          insurerPartnerId: ctx.partnerOrgId,
          invoiceId: item.invoiceId!,
          amountHalalas: item.payableHalalas,
          createdBy: ctx.userId,
          updatedBy: ctx.userId,
        })
        await recordEvent(tx, ctx, review, actor, 'batched', { note: batchNumber, amountHalalas: item.payableHalalas })
      }
      await writeAudit(tx, { actor: principal, action: 'create', entity: 'insurer_payment_batch', entityId: batchId, after: { batchNumber, totalHalalas: total, count: items.length }, ...metaOf(request) })
      return { id: batchId, batchNumber, totalHalalas: total, itemCount: items.length }
    })
    return reply.code(201).send(created)
  })

  async function loadBatch(tx: Tx, ctx: PartnerContext, id: string) {
    const [batch] = await tx
      .select()
      .from(insurerPaymentBatches)
      .where(and(eq(insurerPaymentBatches.id, id), eq(insurerPaymentBatches.partnerOrgId, ctx.partnerOrgId), isNull(insurerPaymentBatches.deletedAt)))
      .limit(1)
    if (!batch) throw notFound('Batch')
    return batch
  }

  app.post('/partner/insurer/payments/batches/:id/approve', async (request) => {
    const id = idOf(request.params)
    return inPartner(request, async (tx, ctx, principal) => {
      const batch = await loadBatch(tx, ctx, id)
      if (batch.status !== 'draft') throw conflict('Only a draft batch can be approved.')
      if (batch.createdByMemberId === ctx.memberId) {
        throw ruleViolated('A batch must be approved by someone other than the person who created it.', 'approver')
      }
      const actor = await memberNameOf(tx, ctx)
      const [next] = await tx
        .update(insurerPaymentBatches)
        .set({ status: 'approved', approvedByMemberId: ctx.memberId, approvedByName: actor, approvedAt: new Date(), updatedBy: ctx.userId })
        .where(and(eq(insurerPaymentBatches.id, id), eq(insurerPaymentBatches.status, 'draft')))
        .returning()
      if (!next) throw conflict('This batch changed. Reload it.')
      await writeAudit(tx, { actor: principal, action: 'approve', entity: 'insurer_payment_batch', entityId: id, after: { batchNumber: batch.batchNumber }, ...metaOf(request) })
      return { id, status: next.status }
    })
  })

  app.post('/partner/insurer/payments/batches/:id/paid', async (request) => {
    const id = idOf(request.params)
    const body = parse(insurerBatchPaidBody, request.body)
    return inPartner(request, async (tx, ctx, principal) => {
      const batch = await loadBatch(tx, ctx, id)
      if (batch.status !== 'approved') throw conflict('Only an approved batch can be recorded as paid.')
      if (body.paidOn > new Date().toISOString().slice(0, 10)) {
        throw ruleViolated('The payment date cannot be in the future.', 'paidOn')
      }
      const now = new Date()
      const [next] = await tx
        .update(insurerPaymentBatches)
        .set({ status: 'paid', paidAt: now, paidOn: body.paidOn, paymentReference: body.reference, updatedBy: ctx.userId })
        .where(and(eq(insurerPaymentBatches.id, id), eq(insurerPaymentBatches.status, 'approved')))
        .returning()
      if (!next) throw conflict('This batch changed. Reload it.')
      const items = await tx
        .update(insurerBatchItems)
        .set({ paidAt: now, paymentReference: body.reference, updatedBy: ctx.userId })
        .where(and(eq(insurerBatchItems.batchId, id), isNull(insurerBatchItems.deletedAt)))
        .returning({ reviewId: insurerBatchItems.reviewId, orgId: insurerBatchItems.orgId, amount: insurerBatchItems.amountHalalas })
      const actor = await memberNameOf(tx, ctx)
      for (const item of items) {
        await recordEvent(tx, ctx, { id: item.reviewId, orgId: item.orgId }, actor, 'paid', { note: body.reference, amountHalalas: item.amount })
      }
      await writeAudit(tx, { actor: principal, action: 'pay', entity: 'insurer_payment_batch', entityId: id, after: { reference: body.reference, paidOn: body.paidOn }, ...metaOf(request) })
      return { id, status: next.status }
    })
  })

  app.post('/partner/insurer/payments/batches/:id/cancel', async (request) => {
    const id = idOf(request.params)
    return inPartner(request, async (tx, ctx, principal) => {
      const batch = await loadBatch(tx, ctx, id)
      if (batch.status !== 'draft' && batch.status !== 'approved') throw conflict('A paid or cancelled batch cannot be cancelled.')
      const [next] = await tx
        .update(insurerPaymentBatches)
        .set({ status: 'cancelled', updatedBy: ctx.userId })
        .where(and(eq(insurerPaymentBatches.id, id), inArray(insurerPaymentBatches.status, ['draft', 'approved'])))
        .returning()
      if (!next) throw conflict('This batch changed. Reload it.')
      await tx
        .update(insurerBatchItems)
        .set({ deletedAt: new Date(), updatedBy: ctx.userId })
        .where(and(eq(insurerBatchItems.batchId, id), isNull(insurerBatchItems.deletedAt)))
      await writeAudit(tx, { actor: principal, action: 'cancel', entity: 'insurer_payment_batch', entityId: id, after: { batchNumber: batch.batchNumber }, ...metaOf(request) })
      return { id, status: next.status }
    })
  })

  app.post('/partner/insurer/payments/batches/:id/release', async (request) => {
    const id = idOf(request.params)
    return inPartner(request, async (tx, ctx) => {
      const batch = await loadBatch(tx, ctx, id)
      if (batch.status !== 'approved') throw conflict('Only an approved batch can be sent to a bank.')
      const items = await tx
        .select()
        .from(insurerBatchItems)
        .where(and(eq(insurerBatchItems.batchId, id), isNull(insurerBatchItems.deletedAt)))
      try {
        return await payoutRailFor('bank_file').release(
          items.map((i) => ({ batchNumber: batch.batchNumber, beneficiaryOrgId: i.orgId, amountHalalas: i.amountHalalas })),
        )
      } catch (cause) {
        if (cause instanceof GovAccessNotConfigured) {
          throw externalDependencyUnavailable(cause.messageEn, { en: cause.messageEn, ar: cause.messageAr })
        }
        throw cause
      }
    })
  })

  app.post('/partner/insurer/claims/:id/payment-correction', async (request) => {
    const reviewId = idOf(request.params)
    const body = parse(insurerCorrectionBody, request.body)
    return inPartner(request, async (tx, ctx, principal) => {
      const item = (await settlementItems(tx, ctx)).find((i) => i.reviewId === reviewId)
      if (!item) throw notFound('Claim')
      if (item.state !== 'mismatch') throw conflict('This claim has no invoice difference to correct.')
      const [review] = await tx
        .select({ id: insurerClaimReviews.id, orgId: insurerClaimReviews.orgId })
        .from(insurerClaimReviews)
        .where(eq(insurerClaimReviews.id, reviewId))
        .limit(1)
      if (!review) throw notFound('Claim')
      const actor = await memberNameOf(tx, ctx)
      await recordEvent(tx, ctx, review, actor, 'payment_correction_requested', {
        note: body.note ?? null,
        amountHalalas: Math.abs(item.differenceHalalas ?? 0),
      })
      await writeAudit(tx, { actor: principal, action: 'command', entity: 'insurer_claim_review', entityId: reviewId, after: { command: 'request_correction', differenceHalalas: item.differenceHalalas }, ...metaOf(request) })
      return { id: reviewId, requested: true }
    })
  })
}
