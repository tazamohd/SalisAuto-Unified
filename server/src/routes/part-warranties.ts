/** Customer part warranties and supplier/OEM warranty claims (GL-07).
 *
 *    POST /job-cards/:id/part-warranties          record a replaced part on a job card
 *    POST /part-warranties/:id/photos?kind=new|old  the new part before fitting, the old one removed
 *    POST /part-warranties/:id/close              close the part line (pending -> fitted)
 *    POST /part-warranties/:id/claims             raise a claim against the supplier or the OEM
 *    POST /part-warranty-claims/:id/transition    move a claim along its lifecycle
 *    GET  /part-warranty-settings                 is the photo rule on for this garage?
 *    PUT  /part-warranty-settings                 switch it (an org-wide `settings:e` holder)
 *
 *  The two collections are read through the generic router
 *  (`registry-workshop-ops.ts`); every write is here, because each one reads
 *  another row first. A part line takes its job card, vehicle and customer
 *  from the job card in the URL — never from a body — and an invoice line is
 *  accepted only if it belongs to an invoice raised on that same job card.
 *
 *  **The photo rule.** `feature_flags` row `PART_WARRANTY_PHOTOS_FLAG` (0089).
 *  When it is stored `true`, the close refuses a line that lacks a `part_new`
 *  or a `part_old` photo, with a 422 naming what is missing. No row, or a
 *  stored `false`, leaves photos optional — the behaviour before the flag. The
 *  close takes the line `FOR UPDATE` and moves it with a conditional `UPDATE
 *  ... WHERE status = 'pending'`, so two closes produce one fitted line and one
 *  conflict, and a photo upload cannot land on a line mid-close.
 *
 *  Every lookup runs under the caller's RLS, so another tenant's job card,
 *  line, invoice line, part or supplier is a 404 — never a 403.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  PART_PHOTO_PURPOSE,
  PART_WARRANTY_PHOTOS_FLAG,
  missingPartPhotos,
  partPhotoKind,
  partWarrantyClaimCreate,
  partWarrantyClaimTransition,
  partWarrantyCreate,
  partWarrantySettings,
  type PartPhotoKind,
} from '@salis/contract'
import { checkTransition } from '@salis/contract/rules'
import { writeAudit } from '../audit/audit'
import {
  customerPartWarranties,
  featureFlags,
  invoiceLines,
  invoices,
  partWarrantyClaims,
  parts,
  suppliers,
  workshopPhotos,
} from '../db/schema'
import { nextDocumentCode } from '../db/document-sequences'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest, conflict, forbidden, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { findOne } from '../query'
import { requirePermission } from '../security/permissions'
import type { MediaStore } from '../storage/media'
import { acceptWorkshopPhoto } from '../storage/workshop-photos'
import { presentRow, type RouteDeps } from './collections'
import { def, parseBody, requireAnyPermission } from './workshop-ops/shared'
import { assertTransition } from '../writers'

export interface PartWarrantyDeps extends RouteDeps {
  mediaStore: MediaStore
}

/** Scopes that speak for the whole organization. The photo rule is the
 *  garage's, not one branch's, so a branch-scoped manager may read it but not
 *  change it — the same line `org-settings.ts` draws for the org row. */
const ORG_WIDE_SCOPES: readonly string[] = ['all', 'platform']

type Row = Record<string, unknown>

/** The stored flag, or null when the garage has configured nothing. */
async function photosFlag(tx: Tx, orgId: string): Promise<boolean | null> {
  const [row] = await tx
    .select({ enabled: featureFlags.enabled })
    .from(featureFlags)
    .where(
      and(
        eq(featureFlags.orgId, orgId),
        eq(featureFlags.featureKey, PART_WARRANTY_PHOTOS_FLAG),
        isNull(featureFlags.deletedAt),
      ),
    )
    .limit(1)
  return row ? row.enabled : null
}

async function photoCounts(tx: Tx, partWarrantyId: string): Promise<Record<PartPhotoKind, number>> {
  const rows = await tx
    .select({ purpose: workshopPhotos.purpose, n: sql<number>`count(*)::int` })
    .from(workshopPhotos)
    .where(and(eq(workshopPhotos.partWarrantyId, partWarrantyId), isNull(workshopPhotos.deletedAt)))
    .groupBy(workshopPhotos.purpose)
  const byPurpose = new Map(rows.map((r) => [r.purpose, Number(r.n)]))
  return {
    new: byPurpose.get(PART_PHOTO_PURPOSE.new) ?? 0,
    old: byPurpose.get(PART_PHOTO_PURPOSE.old) ?? 0,
  }
}

/** The part line, locked for the rest of the transaction. RLS decides
 *  visibility, so a row the caller may not see is a 404 here too. */
