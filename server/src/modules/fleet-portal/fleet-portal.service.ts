/** The fleet portal's rules: the manager's overview and budget, their decision
 *  on an estimate, and the staff's portal settings for a fleet.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns what the route sends. Queries live in
 *  `fleet-portal.repository.ts`. Who may call what — the customer persona for
 *  the manager, `customers:v` / `customers:e` for staff — is checked in the
 *  route; the "why" of the whole feature is at the top of `routes/fleet-portal.ts`.
 */
import { ulid } from 'ulid'
import {
  fieldHidden,
  fleetAnswerMessage,
  fleetBudgetOf,
  fleetVehicleStateOf,
  type EstimateFleetDecisions,
  type FleetPortalAwaitingEstimate,
  type FleetPortalBudget,
  type FleetPortalDecisionBody,
  type FleetPortalDecisionKind,
  type FleetPortalDecisionResult,
  type FleetPortalGroupVisit,
  type FleetPortalOverview,
  type FleetPortalQuestion,
  type FleetPortalSettingsRow,
  type FleetPortalSettingsUpdate,
  type FleetPortalStatement,
  type FleetPortalWorkshopVehicle,
  type FleetQuestionAnswerBody,
} from '@salis/contract'
import { lineAmountHalalas } from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import { DEFAULT_ORG_TIMEZONE, dayInZone } from '../../db/org-timezone'
import { applyTenantContext, openFleetPortal, systemPrincipal, type Principal, type Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, forbidden, notFound, ruleViolated } from '../../http/errors'
import { fileCustomerNotification, type CustomerNotificationRow } from '../../notifications/customer-inbox'
import { NOTIFIER_USER_ID } from '../../notifications/events'
import { findVisibleJobCard } from '../estimates/estimates.repository'
import * as repo from './fleet-portal.repository'
import type { DecisionRow, EstimateRow, FleetRow } from './fleet-portal.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

const FINAL: readonly FleetPortalDecisionKind[] = ['approved', 'declined']

/** The manager's fleet, by RLS: `app_fleet()` is the one fleet they hold, and
 *  `fleets.r_self` lets them read exactly that row. Anyone else — a plain
 *  customer, a driver, a manager whose fleet row is gone — is refused.
 *
 *  It also opens the fleet's rows at every branch for the rest of the
 *  transaction (`drizzle/0228`), which is why every manager use case starts
 *  here. */
async function ownFleet(tx: Tx): Promise<FleetRow> {
  await openFleetPortal(tx)
  const row = await repo.findOwnFleet(tx)
  if (!row) throw forbidden({
    en: 'This account is not a fleet portal manager.',
    ar: 'هذا الحساب ليس حساب مدير أسطول.',
  })
  return row
}

function asNumber(value: unknown): number {
  return value == null ? 0 : Number(value)
}

/** Halalas end to end: `spent` is what the shop approved this month for the
 *  fleet's customers, `pending` is what the fleet approved that the shop has
 *  not, and `remaining = budget - spent - pending` is signed. */
export async function budgetFor(tx: Tx, fleet: FleetRow): Promise<FleetPortalBudget> {
  const spent = await repo.sumSpentThisMonth(tx, fleet.id)
  const pending = await repo.sumPendingThisMonth(tx, fleet.id)
  return fleetBudgetOf(fleet.monthlyBudgetHalalas, asNumber(spent), asNumber(pending))
}

/** Is this total above the fleet's auto-approval limit? No limit configured
 *  means nothing is auto-approved, so everything is. */
export function overAutoApprovalLimit(totalHalalas: number, limit: number | null): boolean {
  return limit === null || totalHalalas > limit
}

/* ───────────────────────────────────────────────────────────── manager */

/** The sent estimates over the limit with no final fleet decision, and all the
 *  fleet has said about them. */
