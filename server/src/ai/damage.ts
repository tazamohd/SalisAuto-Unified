/** Damage assessment (AI3) — an advisory draft, never an estimate.
 *
 *  The registry used to park "Smart Damage Assessment" behind a computer-
 *  vision model this deployment does not have. The useful part of the feature
 *  does not need one: an inspector records what they see (zone, type,
 *  severity) and a fixed, reviewable repair-operations table turns that into a
 *  draft list of operations, labour minutes and catalog parts. No image is
 *  classified, no model decides anything, and the result is stored with
 *  `status: 'advisory'` — the database refuses any other value but
 *  `discarded`. Turning it into an estimate is a separate, human action
 *  through the ordinary estimate screen, which reprices every line itself.
 *
 *  Prices are *copied* from the matching catalog part, never computed and
 *  never totalled here (`AI_GOVERNANCE.md` §3.3: money is server-owned, and a
 *  draft total would read as a quote).
 */
import { and, desc, eq, ilike, isNull, or } from 'drizzle-orm'
import { ulid } from 'ulid'
import type {
  DamageAssessment,
  DamageAssessmentCreate,
  DamageDraftLine,
  DamageObservation,
  DamageZone,
} from '@salis/contract'
import { fieldHidden } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { damageAssessments, jobCards, parts, vehicles } from '../db/schema'
import type { Principal, Tx } from '../db/tenant'
import type { RequestMeta } from '../http/context'
import { conflict, notFound } from '../http/errors'

const ZONE_LABEL: Record<DamageZone, { en: string; ar: string; glass: boolean; search: string[] }> = {
  front_bumper: { en: 'Front bumper', ar: 'الصدام الأمامي', glass: false, search: ['front bumper', 'bumper'] },
  rear_bumper: { en: 'Rear bumper', ar: 'الصدام الخلفي', glass: false, search: ['rear bumper', 'bumper'] },
  hood: { en: 'Hood', ar: 'غطاء المحرك', glass: false, search: ['hood', 'bonnet'] },
  trunk: { en: 'Trunk lid', ar: 'غطاء الصندوق', glass: false, search: ['trunk', 'boot lid'] },
  roof: { en: 'Roof', ar: 'السقف', glass: false, search: ['roof'] },
  front_left_fender: { en: 'Front left fender', ar: 'الرفرف الأمامي الأيسر', glass: false, search: ['fender'] },
  front_right_fender: { en: 'Front right fender', ar: 'الرفرف الأمامي الأيمن', glass: false, search: ['fender'] },
  rear_left_quarter: { en: 'Rear left quarter panel', ar: 'اللوح الربعي الخلفي الأيسر', glass: false, search: ['quarter panel'] },
  rear_right_quarter: { en: 'Rear right quarter panel', ar: 'اللوح الربعي الخلفي الأيمن', glass: false, search: ['quarter panel'] },
  left_front_door: { en: 'Left front door', ar: 'الباب الأمامي الأيسر', glass: false, search: ['door'] },
  right_front_door: { en: 'Right front door', ar: 'الباب الأمامي الأيمن', glass: false, search: ['door'] },
  left_rear_door: { en: 'Left rear door', ar: 'الباب الخلفي الأيسر', glass: false, search: ['door'] },
  right_rear_door: { en: 'Right rear door', ar: 'الباب الخلفي الأيمن', glass: false, search: ['door'] },
  windshield: { en: 'Windshield', ar: 'الزجاج الأمامي', glass: true, search: ['windshield', 'windscreen'] },
  headlight: { en: 'Headlight', ar: 'المصباح الأمامي', glass: true, search: ['headlight', 'head lamp'] },
  taillight: { en: 'Taillight', ar: 'المصباح الخلفي', glass: true, search: ['taillight', 'tail lamp'] },
  side_mirror: { en: 'Side mirror', ar: 'المرآة الجانبية', glass: true, search: ['mirror'] },
}

