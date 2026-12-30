/** Training sessions: scheduling a sitting of a course, booking employees on
 *  it within its seats, recording who came, and reading one's own training.
 *
 *  Attendance does not complete a course: completion is the enrolment's own
 *  move, which is what issues a certificate. The route has checked the `hr`
 *  grant (or, for one's own, the identity) before any of this runs.
 */
import { ulid } from 'ulid'
import type {
  MyTrainingRow,
  TrainingAttendance,
  TrainingSessionCreate,
  TrainingSessionRow,
  TrainingSessionUpdate,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import * as repo from './training-sessions.repository'
import type { EnrolmentRow, SessionRow } from './training-sessions.repository'

export type AuditMeta = Partial<RequestMeta>

const ENTITY = 'training_session'
const ENROLMENT_ENTITY = 'training_enrolment'

/** How many sessions the list returns, newest first. */
export const SESSION_LIMIT = 200

async function present(tx: Tx, principal: Principal, sessions: SessionRow[]): Promise<TrainingSessionRow[]> {
  const { orgId } = principal
  const seats = await repo.countSeats(
    tx,
    principal,
    sessions.map((s) => s.id),
  )
  const courses = await repo.coursesByCode(tx, orgId, [...new Set(sessions.map((s) => s.courseCode))])
  const booked = await repo.listBooked(
    tx,
    orgId,
    sessions.map((s) => s.id),
  )
  return sessions.map((row) => {
    const course = courses.find((c) => c.code === row.courseCode)
    return {
      _id: row.id,
      _version: row.version,
      _createdAt: row.createdAt.toISOString(),
      _updatedAt: row.updatedAt.toISOString(),
      courseCode: row.courseCode,
      courseTitle: course?.title ?? null,
      courseTitleAr: course?.titleAr ?? null,
      startsAt: row.startsAt.toISOString(),
      endsAt: row.endsAt.toISOString(),
      location: row.location,
      trainerName: row.trainerName,
      capacity: row.capacity,
      status: row.status as TrainingSessionRow['status'],
      notes: row.notes,
      hiddenAttendees: (seats.get(row.id) ?? 0) - booked.filter((e) => e.sessionId === row.id).length,
      attendees: booked
        .filter((e) => e.sessionId === row.id)
        .map((e) => ({
          enrolmentId: e.id,
          employeeId: e.employeeId,
          employeeName: e.employeeName,
          status: e.status as TrainingSessionRow['attendees'][number]['status'],
          attendance: e.attendance as TrainingAttendance,
        })),
    }
  })
}

export async function listSessions(tx: Tx, principal: Principal): Promise<TrainingSessionRow[]> {
  return present(tx, principal, await repo.listSessions(tx, principal.orgId, SESSION_LIMIT))
}

async function one(tx: Tx, principal: Principal, row: SessionRow): Promise<TrainingSessionRow> {
  return (await present(tx, principal, [row]))[0]
}

async function locked(tx: Tx, principal: Principal, id: string): Promise<SessionRow> {
  const row = await repo.lockSession(tx, principal.orgId, id)
  if (!row) throw notFound('Training session')
  return row
}

async function activeCourse(tx: Tx, orgId: string, courseCode: string) {
  const [course] = await repo.coursesByCode(tx, orgId, [courseCode])
  if (!course) throw notFound('Training course')
  if (course.status !== 'active') {
    throw ruleViolated('Only a published course can be scheduled or booked.', 'courseCode')
  }
  return course
}

function assertTimes(startsAt: Date, endsAt: Date): void {
  if (endsAt <= startsAt) throw ruleViolated('The session must end after it starts.', 'endsAt')
}

export async function createSession(
  tx: Tx,
  principal: Principal,
  input: TrainingSessionCreate,
  request: AuditMeta = {},
): Promise<TrainingSessionRow> {
  const course = await activeCourse(tx, principal.orgId, input.courseCode)
  const startsAt = new Date(input.startsAt)
  const endsAt = new Date(input.endsAt)
  assertTimes(startsAt, endsAt)
  const row = await repo.insertSession(tx, {
    id: ulid(),
    orgId: principal.orgId,
    /* The course's branch, so whoever sees the course sees its sittings. */
    branchId: course.branchId,
    courseCode: input.courseCode,
    startsAt,
    endsAt,
    location: input.location,
    trainerName: input.trainerName,
    capacity: input.capacity ?? null,
    notes: input.notes ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  const shown = await one(tx, principal, row)
  await writeAudit(tx, { actor: principal, action: 'create', entity: ENTITY, entityId: row.id, after: shown, ...request })
  return shown
}

/** Only a scheduled session changes; held and cancelled are final. */
export async function updateSession(
  tx: Tx,
  principal: Principal,
  id: string,
  input: TrainingSessionUpdate,
  request: AuditMeta = {},
): Promise<TrainingSessionRow> {
  const before = await locked(tx, principal, id)
  if (before.status !== 'scheduled') throw conflict('A held or cancelled session cannot be changed.')
  const startsAt = input.startsAt ? new Date(input.startsAt) : before.startsAt
  const endsAt = input.endsAt ? new Date(input.endsAt) : before.endsAt
  assertTimes(startsAt, endsAt)
  if (input.status === 'held' && startsAt > new Date()) {
    throw ruleViolated('A session cannot be held before it starts.', 'status')
  }
  if (input.capacity != null && input.capacity < ((await repo.countSeats(tx, principal, [id])).get(id) ?? 0)) {
    throw ruleViolated('More people are already booked than that.', 'capacity')
  }
  const row = await repo.updateSession(tx, principal.orgId, id, {
    ...input,
    startsAt,
    endsAt,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Training session')
  const shown = await one(tx, principal, row)
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: ENTITY,
    entityId: id,
    before: { status: before.status, startsAt: before.startsAt, capacity: before.capacity },
    after: shown,
    ...request,
  })
  return shown
}

/** Refuses booking an enrolment that is finished or already sat. */
async function assertBookable(tx: Tx, orgId: string, enrolment: EnrolmentRow, sessionId: string): Promise<void> {
  if (enrolment.status === 'completed') throw conflict('That employee has already completed this course.')
  if (enrolment.status === 'withdrawn') throw conflict('That employee was withdrawn from this course.')
  if (enrolment.sessionId === sessionId) throw conflict('That employee is already booked on this session.')
  if (enrolment.sessionId && enrolment.attendance === 'attended') {
    const previous = await repo.findSession(tx, orgId, enrolment.sessionId)
    if (previous?.status === 'held') throw conflict('That employee has already attended a session of this course.')
  }
}

/** Books an employee on a session, enrolling them on the course if need be. */
export async function bookSeat(
  tx: Tx,
  principal: Principal,
  sessionId: string,
  employeeId: string,
  request: AuditMeta = {},
): Promise<TrainingSessionRow> {
  const { orgId } = principal
  /* The session row lock is what keeps two bookings from taking one last seat. */
  const session = await locked(tx, principal, sessionId)
  if (session.status !== 'scheduled') throw conflict('Only a scheduled session takes bookings.')
  const employee = await repo.findEmployee(tx, orgId, employeeId)
  if (!employee) throw notFound('Employee')
  if (employee.status === 'terminated') {
    throw ruleViolated('A terminated employee cannot be booked.', 'employeeId', {
      en: 'A terminated employee cannot be booked.',
      ar: 'لا يمكن الحجز لموظف انتهت خدمته.',
    })
  }
  const existing = await repo.findEnrolmentOnCourse(tx, orgId, session.courseCode, employeeId)
  if (existing) await assertBookable(tx, orgId, existing, sessionId)
  else await activeCourse(tx, orgId, session.courseCode)
  const taken = (await repo.countSeats(tx, principal, [sessionId])).get(sessionId) ?? 0
  if (session.capacity !== null && taken >= session.capacity) {
    throw ruleViolated('This session is full.', 'capacity', {
      en: 'This session is full.',
      ar: 'اكتمل عدد المقاعد في هذه الجلسة.',
    })
  }
  const booking = { sessionId, attendance: 'pending', updatedBy: principal.userId }
  const row = existing
    ? await repo.updateEnrolment(tx, orgId, existing.id, booking)
    : await repo.insertEnrolment(tx, {
        ...booking,
        id: ulid(),
        orgId,
        /* The employee's branch, not the caller's: `r_branch` shows a booking
         * to the branch the row carries. */
        branchId: employee.branchId,
        courseCode: session.courseCode,
        employeeId: employee.id,
        employeeName: employee.name,
        createdBy: principal.userId,
      })
  if (!row) throw notFound('Enrolment')
  await writeAudit(tx, {
    actor: principal,
    action: existing ? 'update' : 'create',
    entity: ENROLMENT_ENTITY,
    entityId: row.id,
    after: { sessionId, employeeId, courseCode: session.courseCode },
    ...request,
  })
  return one(tx, principal, session)
}

async function booked(tx: Tx, orgId: string, sessionId: string, enrolmentId: string): Promise<EnrolmentRow> {
  const row = await repo.findEnrolmentOnSession(tx, orgId, sessionId, enrolmentId)
  if (!row) throw notFound('Booking')
  return row
}

/** Frees the seat. The course enrolment stays. */
export async function removeBooking(
  tx: Tx,
  principal: Principal,
  sessionId: string,
  enrolmentId: string,
  request: AuditMeta = {},
): Promise<TrainingSessionRow> {
  const session = await locked(tx, principal, sessionId)
  if (session.status !== 'scheduled') throw conflict('Only a scheduled session can have a booking removed.')
  await booked(tx, principal.orgId, sessionId, enrolmentId)
  await repo.updateEnrolment(tx, principal.orgId, enrolmentId, {
    sessionId: null,
    attendance: 'pending',
    updatedBy: principal.userId,
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: ENROLMENT_ENTITY,
    entityId: enrolmentId,
    before: { sessionId },
    after: { sessionId: null },
    ...request,
  })
  return one(tx, principal, session)
}

export async function recordAttendance(
  tx: Tx,
  principal: Principal,
  sessionId: string,
  enrolmentId: string,
  attendance: TrainingAttendance,
  request: AuditMeta = {},
): Promise<TrainingSessionRow> {
  const session = await locked(tx, principal, sessionId)
  if (session.status !== 'held') throw conflict('Attendance is recorded once the session is marked held.')
  const before = await booked(tx, principal.orgId, sessionId, enrolmentId)
  await repo.updateEnrolment(tx, principal.orgId, enrolmentId, { attendance, updatedBy: principal.userId })
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: ENROLMENT_ENTITY,
    entityId: enrolmentId,
    before: { attendance: before.attendance },
    after: { attendance },
    ...request,
  })
  return one(tx, principal, session)
}

/** The caller's own enrolments. `linked` is false when the login has no
 *  employee record. */
export async function ownTraining(tx: Tx, principal: Principal): Promise<{ linked: boolean; rows: MyTrainingRow[] }> {
  const { orgId } = principal
  const employee = await repo.findEmployeeByUser(tx, orgId, principal.userId)
  if (!employee) return { linked: false, rows: [] }
  const found = await repo.listOwnEnrolments(tx, orgId, employee.id)
  const courses = await repo.coursesByCode(tx, orgId, [...new Set(found.map((f) => f.enrolment.courseCode))])
  return {
    linked: true,
    rows: found.map(({ enrolment, session }) => {
      const course = courses.find((c) => c.code === enrolment.courseCode)
      return {
        enrolmentId: enrolment.id,
        courseCode: enrolment.courseCode,
        courseTitle: course?.title ?? null,
        courseTitleAr: course?.titleAr ?? null,
        status: enrolment.status as MyTrainingRow['status'],
        completedAt: enrolment.completedAt?.toISOString() ?? null,
        attendance: enrolment.attendance as TrainingAttendance,
        session: session
          ? {
              startsAt: session.startsAt.toISOString(),
              endsAt: session.endsAt.toISOString(),
              location: session.location,
              trainerName: session.trainerName,
              status: session.status as TrainingSessionRow['status'],
            }
          : null,
      }
    }),
  }
}
