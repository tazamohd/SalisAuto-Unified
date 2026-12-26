import { and, eq, isNull, sql } from 'drizzle-orm'
import type { TechnicianSkill } from '@salis/contract'
import { technicians } from '../../db/schema'
import type { Tx } from '../../db/tenant'

const COLUMNS = { id: technicians.id, version: technicians.version, skills: technicians.skills }

export async function lockTechnician(tx: Tx, orgId: string, id: string) {
  const [row] = await tx
    .select(COLUMNS)
    .from(technicians)
    .where(and(eq(technicians.orgId, orgId), eq(technicians.id, id), isNull(technicians.deletedAt)))
    .limit(1)
    .for('update')
  return row
}

export async function saveSkills(tx: Tx, id: string, skills: TechnicianSkill[], userId: string) {
  const [row] = await tx
    .update(technicians)
    .set({ skills, updatedBy: userId, updatedAt: sql`now()` })
    .where(eq(technicians.id, id))
    .returning(COLUMNS)
  return row
}
