/** Saved customer segments (V5-SEG) — the client half of
 *  `server/src/routes/customer-segments.ts`.
 *
 *  Live only. A segment is evaluated against the organization's own customers
 *  in the server's database, so a fixture build has no honest version of its
 *  members; `segmentsApi` is null without `VITE_API_URL` and the screen falls
 *  back to the read-only fixture list it always had.
 *
 *  The wire types are transcribed from `packages/contract/src/entities/
 *  customer-segment.ts` (the repository layer does not import the contract —
 *  see `apis-customer.ts`); `tests/unit/segments-contract-parity.test.ts` holds
 *  them to it.
 */
import { API_URL } from './active'
import { request } from './http'

export type SegmentChannel = 'email' | 'sms' | 'whatsapp'

export interface SegmentCriteria {
  customerType?: 'individual' | 'fleet'
  noVisitForDays?: number
  minTotalSpentHalalas?: number
  maxTotalSpentHalalas?: number
  minVehicleCount?: number
  servicedKeyword?: { text: string; withinMonths?: number }
  marketingConsentOn?: SegmentChannel
}

export interface SegmentView {
  id: string
  name: string
  criteria: SegmentCriteria | null
  legacyRules: string | null
  memberCount: number
  countedAt: string | null
  version: number
  summary: { ar: string; en: string } | null
}

export interface SegmentMember {
  customerId: string
  name: string
  type: 'individual' | 'fleet'
  vehicleCount: number
  totalSpentHalalas: number
  lastVisitAt: string | null
  marketingChannels: SegmentChannel[]
}

export interface SegmentPreview {
  count: number
  reachable: { email: number; sms: number; whatsapp: number }
  sample: SegmentMember[]
}

export interface SegmentMembersPage {
  total: number
  page: number
  pageSize: number
  rows: SegmentMember[]
}

export interface SegmentAudience {
  channel: SegmentChannel
  matched: number
  consented: number
  truncated: boolean
  recipients: Array<{ customerId: string; name: string; address: string }>
}

export interface SegmentUpsert {
  name: string
  criteria: SegmentCriteria
  expectedVersion?: number
}

export interface SegmentsApi {
  list(): Promise<{ rows: SegmentView[] }>
  get(id: string): Promise<{ segment: SegmentView; live: SegmentPreview | null }>
  create(input: SegmentUpsert): Promise<SegmentView>
  replace(id: string, input: SegmentUpsert): Promise<SegmentView>
  remove(id: string): Promise<void>
  preview(criteria: SegmentCriteria): Promise<SegmentPreview>
  members(id: string, page: number, pageSize: number): Promise<SegmentMembersPage>
  refresh(id: string): Promise<SegmentView>
  audience(id: string, channel: SegmentChannel): Promise<SegmentAudience>
}

export function createSegmentsApi(baseUrl: string): SegmentsApi {
  const root = `${baseUrl.replace(/\/$/, '')}/crm/customer-segments`
  const enc = encodeURIComponent
  const send = (method: string, body?: unknown) => ({ method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) })
  return {
    list: () => request<{ rows: SegmentView[] }>(root),
    get: (id) => request<{ segment: SegmentView; live: SegmentPreview | null }>(`${root}/${enc(id)}`),
    create: (input) => request<SegmentView>(root, send('POST', input)),
    replace: (id, input) => request<SegmentView>(`${root}/${enc(id)}`, send('PUT', input)),
    remove: async (id) => {
      await request<void>(`${root}/${enc(id)}`, send('DELETE'))
    },
    preview: (criteria) => request<SegmentPreview>(`${root}/preview`, send('POST', { criteria })),
    members: (id, page, pageSize) => request<SegmentMembersPage>(`${root}/${enc(id)}/members?page=${page}&pageSize=${pageSize}`),
    refresh: (id) => request<SegmentView>(`${root}/${enc(id)}/refresh`, send('POST')),
    audience: (id, channel) => request<SegmentAudience>(`${root}/${enc(id)}/audience?channel=${channel}`),
  }
}

export const segmentsApi: SegmentsApi | null = API_URL ? /* @__PURE__ */ createSegmentsApi(API_URL) : null