async function undecided(tx: Tx, fleet: FleetRow) {
  const sent = await repo.listSentEstimates(tx, fleet.id)
  const candidates = sent.filter(({ estimate }) =>
    overAutoApprovalLimit(estimate.totalHalalas, fleet.autoApprovalLimitHalalas),
  )
  const said = candidates.length
    ? await repo.listDecisionsOn(tx, fleet.id, candidates.map(({ estimate }) => estimate.id))
    : []
  const decided = new Set(said.filter((d) => isFinal(d.decision)).map((d) => d.estimateId))
  const open = candidates.filter(({ estimate }) => !decided.has(estimate.id))
  return { open, said }
}

export async function overview(tx: Tx): Promise<FleetPortalOverview> {
  const fleet = await ownFleet(tx)
  const today = dayInZone(DEFAULT_ORG_TIMEZONE)

  const { open, said } = await undecided(tx, fleet)
  const lines = open.length ? await repo.listEstimateLines(tx, open.map(({ estimate }) => estimate.id)) : []
  const openJobs = open.flatMap(({ estimate }) => (estimate.jobCardId ? [estimate.jobCardId] : []))
  const photos = openJobs.length ? await repo.listReleasedPhotos(tx, openJobs) : []

  const awaiting: FleetPortalAwaitingEstimate[] = open.map(({ estimate: e, plate, complaint }) => {
    const questions = said.filter((d) => d.estimateId === e.id && d.decision === 'question').map(questionOf)
    return {
      estimateId: e.id,
      code: e.code,
      vehicleLabel: e.vehicleLabel,
      plate,
      complaint,
      customerName: e.customerName,
      subtotalHalalas: e.subtotalHalalas,
      discountHalalas: e.discountHalalas,
      taxHalalas: e.taxHalalas,
      totalHalalas: e.totalHalalas,
      overLimitHalalas: e.totalHalalas - (fleet.autoApprovalLimitHalalas ?? 0),
      notes: e.notes ?? null,
      lines: lines
        .filter((l) => l.estimateId === e.id)
        .map((l) => ({
          description: l.description,
          descriptionAr: l.descriptionAr ?? null,
          qty: l.qty,
          unitPriceHalalas: l.unitPriceHalalas,
          totalHalalas: lineAmountHalalas({ qty: l.qty, unitPriceHalalas: l.unitPriceHalalas }),
        })),
      questions,
      openQuestions: questions.filter((q) => q.answer === null).length,
      photoIds: e.jobCardId ? photos.filter((p) => p.jobCardId === e.jobCardId).map((p) => p.id) : [],
    }
  })

  return {
    fleet: { id: fleet.id, name: fleet.name, autoApprovalLimitHalalas: fleet.autoApprovalLimitHalalas },
    budget: await budgetFor(tx, fleet),
    awaiting,
    answers: (await repo.listRecentAnswers(tx, fleet.id, open.map(({ estimate }) => estimate.id))).map(
      ({ question, ...about }) => ({ ...questionOf(question), estimateId: question.estimateId, ...about }),
    ),
    inWorkshop: (
      await carsInWorkshop(tx, fleet, open.map(({ estimate }) => estimate), new Set(awaiting.filter((a) => a.openQuestions > 0).map((a) => a.estimateId)))
    ).map(({ vehicleId: _vehicleId, ...car }) => car),
    statement: await statementFor(tx, fleet, today),
    groupVisits: groupVisitsOf(await repo.listComingBookings(tx, fleet.id, today)),
  }
}

const isFinal = (decision: string) => FINAL.includes(decision as FleetPortalDecisionKind)

function questionOf(row: DecisionRow): FleetPortalQuestion {
  return {
    id: row.id,
    question: row.note ?? '',
    askedAt: row.decidedAt.toISOString(),
    answer: row.answer,
    answeredAt: row.answeredAt?.toISOString() ?? null,
  }
}

type CarInWorkshop = FleetPortalWorkshopVehicle & { vehicleId: string | null }