async function lockWarranty(tx: Tx, id: string): Promise<Row> {
  const [row] = await tx
    .select()
    .from(customerPartWarranties)
    .where(and(eq(customerPartWarranties.id, id), isNull(customerPartWarranties.deletedAt)))
    .for('update')
    .limit(1)
  if (!row) throw notFound('Part warranty')
  return row as Row
}

/** A part or supplier the body names must be one the caller can see; RLS
 *  decides, so another tenant's id is the same 404 as one that never existed. */
async function requirePart(tx: Tx, id: string): Promise<void> {
  const [row] = await tx
    .select({ id: parts.id })
    .from(parts)
    .where(and(eq(parts.id, id), isNull(parts.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Part')
}

async function requireSupplier(tx: Tx, id: string): Promise<void> {
  const [row] = await tx
    .select({ id: suppliers.id })
    .from(suppliers)
    .where(and(eq(suppliers.id, id), isNull(suppliers.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Supplier')
}

const PHOTO_WORDS: Readonly<Record<PartPhotoKind, string>> = {
  new: 'a photo of the new part before fitting',
  old: 'a photo of the old part removed',
}

export function registerPartWarrantyRoutes(app: FastifyInstance, deps: PartWarrantyDeps): void {
  /** `POST /job-cards/:id/part-warranties` — a replaced part, on its job card. */
  app.post('/job-cards/:id/part-warranties', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    const { id: jobRef } = request.params as { id: string }
    const body = parseBody(partWarrantyCreate, request.body, 'Invalid part warranty.')

    const created = await withTenant(deps.db, principal, async (tx) => {
      const job = await findOne(tx, def('jobs'), jobRef)
      const jobCardId = String(job.id)
      if (job.stage === 'closed') {
        throw conflict('This job card is closed. A part fitted on a later visit belongs on that visit’s job card.')
      }

      let partNumber = body.partNumber
      let partName = body.partName
      if (body.invoiceLineId) {
        const [line] = await tx
          .select({ kind: invoiceLines.kind, partSku: invoiceLines.partSku, description: invoiceLines.description })
          .from(invoiceLines)
          .innerJoin(invoices, eq(invoices.id, invoiceLines.invoiceId))
          .where(
            and(
              eq(invoiceLines.id, body.invoiceLineId),
              eq(invoices.jobCardId, jobCardId),
              isNull(invoiceLines.deletedAt),
              isNull(invoices.deletedAt),
            ),
          )
          .limit(1)
        /* A line on another job card's invoice is as absent as one in another
         * tenant: the warranty must name what this car was billed for. */
        if (!line) throw notFound('Invoice line')
        if (line.kind !== 'part') throw ruleViolated('Only a part line on the invoice carries a part warranty.', 'invoiceLineId')
        partNumber ??= line.partSku ?? undefined
        partName ??= line.description
      }
      if (!partNumber) throw badRequest('The invoice line has no part number; enter the part number as invoiced.', 'partNumber')
      if (!partName) throw badRequest('Name the part.', 'partName')
      if (body.partId) await requirePart(tx, body.partId)
      if (body.supplierId) await requireSupplier(tx, body.supplierId)

      const [row] = await tx
        .insert(customerPartWarranties)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: (job.branchId as string | null) ?? principal.branchId,
          jobCardId,
          jobCardCode: String(job.code),
          vehicleId: (job.vehicleId as string | null) ?? null,
          vehicleLabel: String(job.vehicleLabel),
          customerId: (job.customerId as string | null) ?? null,
          invoiceLineId: body.invoiceLineId ?? null,
          partId: body.partId ?? null,
          supplierId: body.supplierId ?? null,
          partNumber,
          partName,
          serialNumber: body.serialNumber ?? null,
          manufactureDate: body.manufactureDate ?? null,
          warrantyStart: body.warrantyStart,
          warrantyEnd: body.warrantyEnd,
          labourWarrantyEnd: body.labourWarrantyEnd ?? null,
          status: 'pending',
          notes: body.notes ?? null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Part warranty')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'part_warranty',
        entityId: row.id,
        after: row,
        ...metaOf(request),
      })
      return presentRow(def('partWarranties'), principal, row as Row)
    })
    reply.code(201)
    return created
  })

  /** `POST /part-warranties/:id/photos?kind=new|old`. `jobcards:e` or `a`, as
   *  the QC photo is: the technician photographs the part, and a QC inspector
   *  may add what they checked. Only while the line is open — a photo of the
   *  new part "before fitting" taken after the line closed would not be one. */
  app.post('/part-warranties/:id/photos', async (request, reply) => {
    const principal = principalOf(request)
    requireAnyPermission(principal, [
      ['jobcards', 'e'],
      ['jobcards', 'a'],
    ])
    const { id } = request.params as { id: string }
    const query = request.query as { kind?: unknown; caption?: unknown }
    const kind = partPhotoKind.safeParse(query.kind)
    if (!kind.success) throw badRequest('Say which photo this is: kind=new or kind=old.', 'kind')
    const caption = String(query.caption ?? '').slice(0, 200) || null
    const photo = await acceptWorkshopPhoto(await request.file())

    const created = await withTenant(deps.db, principal, async (tx) => {
      const warranty = await lockWarranty(tx, id)
      if (warranty.status !== 'pending') {
        throw conflict('This part line is already closed; its photos are part of the record.')
      }
      const { storageKey, sizeBytes } = await deps.mediaStore.save({
        orgId: principal.orgId,
        mimeType: photo.mimeType,
        bytes: photo.bytes,
      })
      const [row] = await tx
        .insert(workshopPhotos)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: (warranty.branchId as string | null) ?? principal.branchId,
          purpose: PART_PHOTO_PURPOSE[kind.data],
          jobCardId: String(warranty.jobCardId),
          partWarrantyId: String(warranty.id),
          caption,
          storageKey,
          mimeType: photo.mimeType,
          sizeBytes,
          uploadedBy: principal.userId,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Workshop photo')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'workshop_photo',
        entityId: row.id,
        after: row,
        ...metaOf(request),
      })
      return presentRow(def('workshopPhotos'), principal, row as Row)
    })
    reply.code(201)
    return created
  })

  /** `POST /part-warranties/:id/close` — the part is on the car. */
  app.post('/part-warranties/:id/close', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const warranty = await lockWarranty(tx, id)
      if (warranty.status === 'fitted') throw conflict('This part line is already closed.')
      assertTransition('partWarranty', String(warranty.status), 'fitted')

      const required = (await photosFlag(tx, principal.orgId)) === true
      const missing = missingPartPhotos(required, await photoCounts(tx, String(warranty.id)))
      if (missing.length > 0) {
        throw ruleViolated(
          `This garage requires part photos before a part line is closed. Add ${missing.map((k) => PHOTO_WORDS[k]).join(' and ')}.`,
          'photos',
        )
      }

      const [closed] = await tx
        .update(customerPartWarranties)
        .set({ status: 'fitted', fittedAt: new Date(), fittedBy: principal.userId, updatedBy: principal.userId, updatedAt: new Date() })
        .where(and(eq(customerPartWarranties.id, String(warranty.id)), eq(customerPartWarranties.status, 'pending')))
        .returning()
      if (!closed) throw conflict('This part line is already closed.')
      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'part_warranty',
        entityId: closed.id,
        before: warranty,
        after: closed,
        reason: required ? 'part fitted; required photos present' : 'part fitted',
        ...metaOf(request),
      })
      return presentRow(def('partWarranties'), principal, closed as Row)
    })
  })

  /** `POST /part-warranties/:id/claims` — against the supplier or the OEM.
   *  `procurement:c`: recovering a failed part's cost is the buying side's
   *  work, and the roles that hold it (owner, manager, parts, procurement)
   *  are the ones who talk to suppliers. */
  app.post('/part-warranties/:id/claims', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'procurement', 'c')
    const { id } = request.params as { id: string }
    const body = parseBody(partWarrantyClaimCreate, request.body, 'Invalid warranty claim.')

    const created = await withTenant(deps.db, principal, async (tx) => {
      const warranty = await findOne(tx, def('partWarranties'), id)
      if (warranty.status !== 'fitted') {
        throw ruleViolated('A claim is raised on a part that was fitted. Close the part line first.', 'status')
      }
      let supplierId: string | null = null
      if (body.claimAgainst === 'supplier') {
        supplierId = body.supplierId ?? (warranty.supplierId as string | null) ?? null
        if (!supplierId) throw badRequest('Choose the supplier the claim is against.', 'supplierId')
        await requireSupplier(tx, supplierId)
      }
      const claimNumber = await nextDocumentCode(tx, 'PWC', { yearly: false })
      const [row] = await tx
        .insert(partWarrantyClaims)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: (warranty.branchId as string | null) ?? principal.branchId,
          claimNumber,
          partWarrantyId: String(warranty.id),
          claimAgainst: body.claimAgainst,
          supplierId,
          oemName: body.claimAgainst === 'oem' ? (body.oemName ?? null) : null,
          reason: body.reason,
          status: 'draft',
          claimedHalalas: body.claimedHalalas ?? 0,
          externalReference: body.externalReference ?? null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Warranty claim')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'part_warranty_claim',
        entityId: row.id,
        after: row,
        ...metaOf(request),
      })
      return presentRow(def('partWarrantyClaims'), principal, row as Row)
    })
    reply.code(201)
    return created
  })

  /** `POST /part-warranty-claims/:id/transition` — `procurement:e` or `a`:
   *  a manager holds `a` and no `e` there, and records the supplier's answer. */
  app.post('/part-warranty-claims/:id/transition', async (request) => {
    const principal = principalOf(request)
    requireAnyPermission(principal, [
      ['procurement', 'e'],
      ['procurement', 'a'],
    ])
    const { id } = request.params as { id: string }
    const body = parseBody(partWarrantyClaimTransition, request.body, 'Invalid claim transition.')

    return withTenant(deps.db, principal, async (tx) => {
      const resolved = await findOne(tx, def('partWarrantyClaims'), id)
      const [claim] = await tx
        .select()
        .from(partWarrantyClaims)
        .where(eq(partWarrantyClaims.id, String(resolved.id)))
        .for('update')
        .limit(1)
      if (!claim) throw notFound('Warranty claim')
      if (claim.status === body.to) throw conflict(`This claim is already ${body.to}.`)
      const failure = checkTransition('partWarrantyClaim', claim.status, body.to, { allowSame: false })
      if (failure) throw ruleViolated(failure.message, 'to')

      const now = new Date()
      const [moved] = await tx
        .update(partWarrantyClaims)
        .set({
          status: body.to,
          ...(body.to === 'submitted' ? { submittedAt: now } : {}),
          ...(body.to === 'accepted' || body.to === 'rejected' ? { decidedAt: now } : {}),
          ...(body.to === 'settled'
            ? { settledAt: now, settlementKind: body.settlementKind, recoveredHalalas: body.recoveredHalalas ?? null }
            : {}),
          ...(body.notes ? { decisionNotes: body.notes } : {}),
          ...(body.externalReference ? { externalReference: body.externalReference } : {}),
          updatedBy: principal.userId,
          updatedAt: now,
        })
        .where(and(eq(partWarrantyClaims.id, claim.id), eq(partWarrantyClaims.status, claim.status)))
        .returning()
      if (!moved) throw conflict('This claim changed while you were moving it. Reload and try again.')
      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'part_warranty_claim',
        entityId: moved.id,
        before: claim,
        after: moved,
        reason: body.notes ?? null,
        ...metaOf(request),
      })
      return presentRow(def('partWarrantyClaims'), principal, moved as Row)
    })
  })

  /** `GET /part-warranty-settings` — any staff member who works part lines
   *  needs to know whether the close will ask for photos. `configured: false`
   *  is the absent row: photos are optional. */
  app.get('/part-warranty-settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const stored = await withTenant(deps.db, principal, (tx) => photosFlag(tx, principal.orgId))
    return { photosRequired: stored === true, configured: stored !== null }
  })

  /** `PUT /part-warranty-settings` — switch the photo rule. */
  app.put('/part-warranty-settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'settings', 'e')
    if (!ORG_WIDE_SCOPES.includes(principal.scope)) {
      throw forbidden('The part photo rule is set for the whole organization.')
    }
    const body = parseBody(partWarrantySettings, request.body, 'Invalid part warranty settings.')

    return withTenant(deps.db, principal, async (tx) => {
      const [existing] = await tx
        .select()
        .from(featureFlags)
        .where(
          and(
            eq(featureFlags.orgId, principal.orgId),
            eq(featureFlags.featureKey, PART_WARRANTY_PHOTOS_FLAG),
            isNull(featureFlags.deletedAt),
          ),
        )
        .for('update')
        .limit(1)
      const row = existing
        ? (
            await tx
              .update(featureFlags)
              .set({ enabled: body.photosRequired, source: 'override', updatedBy: principal.userId, updatedAt: new Date() })
              .where(eq(featureFlags.id, existing.id))
              .returning()
          )[0]
        : (
            await tx
              .insert(featureFlags)
              .values({
                id: ulid(),
                orgId: principal.orgId,
                branchId: null,
                featureKey: PART_WARRANTY_PHOTOS_FLAG,
                enabled: body.photosRequired,
                source: 'override',
                createdBy: principal.userId,
                updatedBy: principal.userId,
              })
              .returning()
          )[0]
      if (!row) throw notFound('Feature flag')
      await writeAudit(tx, {
        actor: principal,
        action: existing ? 'update' : 'create',
        entity: 'feature_flag',
        entityId: row.id,
        ...(existing ? { before: existing } : {}),
        after: row,
        ...metaOf(request),
      })
      return { photosRequired: row.enabled, configured: true }
    })
  })
}

