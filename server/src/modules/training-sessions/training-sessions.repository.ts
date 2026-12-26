/** Every query behind training sessions, attendance and one's own training.
 *  Each names the organization itself as well as running under row-level
 *  security. */
import { and, asc, desc, eq, inArray, isNull, ne, sql } from 'drizzle-orm'
import { employees, trainingCourses, trainingEnrolments, trainingSessions } from '../../db/schema'
import type { Principal, Tx } from '../../db/tenant'

export type SessionRow = typeof trainingSessions.$inferSelect
export type EnrolmentRow = typeof trainingEnrolments.$inferSelect

const liveSession = (orgId: string) => and(eq(trainingSessions.orgId, orgId), isNull(trainingSessions.deletedAt))
const liveEnrolment = (orgId: string) =>
  and(eq(trainingEnrolments.orgId, orgId), isNull(trainingEnrolments.deletedAt))

export function listSessions(tx: Tx, orgId: string, limit: number): Promise<SessionRow[]> {
  return tx
    .select()
    .from(trainingSessions)
    .where(liveSession(orgId))
    .orderBy(desc(trainingSessions.startsAt), desc(trainingSessions.id))
    .limit(limit)
}

export async function lockSession(tx: Tx, orgId: string, id: string): Promise<SessionRow | undefined> {
  const [row] = await tx
    .select()
    .from(trainingSessions)
    .where(and(liveSession(orgId), eq(trainingSessions.id, id)))
    .limit(1)
    .for('update')
  return row
}

/** Unlocked: for reading a session other than the one being changed, where a
 *  second lock would deadlock against its attendance being recorded. */
export async function findSession(tx: Tx, orgId: string, id: string): Promise<SessionRow | undefined> {
  const [row] = await tx
    .select()
    .from(trainingSessions)
    .where(and(liveSession(orgId), eq(trainingSessions.id, id)))
    .limit(1)
  return row
}

export async function insertSession(tx: Tx, values: typeof trainingSessions.$inferInsert): Promise<SessionRow> {
  const [row] = await tx.insert(trainingSessions).values(values).returning()
  return row
}

export async function updateSession(
  tx: Tx,
  orgId: string,
  id: string,
  values: Partial<typeof trainingSessions.$inferInsert>,
): Promise<SessionRow | undefined> {
  const [row] = await tx
    .update(trainingSessions)
    .set(values)
    .where(and(liveSession(orgId), eq(trainingSessions.id, id)))
    .returning()
  return row
}

export function coursesByCode(tx: Tx, orgId: string, codes: string[]) {
  if (codes.length === 0) return Promise.resolve([])
  return tx
    .select({
      code: trainingCourses.code,
      branchId: trainingCourses.branchId,
      title: trainingCourses.title,
      titleAr: trainingCourses.titleAr,
      status: trainingCourses.status,
    })
    .from(trainingCourses)
    .where(
      and(eq(trainingCourses.orgId, orgId), inArray(trainingCourses.code, codes), isNull(trainingCourses.deletedAt)),
    )
}

/** The people booked on these sessions; a withdrawn enrolment holds no seat. */
export function listBooked(tx: Tx, orgId: string, sessionIds: string[]): Promise<EnrolmentRow[]> {
  if (sessionIds.length === 0) return Promise.resolve([])
  return tx
    .select()
    .from(trainingEnrolments)
    .where(
      and(
        liveEnrolment(orgId),
        inArray(trainingEnrolments.sessionId, sessionIds),
        ne(trainingEnrolments.status, 'withdrawn'),
      ),
    )
    .orderBy(asc(trainingEnrolments.employeeName))
}

/** How many seats of each session are taken, whichever branch filed the
 *  bookings: capacity belongs to the session, not to who is looking.
 *
 *  Runs at organization scope for this one count (`all`, which `p_tenant`
 *  still confines to `app.org_id`), as `orgTimeZoneForCaller` does, and returns
 *  numbers only. The caller's own scope is put back before it returns; a
 *  failure in between aborts the transaction and the setting goes with it.
 *  Await it on its own, never beside another query on the same transaction. */
