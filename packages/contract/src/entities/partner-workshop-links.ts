/** The workshop's side of its partner relationships - what
 *  `GET /partner-links`, `GET /partner-directory`, `POST /partner-links`,
 *  `POST /partner-links/:id/respond|revoke` and `POST|DELETE
 *  /partner-links/:id/vendor` answer to the workshop's own staff
 *  (`server/src/partner/workshop-routes.ts`,
 *  `server/src/partner/supplier/vendor-link-routes.ts`).
 *
 *  The request bodies (`partnerLinkInviteByWorkshop`, `partnerLinkRespond`,
 *  `supplierVendorLink`) already live beside the partner side; this file holds
 *  only the replies. A workshop sees its link rows without the workshop's own
 *  name and slug (it is the workshop), so this is not `partnerWorkshopLink`. */
import { z } from 'zod'
import { isoDateTime, ulid } from '../primitives'
import { partnerDirectoryEntry, partnerKind, partnerLinkInitiator, partnerLinkStatus } from './partner'

export const workshopPartnerLink = z.object({
  id: ulid,
  partnerOrgId: ulid,
  partnerName: z.string(),
  partnerKind: partnerKind,
  workshopOrgId: ulid,
  status: partnerLinkStatus,
  initiatedBy: partnerLinkInitiator,
  invitedByName: z.string().nullable(),
  respondedAt: isoDateTime.nullable(),
  createdAt: isoDateTime,
  /** The workshop's vendor-of-record `suppliers` row that points at this
   *  partner; null when none is tied, and always null for a non-supplier. */
  vendorSupplierId: ulid.nullable(),
})
export type WorkshopPartnerLink = z.infer<typeof workshopPartnerLink>

export const workshopPartnerLinksReply = z.object({ links: z.array(workshopPartnerLink) })
export type WorkshopPartnerLinksReply = z.infer<typeof workshopPartnerLinksReply>

export const workshopPartnerDirectoryReply = z.object({ partners: z.array(partnerDirectoryEntry) })
export type WorkshopPartnerDirectoryReply = z.infer<typeof workshopPartnerDirectoryReply>

/** `POST /partner-links` (201), `.../respond` and `.../revoke`. */
export const workshopPartnerLinkChange = z.object({ id: ulid, status: partnerLinkStatus })
export type WorkshopPartnerLinkChange = z.infer<typeof workshopPartnerLinkChange>

/** `POST /partner-links/:id/vendor` (201 when a vendor record was created,
 *  200 when one was already tied or an existing one was attached). */
export const supplierVendorLinkReply = z.object({ supplierId: ulid, created: z.boolean() })
export type SupplierVendorLinkReply = z.infer<typeof supplierVendorLinkReply>

/** `DELETE /partner-links/:id/vendor`. */
export const supplierVendorDetachReply = z.object({ detached: z.number().int().min(0) })
export type SupplierVendorDetachReply = z.infer<typeof supplierVendorDetachReply>