type Operation = DamageDraftLine['operation']

const OP_LABEL: Record<Operation, { en: string; ar: string }> = {
  refinish: { en: 'Refinish', ar: 'إعادة طلاء' },
  repair: { en: 'Repair', ar: 'إصلاح' },
  replace: { en: 'Replace', ar: 'استبدال' },
}

/** The repair-operations table: (type, severity) → operation and minutes.
 *  Glass and lamps are never repaired here — any crack or break replaces. */
export function operationFor(observation: DamageObservation): { operation: Operation; minutes: number } {
  const glass = ZONE_LABEL[observation.zone].glass
  const { type, severity } = observation
  if (type === 'broken' || (glass && type === 'crack')) return { operation: 'replace', minutes: glass ? 60 : 120 }
  if (type === 'crack') return severity === 'severe' ? { operation: 'replace', minutes: 120 } : { operation: 'repair', minutes: severity === 'minor' ? 60 : 120 }
  if (type === 'dent') {
    if (severity === 'severe') return { operation: 'replace', minutes: 150 }
    return { operation: 'repair', minutes: severity === 'minor' ? 60 : 150 }
  }
  if (type === 'scratch') {
    if (severity === 'severe') return { operation: 'repair', minutes: 150 }
    return { operation: 'refinish', minutes: severity === 'minor' ? 45 : 90 }
  }
  /* paint */
  return { operation: 'refinish', minutes: severity === 'minor' ? 90 : severity === 'moderate' ? 120 : 180 }
}

/** Minutes to refinish a replaced, painted panel. */
const REFINISH_AFTER_REPLACE = 90

async function catalogPart(tx: Tx, zone: DamageZone) {
  const terms = ZONE_LABEL[zone].search
  const [row] = await tx
    .select({ sku: parts.sku, name: parts.name, priceHalalas: parts.priceHalalas })
    .from(parts)
    .where(and(isNull(parts.deletedAt), or(...terms.map((term) => ilike(parts.name, `%${term}%`)))))
    .orderBy(parts.sku)
    .limit(1)
  return row
}

export async function draftFromObservations(
  tx: Tx,
  observations: readonly DamageObservation[],
): Promise<{ lines: DamageDraftLine[]; labourMinutes: number }> {
  const lines: DamageDraftLine[] = []
  let labourMinutes = 0
  for (const observation of observations) {
    const zone = ZONE_LABEL[observation.zone]
    const { operation, minutes } = operationFor(observation)
    const op = OP_LABEL[operation]
    if (operation === 'replace') {
      const part = await catalogPart(tx, observation.zone)
      lines.push({
        zone: observation.zone,
        operation,
        description: part ? `${zone.en} — ${part.name}` : `${zone.en} (part to be sourced)`,
        descriptionAr: `${zone.ar}${part ? '' : ' (يلزم توفير القطعة)'}`,
        kind: 'part',
        qty: 1,
        labourMinutes: 0,
        partSku: part?.sku ?? null,
        unitPriceHalalas: part ? Number(part.priceHalalas) : null,
      })
    }
    lines.push({
      zone: observation.zone,
      operation,
      description: `${op.en}: ${zone.en}`,
      descriptionAr: `${op.ar}: ${zone.ar}`,
      kind: 'labour',
      qty: 1,
      labourMinutes: minutes,
      partSku: null,
      unitPriceHalalas: null,
    })
    labourMinutes += minutes
    if (operation === 'replace' && !zone.glass) {
      lines.push({
        zone: observation.zone,
        operation: 'refinish',
        description: `${OP_LABEL.refinish.en}: ${zone.en}`,
        descriptionAr: `${OP_LABEL.refinish.ar}: ${zone.ar}`,
        kind: 'labour',
        qty: 1,
        labourMinutes: REFINISH_AFTER_REPLACE,
        partSku: null,
        unitPriceHalalas: null,
      })
      labourMinutes += REFINISH_AFTER_REPLACE
    }
  }
  return { lines, labourMinutes }
}

