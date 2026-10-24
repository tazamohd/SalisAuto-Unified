/** Brand identity (V5-02 · P0-11) — the organization's logo, names, colours,
 *  type, stamp, signature, letterhead and per-branch printable details.
 *
 *    GET /brand-profile                      the profile (or null), every
 *                                            branch with its details, and the
 *                                            defaults the editor starts from
 *    PUT /brand-profile                      create or replace the profile
 *    PUT /brand-profile/branches/:branchId   a branch's printable details
 *
 *  **Why not the generic collection router:** the profile is a singleton per
 *  organization written with a null branch whatever the token names, and its
 *  save is a whole-form replace that must carry the version it was loaded at
 *  (a stale save is a 409). `org-settings.ts` makes the same choice for the
 *  same reasons.
 *
 *  **What a save can and cannot do.** The body is a strict schema from the
 *  contract: it has no field that names a ZATCA field or any locked block, a
 *  `layouts` key outside the three printable kinds is refused, and a layout can
 *  only place the optional blocks. Colours are `#RRGGBB` and must clear the
 *  contrast floor the contract sets. The four images must be live PNG / JPEG /
 *  WebP documents of this organization, at most 1 MB.
 *
 *  Gated on `admin:v` to read and `admin:e` to write, and the profile itself
 *  only by an org-wide scope — a branch manager edits their own branch's
 *  details, not the organization's identity.
 */
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { and, asc, eq, isNull } from 'drizzle-orm'
import {
  brandBranchUpsert,
  brandProfileUpsert,
  DEFAULT_BRAND_COLOURS,
  DEFAULT_LAYOUT,
  LOCKED_BLOCKS,
  OPTIONAL_BLOCKS,
  type BrandBranchView,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { branches, brandBranchDetails, brandProfiles } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, forbidden, notFound, versionConflict } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { assertBrandImage, loadProfile, presentProfile } from '../branding/assemble'
import type { RouteDeps } from './collections'

const MODULE = 'admin'
const BRANCH_SCOPES: readonly string[] = ['branch', 'own', 'self', 'assigned', 'external']
const orgWide = (p: Principal) => !BRANCH_SCOPES.includes(p.scope)

const IMAGE_FIELDS = ['logoDocumentId', 'stampDocumentId', 'signatureDocumentId', 'letterheadDocumentId'] as const

function parse<T>(schema: { safeParse(v: unknown): { success: true; data: T } | { success: false; error: { issues: Array<{ message: string; path: Array<string | number> }> } } }, body: unknown): T {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request.', issue?.path.join('.'))
  }
  return parsed.data
}

async function listBranches(tx: Tx, orgId: string): Promise<BrandBranchView[]> {
  const rows = await tx
    .select({ branch: branches, details: brandBranchDetails })
    .from(branches)
    .leftJoin(
      brandBranchDetails,
      and(eq(brandBranchDetails.branchId, branches.id), eq(brandBranchDetails.orgId, orgId), isNull(brandBranchDetails.deletedAt)),
    )
    .where(and(eq(branches.orgId, orgId), isNull(branches.deletedAt)))
    .orderBy(asc(branches.createdAt))
  return rows.map(({ branch, details }) => ({
    branchId: branch.id,
    branchName: branch.name,
    addressAr: details?.addressAr ?? null,
    addressEn: details?.addressEn ?? null,
    phone: details?.phone ?? null,
    email: details?.email ?? null,
    hoursAr: details?.hoursAr ?? null,
    hoursEn: details?.hoursEn ?? null,
  }))
}

