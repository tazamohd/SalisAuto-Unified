/** Training sessions: a dated sitting of a course, with a place, a trainer and
 *  a number of seats. An enrolment is put on a session and attendance is
 *  recorded on the enrolment. Course completion stays a separate step. */
import { z } from 'zod'
import { isoDateTime, nonEmpty, ulid } from '../primitives'
import { appRow } from './common'
import { trainingEnrolmentStatus } from './training'

export const trainingSessionStatus = z.enum(['scheduled', 'held', 'cancelled'])
export type TrainingSessionStatus = z.infer<typeof trainingSessionStatus>

export const trainingAttendance = z.enum(['pending', 'attended', 'absent', 'excused'])
export type TrainingAttendance = z.infer<typeof trainingAttendance>

/** From 1900 on, for the reason certificate days are. */
const sessionTime = isoDateTime.refine((value) => value >= '1900', 'expected a date from 1900 on')

const sessionFields = z.object({
  startsAt: sessionTime,
  endsAt: sessionTime,
  location: nonEmpty.max(200),
  trainerName: nonEmpty.max(200),
  /** Seats; null means no limit. */
  capacity: z.number().int().min(1).max(500).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
})

export const trainingSessionCreate = sessionFields.extend({ courseCode: nonEmpty.max(16) })
export type TrainingSessionCreate = z.infer<typeof trainingSessionCreate>

/** `status` moves a scheduled session to held or cancelled; both are final. */
export const trainingSessionUpdate = sessionFields.partial().extend({
  status: trainingSessionStatus.optional(),
})
export type TrainingSessionUpdate = z.infer<typeof trainingSessionUpdate>

export const trainingSessionEnrol = z.object({ employeeId: ulid })

export const trainingAttendanceUpdate = z.object({ attendance: trainingAttendance })

export const trainingSessionAttendee = z.object({
  enrolmentId: ulid,
  employeeId: ulid,
  employeeName: z.string(),
  status: trainingEnrolmentStatus,
  attendance: trainingAttendance,
})
export type TrainingSessionAttendee = z.infer<typeof trainingSessionAttendee>

export const trainingSessionRow = appRow({
  courseCode: z.string(),
  courseTitle: z.string().nullable(),
  courseTitleAr: z.string().nullable(),
  startsAt: z.string(),
  endsAt: z.string(),
  location: z.string(),
  trainerName: z.string(),
  capacity: z.number().int().nullable(),
  status: trainingSessionStatus,
  notes: z.string().nullable(),
  /** Booked people the caller's branch view does not include. */
  hiddenAttendees: z.number().int(),
  attendees: z.array(trainingSessionAttendee),
})
export type TrainingSessionRow = z.infer<typeof trainingSessionRow>

/** One of the caller's own enrolments, as `GET /training/mine` answers. */
export const myTrainingRow = z.object({
  enrolmentId: ulid,
  courseCode: z.string(),
  courseTitle: z.string().nullable(),
  courseTitleAr: z.string().nullable(),
  status: trainingEnrolmentStatus,
  completedAt: z.string().nullable(),
  attendance: trainingAttendance,
  session: z
    .object({
      startsAt: z.string(),
      endsAt: z.string(),
      location: z.string(),
      trainerName: z.string(),
      status: trainingSessionStatus,
    })
    .nullable(),
})
export type MyTrainingRow = z.infer<typeof myTrainingRow>