/** The same cars and states for the fleet's page in the workshop (BOARD-057),
 *  narrowed to what the calling staff member can read. */
export async function staffCarsInWorkshop(tx: Tx, fleet: FleetRow): Promise<CarInWorkshop[]> {
  const { open, said } = await undecided(tx, fleet)
  const asked = new Set(said.filter((d) => d.decision === 'question' && d.answer === null).map((d) => d.estimateId))
  return carsInWorkshop(tx, fleet, open.map(({ estimate }) => estimate), asked)
}

/** `asked` holds the estimates with a question the workshop has not answered. */
async function carsInWorkshop(tx: Tx, fleet: FleetRow, open: EstimateRow[], asked: ReadonlySet<string>): Promise<CarInWorkshop[]> {
  const jobs = await repo.listLiveJobs(tx, fleet.id)
  if (!jobs.length) return []
  const jobIds = jobs.map((j) => j.id)
  const holds = new Set((await repo.listPartsHolds(tx, jobIds)).map((h) => h.jobCardId))
  const latest = new Map<string, 'approved' | 'declined'>()
  for (const d of await repo.listFinalDecisionsForJobs(tx, fleet.id, jobIds)) {
    if (d.jobCardId) latest.set(d.jobCardId, d.decision === 'approved' ? 'approved' : 'declined')
  }
  const waiting = new Map<string, 'question' | 'decision'>()
  for (const e of open) {
    if (!e.jobCardId) continue
    const question = asked.has(e.id)
    /* Two estimates on one card: the one that needs the manager wins. */
    if (!question || !waiting.has(e.jobCardId)) waiting.set(e.jobCardId, question ? 'question' : 'decision')
  }
  return jobs.map((j) => ({
    jobCardId: j.id,
    vehicleId: j.vehicleId,
    vehicleLabel: j.vehicleLabel,
    plate: j.plate,
    customerName: j.customerName,
    complaint: j.complaint,
    status: j.status,
    state: fleetVehicleStateOf({
      stage: j.stage,
      waitingForParts: holds.has(j.id),
      awaiting: waiting.get(j.id) ?? 'none',
      latestDecision: latest.get(j.id) ?? null,
    }),
    promisedAt: j.promisedAt?.toISOString() ?? null,
  }))
}

const DAY_MS = 86_400_000

/** Whole days `dueDate` lies before `today`, both `YYYY-MM-DD`; 0 when it does
 *  not. */
export function daysOverdue(dueDate: string, today: string): number {
  return Math.max(0, Math.round((Date.parse(today) - Date.parse(dueDate)) / DAY_MS))
}

export async function statementFor(tx: Tx, fleet: FleetRow, today: string): Promise<FleetPortalStatement> {
  const rows = await repo.listUnpaidInvoices(tx, fleet.id)
  const invoices = rows.map((r) => ({
    invoiceId: r.id,
    code: r.code,
    customerName: r.customerName,
    dueDate: r.dueDate,
    balanceHalalas: Number(r.balance),
    overdueDays: daysOverdue(r.dueDate, today),
  }))
  const sum = (list: typeof invoices) => list.reduce((total, i) => total + i.balanceHalalas, 0)
  return {
    totalHalalas: sum(invoices),
    overdueHalalas: sum(invoices.filter((i) => i.overdueDays > 0)),
    overdueDays: invoices.reduce((most, i) => Math.max(most, i.overdueDays), 0),
    invoices,
  }
}

/** The coming days on which the fleet brings two or more bookings. */
export function groupVisitsOf(
  bookings: Awaited<ReturnType<typeof repo.listComingBookings>>,
): FleetPortalGroupVisit[] {
  const days = new Map<string, FleetPortalGroupVisit['bookings']>()
  for (const { id, date, ...booking } of bookings) {
    days.set(date, [...(days.get(date) ?? []), { appointmentId: id, ...booking }])
  }
  return [...days].filter(([, list]) => list.length > 1).map(([date, list]) => ({ date, bookings: list }))
}

