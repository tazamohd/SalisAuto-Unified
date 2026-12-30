/** The technician's own profile: every query behind
 *  `GET` / `PATCH /technician-profile/me`.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. RLS (`r_own` on
 *  `technician_profiles`) is what keeps a technician to their own row; the
 *  predicates here only name which row that is.
 */
import { and, eq, isNull } from 'drizzle-orm'
import { technicianProfiles, technicians } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type TechnicianRow = typeof technicians.$inferSelect
export type TechnicianProfileRow = typeof technicianProfiles.$inferSelect

/** The live technician record linked to this user. */
export async function findTechnicianByUser(tx: Tx, userId: string): Promise<TechnicianRow | undefined> {
  const [row] = await tx
    .select()
    .from(technicians)
    .where(and(eq(technicians.userId, userId), isNull(technicians.deletedAt)))
    .limit(1)
  return row
}

/** The live profile row of this technician. */
export async function findProfileByTechnician(
  tx: Tx,
  technicianId: string,
): Promise<TechnicianProfileRow | undefined> {
  const [row] = await tx
    .select()
    .from(technicianProfiles)
    .where(and(eq(technicianProfiles.technicianId, technicianId), isNull(technicianProfiles.deletedAt)))
    .limit(1)
  return row
}

/** Version-checked update; `undefined` when the row moved since it was read. */
export async function updateProfile(
  tx: Tx,
  id: string,
  version: number,
  values: Partial<typeof technicianProfiles.$inferInsert>,
): Promise<TechnicianProfileRow | undefined> {
  const [row] = await tx
    .update(technicianProfiles)
    .set(values)
    .where(and(eq(technicianProfiles.id, id), eq(technicianProfiles.version, version)))
    .returning()
  return row
}

export async function insertProfile(
  tx: Tx,
  values: typeof technicianProfiles.$inferInsert,
): Promise<TechnicianProfileRow | undefined> {
  const [row] = await tx.insert(technicianProfiles).values(values).returning()
  return row
}
