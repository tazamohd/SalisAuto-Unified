/** The technicians and bays board (BOARD-049): what its two reads answer.
 *
 *  `GET /workshop/technicians/board` and `GET /workshop/unassigned-jobs`. Every
 *  figure is computed by the server from recorded punches, job timers, leave
 *  and invoices. A figure the reader may not see, or that has nothing to divide
 *  by, is `null`; it is never a zero.
 */
import { z } from 'zod'
import { TECHNICIAN_BOARD_STATES } from '../rules/technician-board'

const minutes = z.number().int().min(0)

export const technicianBoardRow = z.object({
  id: z.string(),
  name: z.string(),
  specialty: z.string().nullable(),
  /** Open job cards assigned to them, counted from the cards. Null when the
   *  reader sees only their own cards and this is a colleague. */
  activeJobs: z.number().int().min(0).nullable(),
  /** Null when the reader may not see attendance. */
  state: z.enum(TECHNICIAN_BOARD_STATES).nullable(),
  /** The job their live timer is on, and its net minutes so far. */
  currentJob: z
    .object({ id: z.string(), code: z.string(), vehicle: z.string().nullable(), workedMinutes: minutes })
    .nullable(),
  /** The bay holding a job assigned to them. */
  bay: z.object({ code: z.string(), jobCode: z.string(), vehicle: z.string().nullable() }).nullable(),
  /** Expected ÷ net minutes of the completed jobs whose last timer stopped
   *  this week. Null without the `hr` grant, or when there is none. */
  efficiencyBps: z.number().int().min(0).nullable(),
  /** An open shift older than the garage's longest allowed shift. */
  needsCorrection: z.boolean(),
})
export type TechnicianBoardRow = z.infer<typeof technicianBoardRow>

export const technicianBoard = z.object({
  asOf: z.string(),
  timeZone: z.string(),
  weekStart: z.string(),
  technicians: z.array(technicianBoardRow),
  /** Null when the reader may not see everyone's attendance. */
  totals: z
    .object({
      technicians: z.number().int().min(0),
      onShift: z.number().int().min(0),
      onBreak: z.number().int().min(0),
      /** Null without the `hr` grant. */
      onLeave: z.number().int().min(0).nullable(),
      needsCorrection: z.number().int().min(0),
      today: z.object({ jobMinutes: minutes, clockedMinutes: minutes, utilisationBps: z.number().int().nullable() }),
      week: z.object({
        /** Expected minutes of the jobs first invoiced this week. */
        billedMinutes: minutes,
        clockedMinutes: minutes,
        billedJobs: z.number().int().min(0),
        /** Invoiced jobs with no expected duration, so not in `billedMinutes`. */
        billedJobsWithoutDuration: z.number().int().min(0),
        billedToClockedBps: z.number().int().nullable(),
      }),
    })
    .nullable(),
})
export type TechnicianBoard = z.infer<typeof technicianBoard>

/** The most waiting jobs one read lists; `total` still counts them all. */
export const UNASSIGNED_JOBS_LIMIT = 50

export const unassignedJob = z.object({
  id: z.string(),
  code: z.string(),
  customer: z.string().nullable(),
  vehicle: z.string().nullable(),
  service: z.string().nullable(),
  stage: z.string(),
  expectedMinutes: z.number().int().nullable(),
  bookedStartAt: z.string().nullable(),
  promisedAt: z.string().nullable(),
  waitingSince: z.string(),
  lateMinutes: minutes.nullable(),
})
export type UnassignedJob = z.infer<typeof unassignedJob>

export const unassignedJobs = z.object({
  total: z.number().int().min(0),
  late: z.number().int().min(0),
  jobs: z.array(unassignedJob),
  /** False for a reader who sees only their own job cards: a job with nobody on
   *  it is invisible to them, so an empty list proves nothing. */
  complete: z.boolean(),
})
export type UnassignedJobs = z.infer<typeof unassignedJobs>
