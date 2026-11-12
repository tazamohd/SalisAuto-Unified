/** The workshop's partner relationships - the client half of
 *  `GET|POST /partner-links`, `GET /partner-directory`,
 *  `POST /partner-links/:id/respond|revoke` and `POST|DELETE
 *  /partner-links/:id/vendor` (`server/src/partner/workshop-routes.ts`,
 *  `server/src/partner/supplier/vendor-link-routes.ts`).
 *
 *  Live only. A fixture that listed insurers or fleets, or claimed a link was
 *  active, would be a statement about a business relationship that nothing
 *  backs, so with no API configured `workshopPartnersApi` is null and the
 *  screens say so.
 *
 *  Types are the contract's, imported type-only so the app takes no runtime
 *  dependency on zod. Imported directly by its screens rather than through
 *  `../repository`, which the entry chunk pulls in whole. */
import type {
  PartnerDirectoryEntry,
  PartnerKind,
  SupplierVendorDetachReply,
  SupplierVendorLinkReply,
  WorkshopPartnerDirectoryReply,
  WorkshopPartnerLink,
  WorkshopPartnerLinkChange,
  WorkshopPartnerLinksReply,
} from '@contract'
import { API_URL } from './active'
import { request } from './http'

export type {
  PartnerDirectoryEntry,
  PartnerKind,
  SupplierVendorDetachReply,
  SupplierVendorLinkReply,
  WorkshopPartnerLink,
  WorkshopPartnerLinkChange,
}

export interface WorkshopPartnersApi {
  links(): Promise<WorkshopPartnerLinksReply>
  directory(query: { q?: string; kind?: PartnerKind }): Promise<WorkshopPartnerDirectoryReply>
  invite(partnerOrgId: string): Promise<WorkshopPartnerLinkChange>
  respond(linkId: string, decision: 'accept' | 'decline'): Promise<WorkshopPartnerLinkChange>
  revoke(linkId: string): Promise<WorkshopPartnerLinkChange>
  /** Ties a linked supplier to a vendor record: the existing one named by
   *  `supplierId`, or a new one made from the partner when it is omitted. */
  attachVendor(linkId: string, supplierId?: string): Promise<SupplierVendorLinkReply>
  detachVendor(linkId: string): Promise<SupplierVendorDetachReply>
}

export function createWorkshopPartnersApi(baseUrl: string): WorkshopPartnersApi {
  const root = baseUrl.replace(/\/$/, '')
  const link = (id: string) => `${root}/partner-links/${encodeURIComponent(id)}`
  const post = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) })
  return {
    links() {
      return request<WorkshopPartnerLinksReply>(`${root}/partner-links`)
    },
    directory(query) {
      const params = new URLSearchParams()
      if (query.q) params.set('q', query.q)
      if (query.kind) params.set('kind', query.kind)
      const suffix = params.toString()
      return request<WorkshopPartnerDirectoryReply>(`${root}/partner-directory${suffix ? `?${suffix}` : ''}`)
    },
    invite(partnerOrgId) {
      return request<WorkshopPartnerLinkChange>(`${root}/partner-links`, post({ partnerOrgId }))
    },
    respond(linkId, decision) {
      return request<WorkshopPartnerLinkChange>(`${link(linkId)}/respond`, post({ decision }))
    },
    revoke(linkId) {
      return request<WorkshopPartnerLinkChange>(`${link(linkId)}/revoke`, post({}))
    },
    attachVendor(linkId, supplierId) {
      return request<SupplierVendorLinkReply>(`${link(linkId)}/vendor`, post(supplierId ? { supplierId } : {}))
    },
    detachVendor(linkId) {
      return request<SupplierVendorDetachReply>(`${link(linkId)}/vendor`, { method: 'DELETE' })
    },
  }
}

export const workshopPartnersApi: WorkshopPartnersApi | null = API_URL ? createWorkshopPartnersApi(API_URL) : null
