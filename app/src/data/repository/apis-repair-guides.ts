/** Repair guides — the client half of `server/src/routes/repair-guides.ts`.
 *
 *  Staff only. No fixture fallback: a step is something the workshop wrote and
 *  a tick is something a colleague did, so without an API there are neither. */
import type {
  JobGuideList,
  JobGuideProgress,
  JobGuideTickWrite,
  RepairGuide,
  RepairGuideInput,
} from '@contract'
import { API_URL } from './active'
import { request } from './http'

export interface RepairGuidesApi {
  get(id: string): Promise<RepairGuide>
  create(input: RepairGuideInput): Promise<RepairGuide>
  /** `expectedVersion` is the version the change was made on. */
  update(id: string, input: RepairGuideInput & { expectedVersion: number }): Promise<RepairGuide>
  /** The guides followed on a job card. */
  onJob(jobRef: string): Promise<JobGuideList>
  progress(jobRef: string, guideId: string): Promise<JobGuideProgress>
  /** Ticks a step, or takes the tick back, and answers with the card's ticks. */
  tick(jobRef: string, guideId: string, stepKey: string, input: JobGuideTickWrite): Promise<JobGuideProgress>
}

export function createRepairGuidesApi(baseUrl: string): RepairGuidesApi {
  const root = baseUrl.replace(/\/$/, '')
  const guide = (id: string) => `${root}/repair-guides/${encodeURIComponent(id)}`
  const onJob = (jobRef: string) => `${root}/jobs/${encodeURIComponent(jobRef)}/repair-guides`
  const send = (method: 'POST' | 'PUT', body: unknown) => ({ method, body: JSON.stringify(body) })
  return {
    get: (id) => request(guide(id)),
    create: (input) => request(`${root}/repair-guides`, send('POST', input)),
    update: (id, input) => request(guide(id), send('PUT', input)),
    onJob: (jobRef) => request(onJob(jobRef)),
    progress: (jobRef, guideId) => request(`${onJob(jobRef)}/${encodeURIComponent(guideId)}`),
    tick: (jobRef, guideId, stepKey, input) =>
      request(`${onJob(jobRef)}/${encodeURIComponent(guideId)}/steps/${encodeURIComponent(stepKey)}`, send('PUT', input)),
  }
}

export const repairGuidesApi: RepairGuidesApi | null = API_URL ? /* @__PURE__ */ createRepairGuidesApi(API_URL) : null
