/** The insurer portal's API client (`/partner/insurer/**`).
 *
 *  One function per server route, typed with the contract's insurer entities
 *  (`packages/contract/src/entities/partner-insurer.ts`). No fixture mock, for
 *  the reason `apis-partner.ts` gives: an invented claim or a made-up payment
 *  is what these screens exist to prevent. Without `VITE_API_URL` the client is
 *  null and each screen says so.
 *
 *  Imported directly by the insurer screens so it lands in their lazy chunk. */
import type {
  InsurerAssignBody,
  InsurerBatchCreateBody,
  InsurerBatchPaidBody,
  InsurerClaimDetail,
  InsurerClaimList,
  InsurerCorrectionBody,
  InsurerDecisionBody,
  InsurerDecisionResult,
  InsurerFlagBody,
  InsurerHome,
  InsurerInfoRequestBody,
  InsurerIntegration,
  InsurerNetwork,
  InsurerPayments,
  InsurerSettings,
  InsurerSettingsUpdate,
  InsurerSurveyDetail,
  InsurerSurveyListItem,
  InsurerSurveyRequestBody,
  InsurerSurveyScheduleBody,
  InsurerSurveySlot,
  InsurerSurveySubmitBody,
  InsurerWatchBody,
} from '@contract'
import { API_URL } from './active'
import { request } from './http'

export type {
  InsurerClaimDetail,
  InsurerClaimList,
  InsurerHome,
  InsurerIntegration,
  InsurerNetwork,
  InsurerPayments,
  InsurerSettings,
  InsurerSurveyDetail,
  InsurerSurveyListItem,
}

const root = (path: string): string => `${API_URL.replace(/\/$/, '')}/partner/insurer${path}`
const json = (body: unknown): string => JSON.stringify(body)
const post = <T = unknown>(path: string, body?: unknown): Promise<T> =>
  request<T>(root(path), { method: 'POST', body: body === undefined ? undefined : json(body) })
const seg = encodeURIComponent

export interface InsurerApi {
  home(): Promise<InsurerHome>
  claims(filter?: { phase?: string; mine?: boolean }): Promise<InsurerClaimList>
  claim(id: string): Promise<InsurerClaimDetail>
  assign(id: string, body: InsurerAssignBody): Promise<unknown>
  flag(id: string, body: InsurerFlagBody): Promise<unknown>
  requestInfo(id: string, body: InsurerInfoRequestBody): Promise<unknown>
  requestSurvey(id: string, body: InsurerSurveyRequestBody): Promise<unknown>
  decide(id: string, body: InsurerDecisionBody): Promise<InsurerDecisionResult>
  requestCorrection(id: string, body: InsurerCorrectionBody): Promise<unknown>
  /** Path, relative to the API root, of a claim photograph - for `useAuthenticatedMediaUrl`. */
  claimPhotoPath(id: string, photoId: string): string
  surveyPhotoPath(id: string, photoId: string): string
  surveys(): Promise<InsurerSurveyListItem[]>
  survey(id: string): Promise<InsurerSurveyDetail>
  scheduleSurvey(id: string, body: InsurerSurveyScheduleBody): Promise<unknown>
  uploadSurveyPhoto(id: string, slot: InsurerSurveySlot, file: Blob): Promise<unknown>
  submitSurvey(id: string, body: InsurerSurveySubmitBody): Promise<unknown>
  cancelSurvey(id: string): Promise<unknown>
  payments(): Promise<InsurerPayments>
  createBatch(body: InsurerBatchCreateBody): Promise<unknown>
  approveBatch(id: string): Promise<unknown>
  markBatchPaid(id: string, body: InsurerBatchPaidBody): Promise<unknown>
  cancelBatch(id: string): Promise<unknown>
  releaseBatch(id: string): Promise<unknown>
  network(): Promise<InsurerNetwork>
  watch(workshopOrgId: string, body: InsurerWatchBody): Promise<unknown>
  settings(): Promise<InsurerSettings>
  updateSettings(body: InsurerSettingsUpdate): Promise<InsurerSettings>
  integrations(): Promise<InsurerIntegration[]>
}

function createInsurerApi(): InsurerApi {
  return {
    home: () => request<InsurerHome>(root('/home')),
    claims(filter = {}) {
      const query = new URLSearchParams()
      if (filter.phase) query.set('phase', filter.phase)
      if (filter.mine) query.set('mine', '1')
      const text = query.toString()
      return request<InsurerClaimList>(root(`/claims${text ? `?${text}` : ''}`))
    },
    claim: (id) => request<InsurerClaimDetail>(root(`/claims/${seg(id)}`)),
    assign: (id, body) => post(`/claims/${seg(id)}/assign`, body),
    flag: (id, body) => post(`/claims/${seg(id)}/flag`, body),
    requestInfo: (id, body) => post(`/claims/${seg(id)}/info-request`, body),
    requestSurvey: (id, body) => post(`/claims/${seg(id)}/survey`, body),
    decide: (id, body) => post<InsurerDecisionResult>(`/claims/${seg(id)}/decision`, body),
    requestCorrection: (id, body) => post(`/claims/${seg(id)}/payment-correction`, body),
    claimPhotoPath: (id, photoId) => `partner/insurer/claims/${seg(id)}/photos/${seg(photoId)}/file`,
    surveyPhotoPath: (id, photoId) => `partner/insurer/surveys/${seg(id)}/photos/${seg(photoId)}/file`,
    async surveys() {
      const { items } = await request<{ items: InsurerSurveyListItem[] }>(root('/surveys'))
      return items
    },
    survey: (id) => request<InsurerSurveyDetail>(root(`/surveys/${seg(id)}`)),
    scheduleSurvey: (id, body) => post(`/surveys/${seg(id)}/schedule`, body),
    uploadSurveyPhoto(id, slot, file) {
      const form = new FormData()
      form.append('file', file, `${slot}.jpg`)
      // `request` leaves the content type alone for a FormData body.
      return request<unknown>(root(`/surveys/${seg(id)}/photos?slot=${seg(slot)}`), { method: 'POST', body: form })
    },
    submitSurvey: (id, body) => post(`/surveys/${seg(id)}/submit`, body),
    cancelSurvey: (id) => post(`/surveys/${seg(id)}/cancel`),
    payments: () => request<InsurerPayments>(root('/payments')),
    createBatch: (body) => post('/payments/batches', body),
    approveBatch: (id) => post(`/payments/batches/${seg(id)}/approve`),
    markBatchPaid: (id, body) => post(`/payments/batches/${seg(id)}/paid`, body),
    cancelBatch: (id) => post(`/payments/batches/${seg(id)}/cancel`),
    releaseBatch: (id) => post(`/payments/batches/${seg(id)}/release`),
    network: () => request<InsurerNetwork>(root('/network')),
    watch: (workshopOrgId, body) => post(`/network/${seg(workshopOrgId)}/watch`, body),
    settings: () => request<InsurerSettings>(root('/settings')),
    updateSettings: (body) => request<InsurerSettings>(root('/settings'), { method: 'PATCH', body: json(body) }),
    async integrations() {
      const { integrations } = await request<{ integrations: InsurerIntegration[] }>(root('/integrations'))
      return integrations
    },
  }
}

/** Null without `VITE_API_URL`: an insurer account exists only on a server. */
export const insurerApi: InsurerApi | null = API_URL ? createInsurerApi() : null
