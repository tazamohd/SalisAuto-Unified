/** Row → contract shape for the partner entities. One place, so the public
 *  application routes, the platform review and the partner's own routes cannot
 *  disagree about what a field is called or leave an internal column (the
 *  token hash, the storage key) in a response. */
import {
  PARTNER_REQUIRED_DOCUMENTS,
  type PartnerApplication,
  type PartnerInvite,
  type PartnerInviteStatus,
  type PartnerKind,
  type PartnerMemberScope,
  type PartnerOrganization,
  type PartnerRole,
} from '@salis/contract'
import type {
  organizations,
  partnerApplicationDocuments,
  partnerApplications,
  partnerInvites,
  partnerOrganizations,
} from '../db/schema'

export const iso = (d: Date | null): string | null => (d ? d.toISOString() : null)

export function scopeOf(raw: { vehicleIds?: string[]; label?: string } | null): PartnerMemberScope {
  return { vehicleIds: raw?.vehicleIds ?? [], ...(raw?.label ? { label: raw.label } : {}) }
}

export function presentApplication(
  row: typeof partnerApplications.$inferSelect,
  documents: ReadonlyArray<typeof partnerApplicationDocuments.$inferSelect>,
): PartnerApplication {
  return {
    id: row.id,
    kind: row.kind as PartnerKind,
    name: row.name,
    nameAr: row.nameAr,
    crNumber: row.crNumber,
    vatNumber: row.vatNumber,
    city: row.city,
    address: row.address,
    contactName: row.contactName,
    contactEmail: row.contactEmail,
    contactPhone: row.contactPhone,
    status: row.status as PartnerApplication['status'],
    decisionNote: row.decisionNote,
    submittedAt: iso(row.submittedAt),
    decidedAt: iso(row.decidedAt),
    requiredDocuments: [...PARTNER_REQUIRED_DOCUMENTS[row.kind as PartnerKind]],
    documents: documents.map((d) => ({
      id: d.id,
      type: d.docType as PartnerApplication['documents'][number]['type'],
      fileName: d.fileName,
      contentType: d.contentType,
      sizeBytes: d.sizeBytes,
      uploadedAt: d.updatedAt.toISOString(),
    })),
    createdAt: row.createdAt.toISOString(),
  }
}

export function presentOrganization(
  row: typeof partnerOrganizations.$inferSelect,
  slug: string,
): PartnerOrganization {
  return {
    id: row.id,
    orgId: row.orgId,
    kind: row.kind as PartnerKind,
    name: row.name,
    nameAr: row.nameAr,
    crNumber: row.crNumber,
    vatNumber: row.vatNumber,
    city: row.city,
    status: row.status as PartnerOrganization['status'],
    slug,
    createdAt: row.createdAt.toISOString(),
  }
}

export function inviteStatus(row: typeof partnerInvites.$inferSelect, now = new Date()): PartnerInviteStatus {
  if (row.acceptedAt) return 'accepted'
  if (row.revokedAt) return 'revoked'
  return row.expiresAt.getTime() <= now.getTime() ? 'expired' : 'pending'
}

export function presentInvite(row: typeof partnerInvites.$inferSelect): PartnerInvite {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.partnerRole as PartnerRole,
    approvalLimitHalalas: row.approvalLimitHalalas,
    requestLimitHalalas: row.requestLimitHalalas,
    scope: scopeOf(row.scope),
    status: inviteStatus(row),
    expiresAt: row.expiresAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
  }
}

export type OrganizationRow = typeof organizations.$inferSelect
