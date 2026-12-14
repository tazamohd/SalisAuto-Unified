/** Brand identity (V5-02 · P0-11): reading the profile with every branch's
 *  printable details, saving the organization's profile, and saving one
 *  branch's details.
 *
 *  A profile save is a whole-form replace that must carry the version it was
 *  loaded at; a stale save is a 409, both before the write and again when the
 *  versioned update finds the row moved on. The four images must be live
 *  brand documents of this organization (`assertBrandImage`). Queries live in
 *  `brand-profile.repository.ts`; the grant (`admin:v` / `admin:e`) and the
 *  org-wide / own-branch scope checks are made by the route.
 */
import { ulid } from 'ulid'
import type { z } from 'zod'
import type { brandBranchUpsert, brandProfileUpsert, BrandBranchView } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import { assertBrandImage, loadProfile } from '../../branding/assemble'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { notFound, versionConflict } from '../../http/errors'
import * as repo from './brand-profile.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

const IMAGE_FIELDS = ['logoDocumentId', 'stampDocumentId', 'signatureDocumentId', 'letterheadDocumentId'] as const

/* ──────────────────────────────────────────────────────────────── reading */

async function branchViews(tx: Tx, orgId: string): Promise<BrandBranchView[]> {
  const rows = await repo.listBranchesWithDetails(tx, orgId)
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

/** The profile (or null) and every branch with its details, read in that order. */
export async function readBrandIdentity(tx: Tx, principal: Principal) {
  return {
    profile: await loadProfile(tx, principal.orgId),
    branches: await branchViews(tx, principal.orgId),
  }
}

/* ───────────────────────────────────────────────────────────────── saving */

/** Create the profile, or replace it at the version the editor loaded. */
export async function saveBrandIdentity(
  tx: Tx,
  principal: Principal,
  input: z.infer<typeof brandProfileUpsert>,
  meta: AuditMeta = {},
) {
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
  const existing = await repo.findProfile(tx, principal.orgId)

  if (!existing) {
    if (input.expectedVersion !== undefined && input.expectedVersion !== 0) throw versionConflict()
    const row = await repo.insertProfile(tx, {
      id: ulid(),
      orgId: principal.orgId,
      branchId: null,
      createdBy: principal.userId,
      ...values,
    })
    if (!row) throw notFound('Brand profile')
    await writeAudit(tx, { actor: principal, action: 'create', entity: 'brand_profile', entityId: row.id, after: row, ...meta })
    return { row, created: true }
  }

  if (input.expectedVersion !== existing.version) throw versionConflict()
  const row = await repo.updateProfileAtVersion(tx, existing.id, existing.version, values)
  if (!row) throw versionConflict()
  await writeAudit(tx, { actor: principal, action: 'update', entity: 'brand_profile', entityId: row.id, before: existing, after: row, ...meta })
  return { row, created: false }
}

/** Create or replace one branch's printable details. */
export async function saveBranchPrintDetails(
  tx: Tx,
  principal: Principal,
  branchId: string,
  input: z.infer<typeof brandBranchUpsert>,
  meta: AuditMeta = {},
) {
  const branch = await repo.findBranch(tx, principal.orgId, branchId)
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
  const existing = await repo.findBranchDetails(tx, principal.orgId, branchId)
  if (!existing) {
    const row = await repo.insertBranchDetails(tx, {
      id: ulid(),
      orgId: principal.orgId,
      branchId,
      createdBy: principal.userId,
      ...values,
    })
    if (!row) throw notFound('Branch details')
    await writeAudit(tx, { actor: principal, action: 'create', entity: 'brand_branch_details', entityId: row.id, after: row, ...meta })
    return { row, name: branch.name, created: true }
  }
  const row = await repo.updateBranchDetails(tx, existing.id, values)
  if (!row) throw notFound('Branch details')
  await writeAudit(tx, { actor: principal, action: 'update', entity: 'brand_branch_details', entityId: row.id, before: existing, after: row, ...meta })
  return { row, name: branch.name, created: false }
}
