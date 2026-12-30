/** Notes on a job card — the client half of `server/src/routes/job-notes.ts`.
 *
 *  Staff only, add-only. No fixture fallback: a note is something a colleague
 *  wrote, so without an API there are none and none can be added. */
import type { JobCardNote, JobCardNotes } from '@contract'
import { API_URL } from './active'
import { request } from './http'

export type { JobCardNote, JobCardNotes }

export interface JobNotesApi {
  /** The card's newest notes, and how many it holds. */
  list(jobRef: string): Promise<JobCardNotes>
  /** Adds one, and answers with the notes as they now stand. */
  add(jobRef: string, body: string): Promise<JobCardNotes>
}

export function createJobNotesApi(baseUrl: string): JobNotesApi {
  const root = baseUrl.replace(/\/$/, '')
  const path = (jobRef: string) => `${root}/jobs/${encodeURIComponent(jobRef)}/notes`
  return {
    list: (jobRef) => request(path(jobRef)),
    add: (jobRef, body) => request(path(jobRef), { method: 'POST', body: JSON.stringify({ body }) }),
  }
}

export const jobNotesApi: JobNotesApi | null = API_URL ? /* @__PURE__ */ createJobNotesApi(API_URL) : null