export function registerBrandProfileRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/brand-profile', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, async (tx) => ({
      profile: await loadProfile(tx, principal.orgId),
      branches: await listBranches(tx, principal.orgId),
      defaults: {
        colours: DEFAULT_BRAND_COLOURS,
        layout: DEFAULT_LAYOUT,
        optionalBlocks: OPTIONAL_BLOCKS,
        lockedBlocks: LOCKED_BLOCKS,
      },
    }))
  })

  app.put('/brand-profile', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    if (!orgWide(principal)) throw forbidden('The brand identity is changed by an owner.')
    const input = parse(brandProfileUpsert, request.body)

    const result = await withTenant(deps.db, principal, async (tx) => {
      for (const field of IMAGE_FIELDS) {
        const id = input[field]
        if (id) await assertBrandImage(tx, principal.orgId, id, field)
      }
      const values = {
        nameAr: input.nameAr,
        nameEn: input.nameEn,
        taglineAr: input.taglineAr || null,
        taglineEn: input.taglineEn || null,
        primaryColour: input.primaryColour.toUpperCase(),
        accentColour: input.accentColour.toUpperCase(),
        textColour: input.textColour.toUpperCase(),
        fontFamily: input.fontFamily,
        baseFontPt: input.baseFontPt,
        paper: input.paper,
        headerAlign: input.headerAlign,
        logoDocumentId: input.logoDocumentId || null,
        stampDocumentId: input.stampDocumentId || null,
        signatureDocumentId: input.signatureDocumentId || null,
        letterheadDocumentId: input.letterheadDocumentId || null,
        signatoryNameAr: input.signatoryNameAr || null,
        signatoryNameEn: input.signatoryNameEn || null,
        signatoryTitleAr: input.signatoryTitleAr || null,
        signatoryTitleEn: input.signatoryTitleEn || null,
        footerNoteAr: input.footerNoteAr || null,
        footerNoteEn: input.footerNoteEn || null,
        layouts: input.layouts ?? {},
        updatedBy: principal.userId,
      }
      const [existing] = await tx
        .select()
        .from(brandProfiles)
        .where(and(eq(brandProfiles.orgId, principal.orgId), isNull(brandProfiles.deletedAt)))
        .limit(1)

      if (!existing) {
        if (input.expectedVersion !== undefined && input.expectedVersion !== 0) throw versionConflict()
        const [row] = await tx
          .insert(brandProfiles)
          .values({ id: ulid(), orgId: principal.orgId, branchId: null, createdBy: principal.userId, ...values })
          .returning()
        if (!row) throw notFound('Brand profile')
        await writeAudit(tx, { actor: principal, action: 'create', entity: 'brand_profile', entityId: row.id, after: row, ...metaOf(request) })
        return { row, created: true }
      }

      if (input.expectedVersion !== existing.version) throw versionConflict()
      const [row] = await tx
        .update(brandProfiles)
        .set(values)
        .where(and(eq(brandProfiles.id, existing.id), eq(brandProfiles.version, existing.version)))
        .returning()
      if (!row) throw versionConflict()
      await writeAudit(tx, { actor: principal, action: 'update', entity: 'brand_profile', entityId: row.id, before: existing, after: row, ...metaOf(request) })
      return { row, created: false }
    })
    reply.code(result.created ? 201 : 200)
    return presentProfile(result.row)
  })

  app.put('/brand-profile/branches/:branchId', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const { branchId } = request.params as { branchId: string }
    if (!orgWide(principal) && branchId !== principal.branchId) {
      throw forbidden('A branch-scoped role changes only its own branch details.')
    }
    const input = parse(brandBranchUpsert, request.body)

    const result = await withTenant(deps.db, principal, async (tx) => {
      const [branch] = await tx
        .select({ id: branches.id, name: branches.name })
        .from(branches)
        .where(and(eq(branches.id, branchId), eq(branches.orgId, principal.orgId), isNull(branches.deletedAt)))
        .limit(1)
      if (!branch) throw notFound('Branch')
      const values = {
        addressAr: input.addressAr || null,
        addressEn: input.addressEn || null,
        phone: input.phone || null,
        email: input.email || null,
        hoursAr: input.hoursAr || null,
        hoursEn: input.hoursEn || null,
        updatedBy: principal.userId,
      }
      const [existing] = await tx
        .select()
        .from(brandBranchDetails)
        .where(and(eq(brandBranchDetails.orgId, principal.orgId), eq(brandBranchDetails.branchId, branchId), isNull(brandBranchDetails.deletedAt)))
        .limit(1)
      if (!existing) {
        const [row] = await tx
          .insert(brandBranchDetails)
          .values({ id: ulid(), orgId: principal.orgId, branchId, createdBy: principal.userId, ...values })
          .returning()
        if (!row) throw notFound('Branch details')
        await writeAudit(tx, { actor: principal, action: 'create', entity: 'brand_branch_details', entityId: row.id, after: row, ...metaOf(request) })
        return { row, name: branch.name, created: true }
      }
      const [row] = await tx.update(brandBranchDetails).set(values).where(eq(brandBranchDetails.id, existing.id)).returning()
      if (!row) throw notFound('Branch details')
      await writeAudit(tx, { actor: principal, action: 'update', entity: 'brand_branch_details', entityId: row.id, before: existing, after: row, ...metaOf(request) })
      return { row, name: branch.name, created: false }
    })
    reply.code(result.created ? 201 : 200)
    const view: BrandBranchView = {
      branchId,
      branchName: result.name,
      addressAr: result.row.addressAr,
      addressEn: result.row.addressEn,
      phone: result.row.phone,
      email: result.row.email,
      hoursAr: result.row.hoursAr,
      hoursEn: result.row.hoursEn,
    }
    return view
  })
}
