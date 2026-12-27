/** Recording a technician's skills. The list is written whole, on the version
 *  the writer read, so two people editing it cannot drop each other's rows. */
import type { TechnicianSkills, TechnicianSkillsWrite } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { notFound, versionConflict } from '../../http/errors'
import * as repo from './technician-skills.repository'

const CHANGED = {
  en: 'This technician was changed since you opened them. Reload and try again.',
  ar: 'تغيّرت بيانات هذا الفني منذ أن فتحتها. أعد التحميل ثم حاول مرة أخرى.',
}

/** A technician the caller cannot see, another organization's included, is a
 *  404. */
export async function writeSkills(
  tx: Tx,
  principal: Principal,
  technicianId: string,
  { skills, expectedVersion }: TechnicianSkillsWrite,
  meta: Partial<RequestMeta> = {},
): Promise<TechnicianSkills> {
  const before = await repo.lockTechnician(tx, principal.orgId, technicianId)
  if (!before) throw notFound('Technician')
  if (before.version !== expectedVersion) throw versionConflict(CHANGED.en, CHANGED)
  const after = await repo.saveSkills(tx, before.id, skills, principal.userId)
  if (!after) throw notFound('Technician')
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'technician',
    entityId: after.id,
    before: { skills: before.skills },
    after: { skills: after.skills },
    ...meta,
  })
  return { technicianId: after.id, version: after.version, skills: after.skills }
}
