/** Workshop floor (CC-10) — the client half of `server/src/routes/
 *  workshop-floor.ts` and `public-waiting-room.ts`.
 *
 *  Three surfaces: the supervisor's blocked-work list, the reception queue, and
 *  the waiting-room board with the links that open it. Every shape here is the
 *  contract's (`packages/contract/src/entities/workshop-floor.ts`), so a field
 *  the server stops sending is a type error here, not a blank cell on a screen.
 *
 *  None of this has a fixture fallback. The queue's ticket numbers and a
 *  board link's revocation live in the database; a screen that showed them
 *  from fixtures would be showing numbers nobody can call and links nobody
 *  can revoke. Without an API the screens say so.
 */
import type {
  BlockedWorkItem,
  ExpectedArrival,
  JobHoldReason,
  ReceptionQueueEntry,
  ReceptionQueueStatus,
  ReceptionWalkInCreate,
  StuckJobItem,
  WaitingRoomBoard,
  WaitingRoomDisplay,
} from '@contract'
import { API_URL } from './active'
import { request } from './http'

export type {
  BlockedWorkItem,
  ExpectedArrival,
  JobHoldReason,
  ReceptionQueueEntry,
  ReceptionQueueStatus,
  ReceptionWalkInCreate,
  StuckJobItem,
  WaitingRoomBoard,
  WaitingRoomDisplay,
}

export interface ReceptionQueueRead {
  serviceDate: string
  generatedAt: string
  entries: ReceptionQueueEntry[]
  expected: ExpectedArrival[]
}

export interface WorkshopFloorApi {
  blockedWork(): Promise<{ generatedAt: string; rows: BlockedWorkItem[] }>
  /** Live job cards past their stage's threshold, longest overdue first. */
  stuckJobs(): Promise<{ generatedAt: string; rows: StuckJobItem[] }>
  holdJob(jobCardId: string, input: { reason: JobHoldReason; note?: string }): Promise<{ id: string }>
  releaseHold(holdId: string, note?: string): Promise<{ id: string; releasedAt: string }>
  queue(): Promise<ReceptionQueueRead>
  addWalkIn(input: ReceptionWalkInCreate): Promise<ReceptionQueueEntry>
  arrive(appointmentId: string): Promise<ReceptionQueueEntry>
  /** `jobCardId` links the card opened for this visitor; the server accepts it
   *  only on the move to `served`. */
  moveTicket(entryId: string, to: ReceptionQueueStatus, jobCardId?: string): Promise<ReceptionQueueEntry>
  displays(): Promise<{ rows: WaitingRoomDisplay[] }>
  /** The token is in this response only; the server keeps its hash. */
  createDisplay(label: string): Promise<{ display: WaitingRoomDisplay; token: string }>
  revokeDisplay(displayId: string, reason: string): Promise<WaitingRoomDisplay>
}

export function createWorkshopFloorApi(baseUrl: string): WorkshopFloorApi {
  const root = baseUrl.replace(/\/$/, '')
  const post = (body: unknown) => ({ method: 'POST', body: JSON.stringify(body ?? {}) })
  const id = encodeURIComponent
  return {
    blockedWork: () => request(`${root}/workshop/blocked-work`),
    stuckJobs: () => request(`${root}/workshop/stuck-jobs`),
    holdJob: (jobCardId, input) => request(`${root}/jobs/${id(jobCardId)}/holds`, post(input)),
    releaseHold: (holdId, note) => request(`${root}/job-holds/${id(holdId)}/release`, post(note ? { note } : {})),
    queue: () => request(`${root}/reception/queue`),
    addWalkIn: (input) => request(`${root}/reception/queue`, post(input)),
    arrive: (appointmentId) => request(`${root}/appointments/${id(appointmentId)}/arrive`, post({})),
    moveTicket: (entryId, to, jobCardId) =>
      request(`${root}/reception/queue/${id(entryId)}/transition`, post(jobCardId ? { to, jobCardId } : { to })),
    displays: () => request(`${root}/waiting-room/displays`),
    createDisplay: (label) => request(`${root}/waiting-room/displays`, post({ label })),
    revokeDisplay: (displayId, reason) =>
      request(`${root}/waiting-room/displays/${id(displayId)}/revoke`, post({ reason })),
  }
}

/** The unauthenticated board read, kept apart from the staff API: the lobby
 *  screen has no session, and the token in its URL is its only credential. */
export interface WaitingRoomBoardApi {
  board(token: string): Promise<WaitingRoomBoard>
}

export function createWaitingRoomBoardApi(baseUrl: string): WaitingRoomBoardApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    board: (token) => request(`${root}/public/waiting-room/${encodeURIComponent(token)}`),
  }
}

export const workshopFloorApi: WorkshopFloorApi | null = API_URL ? createWorkshopFloorApi(API_URL) : null
export const waitingRoomBoardApi: WaitingRoomBoardApi | null = API_URL ? createWaitingRoomBoardApi(API_URL) : null