type Row = typeof damageAssessments.$inferSelect

export function presentAssessment(row: Row, principal: Principal): DamageAssessment {
  const draft = row.draft as DamageAssessment['draft']
  const pricesHidden = fieldHidden('Estimate prices', principal.role)
  return {
    id: row.id,
    jobCardId: row.jobCardId,
    vehicleId: row.vehicleId,
    observations: row.observations as DamageObservation[],
    draft: pricesHidden
      ? { ...draft, lines: draft.lines.map((line) => ({ ...line, unitPriceHalalas: null })) }
      : draft,
    labourMinutes: row.labourMinutes,
    status: row.status as DamageAssessment['status'],
    createdAt: row.createdAt.toISOString(),
  }
}

export async function createAssessment(
  tx: Tx,
  principal: Principal,
  input: DamageAssessmentCreate,
  meta: RequestMeta,
): Promise<DamageAssessment> {
  /* Both references are looked up under the caller's RLS context: an id from
   * another organization is a 404, never a silent link. */
  if (input.jobCardId) {
    const [job] = await tx.select({ id: jobCards.id }).from(jobCards).where(and(eq(jobCards.id, input.jobCardId), isNull(jobCards.deletedAt))).limit(1)
    if (!job) throw notFound('Job card')
  }
  if (input.vehicleId) {
    const [vehicle] = await tx.select({ id: vehicles.id }).from(vehicles).where(and(eq(vehicles.id, input.vehicleId), isNull(vehicles.deletedAt))).limit(1)
    if (!vehicle) throw notFound('Vehicle')
  }
  const { lines, labourMinutes } = await draftFromObservations(tx, input.observations)
  const id = ulid()
  const [row] = await tx
    .insert(damageAssessments)
    .values({
      id,
      orgId: principal.orgId,
      branchId: principal.branchId,
      jobCardId: input.jobCardId ?? null,
      vehicleId: input.vehicleId ?? null,
      observations: input.observations,
      draft: {
        lines,
        advisory: true,
        basis: 'Recorded observations mapped through the fixed repair-operations table; no image analysis.',
      },
      labourMinutes,
      status: 'advisory',
      createdBy: principal.userId,
      updatedBy: principal.userId,
    } as never)
    .returning()
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'damage_assessment',
    entityId: id,
    after: row,
    ...meta,
  })
  return presentAssessment(row as Row, principal)
}

export async function listAssessments(tx: Tx, principal: Principal, jobCardId?: string): Promise<DamageAssessment[]> {
  const rows = await tx
    .select()
    .from(damageAssessments)
    .where(
      and(
        eq(damageAssessments.orgId, principal.orgId),
        isNull(damageAssessments.deletedAt),
        jobCardId ? eq(damageAssessments.jobCardId, jobCardId) : undefined,
      ),
    )
    .orderBy(desc(damageAssessments.createdAt))
    .limit(50)
  return rows.map((row) => presentAssessment(row, principal))
}

export async function discardAssessment(
  tx: Tx,
  principal: Principal,
  id: string,
  meta: RequestMeta,
): Promise<DamageAssessment> {
  const [before] = await tx
    .select()
    .from(damageAssessments)
    .where(and(eq(damageAssessments.id, id), eq(damageAssessments.orgId, principal.orgId), isNull(damageAssessments.deletedAt)))
    .limit(1)
  if (!before) throw notFound('Damage assessment')
  if (before.status === 'discarded') throw conflict('This assessment is already discarded.')
  const [after] = await tx
    .update(damageAssessments)
    .set({ status: 'discarded', updatedBy: principal.userId })
    .where(eq(damageAssessments.id, id))
    .returning()
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'damage_assessment',
    entityId: id,
    before: { status: before.status },
    after: { status: 'discarded' },
    ...meta,
  })
  return presentAssessment(after as Row, principal)
}
