/** Record history: resolving a record under the caller's RLS context, reading
 *  its audit trail, and the segregation-of-duties conflicts that trail
 *  evidences. Read-only — nothing here writes.
 *
 *  Queries live in `history.repository.ts`; the module gate and the
 *  per-role redaction of each entry are the route's.
 */
import { findOne } from '../../query'
import type { CollectionDef } from '../../registry'
import type { Principal, Tx } from '../../db/tenant'
import { activitiesOf, sodCounterpart, sodRuleFor, type AuditFact } from '../../security/sod'
import { ownScopeNarrow } from '../collections/collections.repository'
import * as repo from './history.repository'
import type { AuditTrailRow } from './history.repository'

export type { AuditTrailRow } from './history.repository'

/** A single actor holding both sides of a declared pair on this record. */
export interface TrailSodConflict {
  actorId: string
  a: string
  b: string
  risk: string
}

/** The record's ULID and its audit trail, oldest first. */
export async function readRecordTrail(
  tx: Tx,
  principal: Principal,
  def: CollectionDef,
  ref: string,
): Promise<{ entityId: string; rows: AuditTrailRow[] }> {
  /* Resolve the record under RLS first: another org's id or code is a 404
   * here (findOne throws notFound), before a single audit row is read. The
   * resolved ULID is what the audit log keys `entityId` on. A technician is
   * held to their own jobs here as on the record itself: the trail names the
   * same customer the record would. */
  const row = await findOne(tx, def, ref, { extra: ownScopeNarrow(tx, def, principal) })
  const entityId = String(row.id)
  const rows = await repo.listAuditTrail(tx, def.entity, entityId)
  return { entityId, rows }
}

/** The SOD reading of one trail row. */
export function trailFactOf(row: AuditTrailRow): AuditFact {
  return {
    actorId: row.actorId,
    action: row.action,
    entity: row.entity,
    before: row.before,
    after: row.after,
  }
}

/** Every SOD conflict the trail evidences: an actor who performed both an
 *  activity and its declared counterpart on this record. This is the reporting
 *  form of `sodViolation` — it names the conflicts rather than throwing on the
 *  next attempt, so a screen can highlight the offending rows. */
export function trailConflictsIn(facts: (AuditFact & { actorId: string | null })[]): TrailSodConflict[] {
  /* actorId → the set of activities that actor evidenced on this record. */
  const byActor = new Map<string, Set<string>>()
  for (const fact of facts) {
    if (!fact.actorId) continue
    const set = byActor.get(fact.actorId) ?? new Set<string>()
    for (const activity of activitiesOf(fact)) set.add(activity)
    byActor.set(fact.actorId, set)
  }

  const seen = new Set<string>()
  const conflicts: TrailSodConflict[] = []
  for (const [actorId, activities] of byActor) {
    for (const activity of activities) {
      const counterpart = sodCounterpart(activity)
      if (!counterpart || !activities.has(counterpart)) continue
      const rule = sodRuleFor(activity)
      if (!rule) continue
      /* One conflict per (actor, pair), not one per direction. */
      const key = `${actorId}:${[rule.a, rule.b].sort().join('|')}`
      if (seen.has(key)) continue
      seen.add(key)
      conflicts.push({ actorId, a: rule.a, b: rule.b, risk: rule.risk })
    }
  }
  return conflicts
}
