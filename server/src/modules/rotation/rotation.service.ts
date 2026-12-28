/** Shift templates and staff rotation: who may write what, and generation.
 *
 *  The route checks the `technicians` grant; RLS (`drizzle/0209`) hides the
 *  four tables from the `own`/`assigned` scopes and another branch's rows from
 *  a branch scope. What is decided here:
 *
 *   - A template with no branch serves every branch, so only a caller whose
 *     scope is the whole organisation may create, change or delete one. RLS
 *     would let a branch manager (a NULL branch passes `r_branch`), so this is
 *     the guard.
 *   - A pattern belongs to one branch; its templates are that branch's or
 *     organisation-wide, and its people are that branch's.
 *   - Generation replaces only its own unpublished drafts. A published shift, or
 *     one a person has edited, is never touched, and a day whose shift a person
 *     moved or deleted is not rostered again.
 *   - Generation and every pattern or assignment write take the branch's lock
 *     first, before any row lock, so they run one after another.
 *
 *  Queries live in `rotation.repository.ts`.
 */
import { ulid } from 'ulid'
import type {
  RotationAssignmentCreate,
  RotationAssignmentUpdate,
  RotationGenerate,
  RotationPatternCreate,
  RotationPatternUpdate,
  RotationResult,
  ShiftTemplateCreate,
  ShiftTemplateUpdate,
} from '@salis/contract'
import { datesBetween, rotationDayIndex } from '@salis/contract/rules'
import { writeAudit, type AuditInput } from '../../audit/audit'
import { orgDay } from '../../db/org-timezone'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, conflict, forbidden, notFound, ruleViolated } from '../../http/errors'
import * as repo from './rotation.repository'
import type { PatternRow, TemplateRow } from './rotation.repository'

type AuditMeta = Partial<RequestMeta>

const wholeOrganisation = (principal: Principal) => principal.scope === 'all' || principal.scope === 'platform'

/** A branch the caller may plan for. Anything else is the same 404 as a branch
 *  that does not exist. */
async function requireBranch(tx: Tx, principal: Principal, branchId: string): Promise<void> {
  if (!wholeOrganisation(principal) && branchId !== principal.branchId) throw notFound('Branch')
  if (!(await repo.findBranch(tx, principal.orgId, branchId))) throw notFound('Branch')
}

/** Takes the branch lock for an existing pattern or assignment, before the row
 *  itself is locked and re-read. */
async function lockBranchOf(tx: Tx, principal: Principal, branchId: string | undefined, what: string) {
  if (!branchId) throw notFound(what)
  await repo.lockBranchRotation(tx, principal.orgId, branchId)
}

function audit(
  tx: Tx,
  principal: Principal,
  meta: AuditMeta,
  input: Pick<AuditInput, 'action' | 'entity' | 'entityId' | 'before' | 'after' | 'branchId'>,
) {
  return writeAudit(tx, { actor: principal, ...meta, ...input })
}

/* ────────────────────────────────────────────────────────────── overview */

export async function overview(tx: Tx, principal: Principal, branchId: string) {
  await requireBranch(tx, principal, branchId)
  const templates = await repo.listTemplates(tx, principal.orgId, branchId)
  const patterns = await repo.listPatterns(tx, principal.orgId, branchId)
  const days = await repo.listPatternDays(tx, principal.orgId, patterns.map((p) => p.id))
  const assignments = await repo.listAssignments(tx, principal.orgId, branchId)
  return {
    templates,
    patterns: patterns.map((pattern) => ({
      pattern,
      days: days.filter((day) => day.patternId === pattern.id).map((day) => day.shiftTemplateId),
    })),
    assignments,
  }
}

/* ────────────────────────────────────────────────────────────── templates */

function checkShape(startMinute: number, endMinute: number, breakMinutes: number): void {
  if (endMinute <= startMinute || endMinute > startMinute + 1440) {
    throw badRequest('A shift must end after it starts and last no longer than 24 hours.', 'endMinute')
  }
  if (breakMinutes >= endMinute - startMinute) {
    throw badRequest('The break must be shorter than the shift.', 'breakMinutes')
  }
}