/** Where a released photo of the fleet's cars is stored; anything else is the
 *  same 404. */
export async function releasedPhoto(tx: Tx, mediaId: string) {
  const fleet = await ownFleet(tx)
  const row = await repo.findReleasedPhoto(tx, fleet.id, mediaId)
  if (!row) throw notFound('Photo')
  return row
}

/** The final decision already on this estimate, if any. */
function finalDecisionOf(tx: Tx, estimateId: string): Promise<DecisionRow | undefined> {
  return repo.findDecisionOfKinds(tx, estimateId, FINAL)
}

/** What `decide` found, and which estimate staff should hear about. */
export interface DecisionOutcome {
  result: FleetPortalDecisionResult
  estimate: { code: string; branchId: string | null }
}

/** The fleet's side of an estimate. It is recorded in
 *  `fleet_estimate_decisions` and never moves `estimates.status`. Repeating
 *  the same final decision is a replay (`replayed: true`, nothing written);
 *  the opposite one is a 409. */
export async function decide(
  tx: Tx,
  principal: Principal,
  estimateId: string,
  body: FleetPortalDecisionBody,
  meta: AuditMeta = {},
): Promise<DecisionOutcome> {
  const fleet = await ownFleet(tx)
  const estimate = await repo.findFleetEstimate(tx, fleet.id, estimateId)
  /* Another fleet's, another tenant's, or no such estimate: all the same 404. */
  if (!estimate) throw notFound('Estimate')

  const about = { code: estimate.code, branchId: estimate.branchId }
  const kind: FleetPortalDecisionKind =
    body.decision === 'approve' ? 'approved' : body.decision === 'decline' ? 'declined' : 'question'

  if (kind !== 'question') {
    const existing = await finalDecisionOf(tx, estimate.id)
    if (existing) {
      if (existing.decision !== kind) throw conflict(`This estimate was already ${existing.decision} by the fleet.`)
      const result = {
        estimateId: estimate.id,
        decision: kind,
        decidedAt: existing.decidedAt.toISOString(),
        replayed: true,
        overBudget: (await budgetFor(tx, fleet)).overBudget,
      }
      return { result, estimate: about }
    }
  }
  if (estimate.status !== 'sent') {
    throw ruleViolated('Only an estimate the workshop has sent can be decided here.')
  }
  if (!overAutoApprovalLimit(estimate.totalHalalas, fleet.autoApprovalLimitHalalas)) {
    throw ruleViolated("This estimate is within the fleet's auto-approval limit and needs no decision.")
  }

  const row = await repo.insertDecisionIfAbsent(tx, {
    id: ulid(),
    orgId: principal.orgId,
    /* The branch doing the work, not the login's: its staff read this. */
    branchId: estimate.branchId,
    fleetId: fleet.id,
    estimateId: estimate.id,
    decision: kind,
    note: body.note ?? null,
    totalHalalas: estimate.totalHalalas,
    decidedBy: principal.userId,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })

  if (!row) {
    /* Lost a race to the unique index: whoever won decides what this is. */
    const winner = await finalDecisionOf(tx, estimate.id)
    if (!winner) throw conflict('This estimate changed since you loaded it.')
    if (winner.decision !== kind) throw conflict(`This estimate was already ${winner.decision} by the fleet.`)
    const result = {
      estimateId: estimate.id,
      decision: kind,
      decidedAt: winner.decidedAt.toISOString(),
      replayed: true,
      overBudget: (await budgetFor(tx, fleet)).overBudget,
    }
    return { result, estimate: about }
  }

  await writeAudit(tx, {
    actor: principal,
    action: kind === 'declined' ? 'reject' : kind === 'approved' ? 'approve' : 'update',
    entity: 'fleet_estimate_decision',
    entityId: row.id,
    after: { estimateId: estimate.id, decision: kind, totalHalalas: estimate.totalHalalas },
    reason: body.note ?? null,
    ...meta,
  })

  const result = {
    estimateId: estimate.id,
    decision: kind,
    decidedAt: row.decidedAt.toISOString(),
    replayed: false,
    overBudget: kind === 'approved' ? (await budgetFor(tx, fleet)).overBudget : false,
  }
  return { result, estimate: about }
}