export async function countSeats(tx: Tx, principal: Principal, sessionIds: string[]): Promise<Map<string, number>> {
  if (sessionIds.length === 0) return new Map()
  await tx.execute(sql`select set_config('app.scope', 'all', true)`)
  const rows = await tx
    .select({ sessionId: trainingEnrolments.sessionId, value: sql<number>`count(*)::int` })
    .from(trainingEnrolments)
    .where(
      and(
        liveEnrolment(principal.orgId),
        inArray(trainingEnrolments.sessionId, sessionIds),
        ne(trainingEnrolments.status, 'withdrawn'),
      ),
    )
    .groupBy(trainingEnrolments.sessionId)
  await tx.execute(sql`select set_config('app.scope', ${principal.scope}, true)`)
  return new Map(rows.map((row) => [row.sessionId as string, row.value]))
}

export async function findEmployee(tx: Tx, orgId: string, id: string) {
  const [row] = await tx
    .select({ id: employees.id, name: employees.name, branchId: employees.branchId, status: employees.status })
    .from(employees)
    .where(and(eq(employees.orgId, orgId), eq(employees.id, id), isNull(employees.deletedAt)))
    .limit(1)
  return row
}

export async function findEmployeeByUser(tx: Tx, orgId: string, userId: string) {
  const [row] = await tx
    .select({ id: employees.id })
    .from(employees)
    .where(and(eq(employees.orgId, orgId), eq(employees.userId, userId), isNull(employees.deletedAt)))
    .limit(1)
  return row
}

export async function findEnrolmentOnCourse(
  tx: Tx,
  orgId: string,
  courseCode: string,
  employeeId: string,
): Promise<EnrolmentRow | undefined> {
  const [row] = await tx
    .select()
    .from(trainingEnrolments)
    .where(
      and(
        liveEnrolment(orgId),
        eq(trainingEnrolments.courseCode, courseCode),
        eq(trainingEnrolments.employeeId, employeeId),
      ),
    )
    .limit(1)
    .for('update')
  return row
}

export async function findEnrolmentOnSession(
  tx: Tx,
  orgId: string,
  sessionId: string,
  id: string,
): Promise<EnrolmentRow | undefined> {
  const [row] = await tx
    .select()
    .from(trainingEnrolments)
    .where(and(liveEnrolment(orgId), eq(trainingEnrolments.id, id), eq(trainingEnrolments.sessionId, sessionId)))
    .limit(1)
    .for('update')
  return row
}

export async function insertEnrolment(
  tx: Tx,
  values: typeof trainingEnrolments.$inferInsert,
): Promise<EnrolmentRow> {
  const [row] = await tx.insert(trainingEnrolments).values(values).returning()
  return row
}

export async function updateEnrolment(
  tx: Tx,
  orgId: string,
  id: string,
  values: Partial<typeof trainingEnrolments.$inferInsert>,
): Promise<EnrolmentRow | undefined> {
  const [row] = await tx
    .update(trainingEnrolments)
    .set(values)
    .where(and(liveEnrolment(orgId), eq(trainingEnrolments.id, id)))
    .returning()
  return row
}

/** One employee's enrolments with their session, newest first. */
export function listOwnEnrolments(tx: Tx, orgId: string, employeeId: string) {
  return tx
    .select({ enrolment: trainingEnrolments, session: trainingSessions })
    .from(trainingEnrolments)
    .leftJoin(
      trainingSessions,
      and(
        eq(trainingSessions.orgId, trainingEnrolments.orgId),
        eq(trainingSessions.id, trainingEnrolments.sessionId),
        isNull(trainingSessions.deletedAt),
      ),
    )
    .where(and(liveEnrolment(orgId), eq(trainingEnrolments.employeeId, employeeId)))
    .orderBy(desc(trainingEnrolments.createdAt), desc(trainingEnrolments.id))
}
