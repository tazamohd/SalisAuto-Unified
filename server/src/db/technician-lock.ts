/** Keeps handing out work and removing a technician from passing each other.
 *
 *  Removing someone is refused while they have work in hand, which is a count.
 *  Without a lock, work written between that count and the commit lands on a
 *  technician who is gone. Whoever gives work takes the lock shared, so they
 *  never wait for each other; the removal takes it alone. Both hold it to the
 *  end of their transaction. */
import { and, eq, isNotNull, sql } from 'drizzle-orm'
import { ruleViolated } from '../http/errors'
import { technicians } from './schema'
import type { Tx } from './tenant'

const keyOf = (id: string) => sql`hashtextextended(${`technician-work:${id}`}, 0)`

/** Call before writing work for a technician: `false` when they have been
 *  removed. Any read of the technician made before this call may be stale. */
export async function holdTechnician(tx: Tx, id: string): Promise<boolean> {
  await tx.execute(sql`select pg_advisory_xact_lock_shared(${keyOf(id)})`)
  const [removed] = await tx
    .select({ id: technicians.id })
    .from(technicians)
    .where(and(eq(technicians.id, id), isNotNull(technicians.deletedAt)))
    .limit(1)
  return !removed
}

const REMOVED = {
  en: 'This technician is no longer on the list. Choose someone else.',
  ar: 'لم يعد هذا الفني في القائمة. اختر شخصًا آخر.',
}

/** `holdTechnician` for a booking, where a technician is optional. */
export async function assertTechnicianBookable(tx: Tx, id: string | null | undefined): Promise<void> {
  if (id && !(await holdTechnician(tx, id))) throw ruleViolated(REMOVED.en, 'technicianId', REMOVED)
}

/** Call before counting what a technician has in hand, to remove them. */
export async function lockTechnicianForRemoval(tx: Tx, id: string): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(${keyOf(id)})`)
}