/* ─────────────────────────────────────────────────────────────── staff */

export async function settingsOf(tx: Tx, fleetId: string): Promise<FleetPortalSettingsRow> {
  const fleet = await repo.findFleetSettings(tx, fleetId)
  if (!fleet) throw notFound('Fleet')
  const managers = await repo.listManagerIds(tx, fleet.id)
  return {
    fleetId: fleet.id,
    monthlyBudgetHalalas: fleet.monthlyBudgetHalalas,
    autoApprovalLimitHalalas: fleet.autoApprovalLimitHalalas,
    managerCustomerIds: managers.map((r) => r.id),
  }
}

export async function updateSettings(
  tx: Tx,
  principal: Principal,
  fleetId: string,
  body: FleetPortalSettingsUpdate,
  meta: AuditMeta = {},
): Promise<FleetPortalSettingsRow> {
  const before = await settingsOf(tx, fleetId)

  const { manager, managerCustomerIds } = body
  const promoted = managerCustomerIds ?? (manager?.manages ? [manager.customerId] : [])
  if (promoted.length) {
    const members = await repo.listFleetMembersAmong(tx, fleetId, promoted)
    if (members.length !== new Set(promoted).size) {
      throw ruleViolated('A portal manager must be a customer of this fleet.', 'managerCustomerIds')
    }
  }

  /* A limit left out of the request is not written. */
  await repo.updateFleetLimits(tx, fleetId, {
    monthlyBudgetHalalas: body.monthlyBudgetHalalas,
    autoApprovalLimitHalalas: body.autoApprovalLimitHalalas,
    updatedBy: principal.userId,
  })
  /* Given a list, the managers are exactly those ids: everyone else on the
   * fleet is demoted in the same transaction. */
  if (managerCustomerIds) await repo.demoteAllManagers(tx, fleetId, principal.userId)
  if (promoted.length) await repo.promoteManagers(tx, fleetId, promoted, principal.userId)
  if (manager && !manager.manages) await repo.demoteManager(tx, fleetId, manager.customerId, principal.userId)

  const after = await settingsOf(tx, fleetId)
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'fleet_portal_settings',
    entityId: fleetId,
    before,
    after,
    ...meta,
  })
  return after
}

/** What the fleet has decided. The settings read first is the 404 for a
 *  missing fleet. */
export async function decisions(tx: Tx, fleetId: string): Promise<{ rows: DecisionRow[] }> {
  await settingsOf(tx, fleetId)
  const rows = await repo.listFleetDecisions(tx, fleetId)
  return { rows }
}

/* ───────────────────────────────────────────── the workshop's answer */

/** Runs `fn` as the system, then puts the caller's context back. For the two
 *  facts a branch's staff cannot read when the fleet or its manager is
 *  registered at another branch: which fleet it is, and whom to tell. */
export async function asSystem<T>(tx: Tx, principal: Principal, fn: () => Promise<T>, orgId = principal.orgId): Promise<T> {
  await applyTenantContext(tx, systemPrincipal(orgId, NOTIFIER_USER_ID))
  const result = await fn()
  await applyTenantContext(tx, principal)
  return result
}

/** The estimate, read in the staff member's own scope: one they cannot open is
 *  a 404, and a technician opens only those on their own job cards, as on
 *  `GET /estimates/:id/lines`. A customer has `estimates:v` for their own
 *  estimates, and this is the workshop's side of the conversation. */