export async function createTemplate(tx: Tx, principal: Principal, input: ShiftTemplateCreate, meta: AuditMeta) {
  const branchId = input.branchId === undefined && !wholeOrganisation(principal) ? principal.branchId : (input.branchId ?? null)
  if (branchId === null) {
    if (!wholeOrganisation(principal)) {
      throw forbidden({
        en: 'Only someone who runs the whole organisation can add a template for every branch.',
        ar: 'لا يضيف قالبًا لكل الفروع إلا من يدير المنشأة كلها.',
      })
    }
  } else {
    await requireBranch(tx, principal, branchId)
  }
  checkShape(input.startMinute, input.endMinute, input.breakMinutes ?? 0)
  const row = await repo.insertTemplate(tx, {
    ...input,
    id: ulid(),
    orgId: principal.orgId,
    branchId,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  await audit(tx, principal, meta, { action: 'create', entity: 'shift_template', entityId: row.id, after: row, branchId })
  return row
}

async function writableTemplate(tx: Tx, principal: Principal, id: string): Promise<TemplateRow> {
  const row = await repo.lockTemplate(tx, principal.orgId, id)
  if (!row) throw notFound('Shift template')
  if (row.branchId === null && !wholeOrganisation(principal)) {
    throw forbidden({
      en: 'This template serves every branch. Only someone who runs the whole organisation can change it.',
      ar: 'هذا القالب مستخدم في كل الفروع، ولا يغيّره إلا من يدير المنشأة كلها.',
    })
  }
  return row
}

export async function updateTemplate(
  tx: Tx,
  principal: Principal,
  id: string,
  input: ShiftTemplateUpdate,
  meta: AuditMeta,
) {
  const before = await writableTemplate(tx, principal, id)
  checkShape(
    input.startMinute ?? before.startMinute,
    input.endMinute ?? before.endMinute,
    input.breakMinutes ?? before.breakMinutes,
  )
  const row = await repo.updateTemplate(tx, principal.orgId, id, { ...input, updatedBy: principal.userId })
  await audit(tx, principal, meta, {
    action: 'update',
    entity: 'shift_template',
    entityId: id,
    before,
    after: row,
    branchId: row.branchId,
  })
  return row
}

export async function deleteTemplate(tx: Tx, principal: Principal, id: string, meta: AuditMeta) {
  const before = await writableTemplate(tx, principal, id)
  if (await repo.templateInUse(tx, principal.orgId, id)) {
    throw conflict('A rotation pattern uses this template. Change the pattern first.')
  }
  await repo.updateTemplate(tx, principal.orgId, id, { deletedAt: new Date(), updatedBy: principal.userId })
  await audit(tx, principal, meta, {
    action: 'delete',
    entity: 'shift_template',
    entityId: id,
    before,
    branchId: before.branchId,
  })
}

/* ─────────────────────────────────────────────────────────────── patterns */

/** Every working day names a live template of this branch or of the whole
 *  organisation. One already in the pattern may stay after it is retired. */
async function checkTemplates(
  tx: Tx,
  principal: Principal,
  branchId: string,
  days: (string | null)[],
  alreadyUsed: ReadonlySet<string | null> = new Set(),
): Promise<void> {
  const ids = [...new Set(days.filter((id): id is string => id !== null))]
  const found = new Map((await repo.findTemplates(tx, principal.orgId, ids)).map((t) => [t.id, t]))
  for (const id of ids) {
    const template = found.get(id)
    if (!template) throw badRequest('That shift template does not exist.', 'days')
    if (template.branchId !== null && template.branchId !== branchId) {
      throw ruleViolated('That shift template belongs to another branch.', 'days')
    }
    if (!template.active && !alreadyUsed.has(id)) {
      throw ruleViolated('That shift template is no longer in use.', 'days')
    }
  }
}

function dayRows(principal: Principal, pattern: PatternRow, days: (string | null)[]) {
  return days.map((shiftTemplateId, dayIndex) => ({
    id: ulid(),
    orgId: principal.orgId,
    branchId: pattern.branchId,
    patternId: pattern.id,
    dayIndex,
    shiftTemplateId,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  }))
}

export async function createPattern(tx: Tx, principal: Principal, input: RotationPatternCreate, meta: AuditMeta) {
  const { days, ...fields } = input
  await requireBranch(tx, principal, fields.branchId)
  await repo.lockBranchRotation(tx, principal.orgId, fields.branchId)
  await checkTemplates(tx, principal, fields.branchId, days)
  const pattern = await repo.insertPattern(tx, {
    ...fields,
    id: ulid(),
    orgId: principal.orgId,
    cycleDays: days.length,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  await repo.insertPatternDays(tx, dayRows(principal, pattern, days))
  await audit(tx, principal, meta, {
    action: 'create',
    entity: 'rotation_pattern',
    entityId: pattern.id,
    after: { ...pattern, days },
    branchId: pattern.branchId,
  })
  return { pattern, days }
}

async function loadPattern(tx: Tx, principal: Principal, id: string): Promise<PatternRow> {
  await lockBranchOf(tx, principal, await repo.patternBranch(tx, principal.orgId, id), 'Rotation pattern')
  const row = await repo.lockPattern(tx, principal.orgId, id)
  if (!row) throw notFound('Rotation pattern')
  return row
}

export async function updatePattern(
  tx: Tx,
  principal: Principal,
  id: string,
  input: RotationPatternUpdate,
  meta: AuditMeta,
) {
  const before = await loadPattern(tx, principal, id)
  const branchId = before.branchId!
  const { days, ...fields } = input
  const current = (await repo.listPatternDays(tx, principal.orgId, [id])).map((day) => day.shiftTemplateId)

  if (days) {
    await checkTemplates(tx, principal, branchId, days, new Set(current))
    const assigned = await repo.listAssignmentsOfPattern(tx, principal.orgId, id)
    if (assigned.some((a) => a.offsetDays >= days.length)) {
      throw ruleViolated(
        'Someone on this pattern starts further into the cycle than the new length. Change their start day first.',
        'days',
      )
    }
    await repo.deletePatternDays(tx, principal.orgId, id, principal.userId)
  }
  const pattern = await repo.updatePattern(tx, principal.orgId, id, {
    ...fields,
    ...(days ? { cycleDays: days.length } : {}),
    updatedBy: principal.userId,
  })
  if (days) await repo.insertPatternDays(tx, dayRows(principal, pattern, days))
  /* Drafts made from what the pattern no longer says. */
  if (
    pattern.active !== before.active ||
    String(pattern.anchorDate) !== String(before.anchorDate) ||
    (days !== undefined && days.join() !== current.join())
  ) {
    const assigned = await repo.listAssignmentsOfPattern(tx, principal.orgId, id)
    await repo.removeRotationDrafts(tx, principal.orgId, principal.userId, {
      branchId,
      from: await orgDay(tx, principal.orgId),
      assignmentIds: assigned.map((a) => a.id),
    })
  }
  await audit(tx, principal, meta, {
    action: 'update',
    entity: 'rotation_pattern',
    entityId: id,
    before: { ...before, days: current },
    after: { ...pattern, days: days ?? current },
    branchId,
  })
  return { pattern, days: days ?? current }
}

export async function deletePattern(tx: Tx, principal: Principal, id: string, meta: AuditMeta) {
  const before = await loadPattern(tx, principal, id)
  const today = await orgDay(tx, principal.orgId)
  const assigned = await repo.listAssignmentsOfPattern(tx, principal.orgId, id)
  if (assigned.some((a) => a.effectiveTo === null || String(a.effectiveTo) >= today)) {
    throw conflict('People are still on this pattern. End or remove their assignments first.')
  }
  const stamp = { deletedAt: new Date(), updatedBy: principal.userId }
  for (const assignment of assigned) await repo.updateAssignment(tx, principal.orgId, assignment.id, stamp)
  await repo.deletePatternDays(tx, principal.orgId, id, principal.userId)
  await repo.updatePattern(tx, principal.orgId, id, stamp)
  await audit(tx, principal, meta, {
    action: 'delete',
    entity: 'rotation_pattern',
    entityId: id,
    before,
    branchId: before.branchId,
  })
}

/* ──────────────────────────────────────────────────────────── assignments */

function checkAssignment(pattern: PatternRow, offsetDays: number, from: string, to: string | null): void {
  if (offsetDays >= pattern.cycleDays) {
    throw badRequest('The start day is past the end of the cycle.', 'offsetDays')
  }
  if (to !== null && to < from) {
    throw badRequest('The last day cannot be before the first.', 'effectiveTo')
  }
}

/** A person with a home branch rotates there; one without can rotate anywhere. */
async function assignableEmployee(tx: Tx, principal: Principal, employeeId: string, branchId: string) {
  const [employee] = await repo.findEmployees(tx, principal.orgId, [employeeId])
  if (!employee) throw badRequest('That employee does not exist.', 'employeeId')
  if (employee.status === 'terminated') {
    throw ruleViolated('A terminated employee cannot be scheduled.', 'employeeId')
  }
  if (employee.branchId && employee.branchId !== branchId) {
    throw ruleViolated('That employee belongs to another branch.', 'employeeId')
  }
  return employee
}

export async function createAssignment(tx: Tx, principal: Principal, input: RotationAssignmentCreate, meta: AuditMeta) {
  const pattern = await loadPattern(tx, principal, input.patternId)
  const offsetDays = input.offsetDays ?? 0
  const effectiveTo = input.effectiveTo ?? null
  checkAssignment(pattern, offsetDays, input.effectiveFrom, effectiveTo)
  const employee = await assignableEmployee(tx, principal, input.employeeId, pattern.branchId!)
  const row = await repo.insertAssignment(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: pattern.branchId,
    patternId: pattern.id,
    employeeId: employee.id,
    offsetDays,
    effectiveFrom: input.effectiveFrom,
    effectiveTo,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  await audit(tx, principal, meta, {
    action: 'create',
    entity: 'rotation_assignment',
    entityId: row.id,
    after: row,
    branchId: row.branchId,
  })
  return { assignment: row, employeeName: employee.name }
}

async function loadAssignment(tx: Tx, principal: Principal, id: string) {
  await lockBranchOf(tx, principal, await repo.assignmentBranch(tx, principal.orgId, id), 'Rotation assignment')
  const row = await repo.lockAssignment(tx, principal.orgId, id)
  if (!row) throw notFound('Rotation assignment')
  return row
}

export async function updateAssignment(
  tx: Tx,
  principal: Principal,
  id: string,
  input: RotationAssignmentUpdate,
  meta: AuditMeta,
) {
  const before = await loadAssignment(tx, principal, id)
  const pattern = await loadPattern(tx, principal, before.patternId)
  checkAssignment(
    pattern,
    input.offsetDays ?? before.offsetDays,
    input.effectiveFrom ?? String(before.effectiveFrom),
    input.effectiveTo === undefined ? before.effectiveTo : input.effectiveTo,
  )
  const row = await repo.updateAssignment(tx, principal.orgId, id, { ...input, updatedBy: principal.userId })
  /* Drafts the assignment no longer calls for. A new start day moves every
   * one of them; a new period drops those outside it. */
  const shifted = row.offsetDays !== before.offsetDays
  const narrowed =
    String(row.effectiveFrom) !== String(before.effectiveFrom) || String(row.effectiveTo) !== String(before.effectiveTo)
  if (shifted || narrowed) {
    await repo.removeRotationDrafts(tx, principal.orgId, principal.userId, {
      branchId: row.branchId!,
      from: await orgDay(tx, principal.orgId),
      assignmentIds: [id],
      outside: shifted
        ? undefined
        : { from: String(row.effectiveFrom), to: row.effectiveTo === null ? null : String(row.effectiveTo) },
    })
  }
  const [employee] = await repo.findEmployees(tx, principal.orgId, [row.employeeId])
  await audit(tx, principal, meta, {
    action: 'update',
    entity: 'rotation_assignment',
    entityId: id,
    before,
    after: row,
    branchId: row.branchId,
  })
  return { assignment: row, employeeName: employee?.name ?? null }
}

/** Takes someone off a pattern, with the drafts it had rostered from today on.
 *  Published and hand-edited shifts stay. */
export async function deleteAssignment(tx: Tx, principal: Principal, id: string, meta: AuditMeta) {
  const before = await loadAssignment(tx, principal, id)
  await repo.removeRotationDrafts(tx, principal.orgId, principal.userId, {
    branchId: before.branchId!,
    from: await orgDay(tx, principal.orgId),
    assignmentIds: [id],
  })
  await repo.updateAssignment(tx, principal.orgId, id, { deletedAt: new Date(), updatedBy: principal.userId })
  await audit(tx, principal, meta, {
    action: 'delete',
    entity: 'rotation_assignment',
    entityId: id,
    before,
    branchId: before.branchId,
  })
}

/* ───────────────────────────────────────────────────────────── generation */

const addDay = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)

async function run(tx: Tx, principal: Principal, { branchId, from, to }: RotationGenerate): Promise<RotationResult> {
  await requireBranch(tx, principal, branchId)
  if (from < (await orgDay(tx, principal.orgId))) {
    throw badRequest('Shifts can be generated from today onwards, not for past days.', 'from')
  }
  const orgId = principal.orgId
  await repo.lockBranchRotation(tx, orgId, branchId)
  /* Employees before any shift row: see `lockEmployees`. */
  const assigned = await repo.assignmentsInRange(tx, orgId, branchId, from, to)
  const employeeIds = [...new Set(assigned.map((a) => a.assignment.employeeId))]
  const locked = employeeIds.length > 0 ? await repo.lockEmployees(tx, orgId, employeeIds) : []
  const replaced = await repo.removeRotationDrafts(tx, orgId, principal.userId, { branchId, from, to })
  const result: RotationResult = {
    created: 0,
    replaced,
    skippedClash: 0,
    skippedLeave: 0,
    kept: 0,
    skippedPeople: 0,
    shifts: [],
  }
  if (assigned.length === 0) return result

  const people = new Map(
    locked
      .filter((e) => e.status !== 'terminated' && (!e.branchId || e.branchId === branchId))
      .map((e) => [e.id, e]),
  )
  result.skippedPeople = employeeIds.filter((id) => !people.has(id)).length

  const days = await repo.listPatternDays(tx, orgId, [...new Set(assigned.map((a) => a.pattern.id))])
  const slot = new Map(days.map((d) => [`${d.patternId}:${d.dayIndex}`, d.shiftTemplateId]))
  const templates = new Map(
    (await repo.findTemplates(tx, orgId, [...new Set(days.flatMap((d) => d.shiftTemplateId ?? []))])).map((t) => [
      t.id,
      t,
    ]),
  )
  /* One day past the range: the last night's shift can end in it. */
  const leave = await repo.approvedLeave(tx, principal, [...people.keys()], from, addDay(to))
  const used = await repo.rotationDaysTaken(
    tx,
    orgId,
    assigned.map((a) => a.assignment.id),
    employeeIds,
    from,
    to,
  )
  /* By assignment for any row left, by person for one somebody decided. */
  const taken = new Set(
    used.flatMap((row) => [
      `${row.assignmentId}:${row.rotationDate}`,
      ...(row.source === 'manual' ? [`${row.employeeId}:${row.rotationDate}`] : []),
    ]),
  )

  const drafts: repo.DraftShift[] = []
  const dates = datesBetween(from, to)
  for (const { assignment, pattern } of assigned) {
    const person = people.get(assignment.employeeId)
    if (!person) continue
    for (const date of dates) {
      if (date < String(assignment.effectiveFrom)) continue
      if (assignment.effectiveTo !== null && date > String(assignment.effectiveTo)) continue
      const index = rotationDayIndex(date, String(pattern.anchorDate), assignment.offsetDays, pattern.cycleDays)
      const template = templates.get(slot.get(`${pattern.id}:${index}`) ?? '')
      if (!template) continue
      /* An overnight shift also occupies the next date. */
      const occupied = template.endMinute > 1440 ? [date, addDay(date)] : [date]
      const away = leave.some(
        (l) => l.employeeId === person.id && occupied.some((d) => d >= String(l.startDate) && d <= String(l.endDate)),
      )
      if (taken.has(`${assignment.id}:${date}`) || taken.has(`${person.id}:${date}`)) {
        result.kept += 1
      } else if (away) {
        result.skippedLeave += 1
      } else {
        drafts.push({
          id: ulid(),
          orgId,
          branchId,
          userId: principal.userId,
          employeeId: person.id,
          employeeName: person.name,
          workDate: date,
          startMinute: template.startMinute,
          endMinute: template.endMinute,
          roleLabel: template.roleLabel,
          assignmentId: assignment.id,
          templateId: template.id,
        })
      }
    }
  }
  drafts.sort((a, b) => a.workDate.localeCompare(b.workDate) || a.startMinute - b.startMinute)

  const written = await repo.insertDraftShifts(tx, drafts)
  result.created = written.length
  result.skippedClash = drafts.length - written.length
  result.shifts = written
    .map((row) => ({
      employeeName: row.employee_name,
      workDate: row.work_date,
      startMinute: row.start_minute,
      endMinute: row.end_minute,
    }))
    .sort((a, b) => a.workDate.localeCompare(b.workDate) || a.startMinute - b.startMinute)
  return result
}

export async function generate(tx: Tx, principal: Principal, input: RotationGenerate, meta: AuditMeta) {
  const result = await run(tx, principal, input)
  const { shifts: _shifts, ...counts } = result
  await audit(tx, principal, meta, {
    action: 'create',
    entity: 'rotation_generation',
    entityId: input.branchId,
    after: { ...input, ...counts },
    branchId: input.branchId,
  })
  return result
}

class PreviewRollback extends Error {
  constructor(readonly result: RotationResult) {
    super('rotation preview')
  }
}

/** What `generate` would do: the same run inside a savepoint that is rolled
 *  back, so the two can never disagree. */
export async function preview(tx: Tx, principal: Principal, input: RotationGenerate): Promise<RotationResult> {
  try {
    await tx.transaction(async (savepoint) => {
      throw new PreviewRollback(await run(savepoint as unknown as Tx, principal, input))
    })
  } catch (error) {
    if (error instanceof PreviewRollback) return error.result
    throw error
  }
  throw new Error('rotation preview did not roll back')
}