async function staffEstimate(tx: Tx, principal: Principal, estimateId: string) {
  if (principal.scope === 'self' || principal.scope === 'external') {
    throw forbidden({
      en: 'Fleet decisions on an estimate are for the workshop’s staff.',
      ar: 'قرارات الأسطول على العرض مخصصة لموظفي الورشة.',
    })
  }
  const estimate = await repo.findStaffEstimate(tx, estimateId)
  if (!estimate) throw notFound('Estimate')
  if (principal.scope === 'own' && !(await findVisibleJobCard(tx, estimate.jobCardId ?? ''))) throw notFound('Estimate')
  return estimate
}

/** What the fleet said about an estimate, for the staff working on it.
 *  The amount is withheld from a role the estimate's prices are withheld from. */
export async function estimateDecisions(tx: Tx, principal: Principal, estimateId: string): Promise<EstimateFleetDecisions> {
  const estimate = await staffEstimate(tx, principal, estimateId)
  const rows = await repo.listDecisionsForEstimate(tx, estimate.id)
  const { fleet, names } = await asSystem(tx, principal, async () => {
    const userIds = [...new Set(rows.flatMap((r) => [r.decidedBy, ...(r.answeredBy ? [r.answeredBy] : [])]))]
    return {
      fleet: estimate.customerId ? await repo.findCustomerFleet(tx, principal.orgId, estimate.customerId) : undefined,
      names: new Map((userIds.length ? await repo.listUserNames(tx, principal.orgId, userIds) : []).map((u) => [u.id, u.name])),
    }
  })
  return {
    fleet: fleet ? { id: fleet.id, name: fleet.name } : null,
    needsDecision:
      Boolean(fleet?.managed) &&
      estimate.status === 'sent' &&
      overAutoApprovalLimit(estimate.totalHalalas, fleet!.autoApprovalLimitHalalas) &&
      !rows.some((r) => isFinal(r.decision)),
    rows: rows.map((r) => ({
      id: r.id,
      decision: r.decision as FleetPortalDecisionKind,
      note: r.note,
      totalHalalas: fieldHidden('Estimate prices', principal.role) ? null : r.totalHalalas,
      decidedAt: r.decidedAt.toISOString(),
      decidedByName: names.get(r.decidedBy) ?? null,
      answer: r.answer,
      answeredAt: r.answeredAt?.toISOString() ?? null,
      answeredByName: r.answeredBy ? (names.get(r.answeredBy) ?? null) : null,
    })),
  }
}

/** Answers one question, once. The manager who asked gets a notice in their
 *  app; the returned row is for `announceFiled` after the commit, and is null
 *  when nobody is left to tell (they no longer manage this fleet). */
export async function answerQuestion(
  tx: Tx,
  principal: Principal,
  estimateId: string,
  questionId: string,
  body: FleetQuestionAnswerBody,
  meta: AuditMeta = {},
): Promise<{ notice: CustomerNotificationRow | null }> {
  const estimate = await staffEstimate(tx, principal, estimateId)
  const question = await repo.findQuestion(tx, estimate.id, questionId)
  if (!question) throw notFound('Question')
  const answered = await repo.answerQuestionOnce(tx, question.id, body.answer, principal.userId)
  if (!answered) {
    throw conflict('This question already has an answer.', {
      en: 'This question already has an answer.',
      ar: 'لهذا السؤال رد بالفعل.',
    })
  }
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'fleet_estimate_decision',
    entityId: question.id,
    before: { answer: null },
    after: { answer: body.answer, estimateId: estimate.id },
    ...meta,
  })
  const notice = await asSystem(tx, principal, async () => {
    const asker = await repo.findAsker(tx, principal.orgId, question.decidedBy, question.fleetId)
    if (!asker) return null
    return fileCustomerNotification(tx, systemPrincipal(principal.orgId, NOTIFIER_USER_ID), {
      customerId: asker.id,
      category: 'message',
      ...fleetAnswerMessage(asker.language === 'en' ? 'en' : 'ar', estimate.code),
      link: '/fleet-portal',
    })
  })
  return { notice }
}
