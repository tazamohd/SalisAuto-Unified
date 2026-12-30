/** Estimate versions, supplements and the payer's line decisions (job core C1).
 *
 *  - `createVersion` writes a revision: it supersedes the estimate's current
 *    base version, which must not be decided yet. Once the payer has decided,
 *    more work is a supplement, never a revision.
 *  - `createSupplement` writes extra work found during repair as a new
 *    `supplementary` version. It always needs a new payer decision, whatever
 *    its amount, and it pauses only its own lines: the rest of the job's
 *    approved work stays approved and in progress.
 *  - `decideLines` records the payer's decision on lines of a sent version,
 *    as one `estimate_approvals` row against the named user, the time and the
 *    channel, and writes the job card's activity entry to `audit_log`.
 *
 *  Every read and write runs on the caller's transaction, so RLS applies. */
import { and, asc, desc, eq, inArray, isNull, ne, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  FLEET_FLOW_MESSAGES,
  type ApprovalChannel,
  type EstimateVersion,
  type EstimateVersionLine,
  type EstimateVersionLineInput,
  type LineDecisionsBody,
  type LineType,
  type PayerDecision,
  type PayerType,
} from '@salis/contract'
import {
  computeInvoiceTotals,
  computeVersionTotals,
  legacyKindFor,
  shouldAutoApprove,
  versionLineTotal,
} from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import { customers, estimateApprovals, estimateLines, estimates, estimateVersions, fleetJobDetails, jobCards } from '../../db/schema'
import { applyTenantContext, systemPrincipal, type Principal, type Tx } from '../../db/tenant'
import { ApiError, conflict, forbidden, notFound, ruleViolated } from '../../http/errors'
import { requireDifferentApprover } from '../../security/permissions'
import type { RequestMeta } from '../../http/context'
import { payerStrategyFor, type JobRow } from './payer-strategy'
import { returnedPartLineIds } from './returned-parts'

type VersionRow = typeof estimateVersions.$inferSelect
type LineRow = typeof estimateLines.$inferSelect
type EstimateRow = typeof estimates.$inferSelect

const iso = (d: Date | null | undefined) => (d ? new Date(d).toISOString() : null)

/* ── reading ── */

export function presentLine(row: LineRow): EstimateVersionLine {
  const type = (row.lineType ?? row.kind) as LineType
  const qty = Number(row.qty)
  return {
    id: row.id,
    versionId: row.versionId as string,
    estimateId: row.estimateId,
    type,
    description: row.description,
    descriptionAr: row.descriptionAr ?? null,
    qty,
    unitHalalas: row.unitPriceHalalas,
    totalHalalas: versionLineTotal({ qty, unitHalalas: row.unitPriceHalalas }),
    partSku: row.partSku ?? null,
    decision: row.payerDecision as PayerDecision,
    approvedHalalas: row.approvedHalalas ?? null,
    reason: row.decisionReason ?? null,
    photoCount: row.photoCount,
    rework: row.isRework,
    recommendNextVisit: row.recommendNextVisit,
    sort: row.sort,
  }
}

async function presentVersions(tx: Tx, rows: VersionRow[]): Promise<EstimateVersion[]> {
  if (rows.length === 0) return []
  const ids = rows.map((r) => r.id)
  const lines = await tx
    .select()
    .from(estimateLines)
    .where(and(inArray(estimateLines.versionId, ids), isNull(estimateLines.deletedAt)))
    .orderBy(asc(estimateLines.sort))
  const approvals = await tx
    .select()
    .from(estimateApprovals)
    .where(and(inArray(estimateApprovals.versionId, ids), isNull(estimateApprovals.deletedAt)))
    .orderBy(asc(estimateApprovals.at), asc(estimateApprovals.id))
  return rows.map((row) => {
    const own = lines.filter((l) => l.versionId === row.id).map(presentLine)
    return {
      id: row.id,
      estimateId: row.estimateId,
      jobCardId: row.jobCardId ?? null,
      versionNo: row.versionNo,
      supplementary: row.supplementary,
      status: row.status as EstimateVersion['status'],
      note: row.note ?? null,
      sentAt: iso(row.sentAt),
      decidedAt: iso(row.decidedAt),
      createdAt: iso(row.createdAt) as string,
      createdBy: row.createdBy ?? null,
      lines: own,
      totals: computeVersionTotals(own),
      approvals: approvals
        .filter((a) => a.versionId === row.id)
        .map((a) => ({
          id: a.id,
          versionId: a.versionId,
          lineIds: a.lineIds,
          userId: a.userId,
          at: iso(a.at) as string,
          channel: a.channel as ApprovalChannel,
          note: a.note ?? null,
        })),
    }
  })
}

async function loadEstimate(tx: Tx, id: string, forUpdate = false): Promise<EstimateRow> {
  const base = tx
    .select()
    .from(estimates)
    .where(and(isNull(estimates.deletedAt), sql`(${estimates.id} = ${id} or ${estimates.code} = ${id})`))
    .limit(1)
  const [row] = forUpdate ? await base.for('update') : await base
  if (!row) throw notFound('Estimate')
  return row
}

async function loadJobOf(tx: Tx, jobCardId: string | null, forUpdate = false): Promise<JobRow | null> {
  if (!jobCardId) return null
  const q = tx
    .select()
    .from(jobCards)
    .where(and(eq(jobCards.id, jobCardId), isNull(jobCards.deletedAt)))
    .limit(1)
  const [job] = forUpdate ? await q.for('update') : await q
  return job ?? null
}

/** Every version of an estimate, oldest first, with lines, totals and approvals. */
export async function listVersions(tx: Tx, estimateRef: string): Promise<EstimateVersion[]> {
  const estimate = await loadEstimate(tx, estimateRef)
  const rows = await tx
    .select()
    .from(estimateVersions)
    .where(and(eq(estimateVersions.estimateId, estimate.id), isNull(estimateVersions.deletedAt)))
    .orderBy(asc(estimateVersions.versionNo))
  return presentVersions(tx, rows)
}

/** The estimate's versions, after giving a legacy estimate (lines but no
 *  version yet) its v1 — what `createVersion` does first. A caller that adds
 *  lines to the live version (parts flow, C4) reads the base this way, so the
 *  legacy lines are carried rather than superseded away. */
export async function versionsWithBase(tx: Tx, principal: Principal, estimateRef: string): Promise<EstimateVersion[]> {
  const estimate = await loadEstimate(tx, estimateRef, true)
  await ensureBaseVersion(tx, principal, estimate)
  return listVersions(tx, estimate.id)
}

export async function loadVersion(tx: Tx, versionId: string): Promise<EstimateVersion> {
  const [row] = await tx
    .select()
    .from(estimateVersions)
    .where(and(eq(estimateVersions.id, versionId), isNull(estimateVersions.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Estimate version')
  return (await presentVersions(tx, [row]))[0]!
}

/* ── the estimate's own money follows the payer ── */

/** Keeps `estimates.{subtotal,tax,total}_halalas` equal to what the estimate
 *  stands at across its live versions: a pending line at what was asked, an
 *  approved line in full, an adjusted line at the approved amount, a rejected
 *  or rework line, and a part that was returned, at nothing. The legacy invoice route bills only decided,
 *  billable lines and refuses when they do not come to this figure, so a card
 *  with an undecided line cannot be invoiced and rework never is. */
export async function syncEstimateTotals(tx: Tx, estimate: EstimateRow): Promise<void> {
  const lines = await liveLinesOfEstimate(tx, estimate.id)
  const returned = await returnedPartLineIds(tx, lines.map((l) => l.id))
  const inputs = lines.flatMap((l) => {
    if (returned.has(l.id) || l.isRework || l.payerDecision === 'rejected') return []
    if (l.payerDecision === 'adjusted') return [{ qty: 1, unitPriceHalalas: l.approvedHalalas ?? 0 }]
    return [{ qty: Number(l.qty), unitPriceHalalas: l.unitPriceHalalas }]
  })
  const totals = computeInvoiceTotals(inputs, estimate.discountHalalas)
  await tx
    .update(estimates)
    .set({
      subtotalHalalas: totals.subtotalHalalas,
      taxHalalas: totals.taxHalalas,
      discountHalalas: totals.discountHalalas,
      totalHalalas: totals.totalHalalas,
    })
    .where(eq(estimates.id, estimate.id))
}

/** The same, for the estimate one of its lines belongs to: called when the
 *  part behind that line is returned. */
export async function syncEstimateTotalsOfLine(tx: Tx, estimateLineId: string): Promise<void> {
  const [line] = await tx
    .select({ estimateId: estimateLines.estimateId })
    .from(estimateLines)
    .where(eq(estimateLines.id, estimateLineId))
    .limit(1)
  if (line) await syncEstimateTotals(tx, await loadEstimate(tx, line.estimateId, true))
}

async function liveLinesOfEstimate(tx: Tx, estimateId: string): Promise<LineRow[]> {
  const rows = await tx
    .select({ line: estimateLines })
    .from(estimateLines)
    .innerJoin(estimateVersions, eq(estimateVersions.id, estimateLines.versionId))
    .where(
      and(
        eq(estimateLines.estimateId, estimateId),
        isNull(estimateLines.deletedAt),
        isNull(estimateVersions.deletedAt),
        ne(estimateVersions.status, 'superseded'),
      ),
    )
  return rows.map((r) => r.line)
}

/* ── writing ── */

/** An estimate that predates job core and was never given a version (one the
 *  legacy route created after 0228) gets its v1 here, exactly as 0228
 *  backfilled the older ones: marked `backfilled`, decisions following the
 *  estimate's own status. */
async function ensureBaseVersion(tx: Tx, principal: Principal, estimate: EstimateRow): Promise<VersionRow[]> {
  const existing = await tx
    .select()
    .from(estimateVersions)
    .where(and(eq(estimateVersions.estimateId, estimate.id), isNull(estimateVersions.deletedAt)))
    .orderBy(asc(estimateVersions.versionNo))
  if (existing.length > 0) return existing
  const [legacy] = await tx
    .select({ n: sql<string>`count(*)` })
    .from(estimateLines)
    .where(and(eq(estimateLines.estimateId, estimate.id), isNull(estimateLines.versionId), isNull(estimateLines.deletedAt)))
  if (Number(legacy?.n ?? 0) === 0) return []
  const decided = estimate.status === 'approved' || estimate.status === 'rejected'
  const [v1] = await tx
    .insert(estimateVersions)
    .values({
      id: ulid(),
      orgId: estimate.orgId,
      branchId: estimate.branchId,
      estimateId: estimate.id,
      jobCardId: estimate.jobCardId,
      versionNo: 1,
      supplementary: false,
      /* An expired estimate is no longer standing: its v1 is superseded, never
       * sent, exactly as 0228 maps it. */
      status: decided
        ? 'decided'
        : estimate.status === 'sent'
          ? 'sent'
          : estimate.status === 'expired'
            ? 'superseded'
            : 'draft',
      sentAt: estimate.status === 'sent' || decided ? estimate.updatedAt : null,
      decidedAt: decided ? (estimate.approvedAt ?? estimate.updatedAt) : null,
      backfilled: true,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    .returning()
  await tx
    .update(estimateLines)
    .set({
      versionId: v1!.id,
      lineType: sql`coalesce(${estimateLines.lineType}, case when ${estimateLines.kind} = 'labour' then 'labour' else 'part' end)`,
      payerDecision: estimate.status === 'approved' ? 'approved' : estimate.status === 'rejected' ? 'rejected' : 'pending',
      decisionReason: estimate.status === 'rejected' ? 'estimate rejected before job core' : null,
    })
    .where(and(eq(estimateLines.estimateId, estimate.id), isNull(estimateLines.versionId)))
  return [v1!]
}

export interface CreateVersionInput {
  estimateId: string
  lines: readonly EstimateVersionLineInput[]
  note?: string | null
  supplementary: boolean
}

export async function createVersion(
  tx: Tx,
  principal: Principal,
  input: CreateVersionInput,
  meta: Partial<RequestMeta>,
): Promise<EstimateVersion> {
  const estimate = await loadEstimate(tx, input.estimateId, true)
  const job = await loadJobOf(tx, estimate.jobCardId)
  const versions = await ensureBaseVersion(tx, principal, estimate)
  const live = versions.filter((v) => v.status !== 'superseded')
  const base = live.filter((v) => !v.supplementary).at(-1) ?? null

  if (input.supplementary) {
    if (!job) throw ruleViolated('Extra work is raised on a job card. This estimate has none.', 'jobCardId')
    if (job.stage !== 'repair' && job.stage !== 'qc') {
      throw ruleViolated(
        `Job card ${job.code} is at ${job.stage}. A supplement is extra work found during repair; before repair, revise the estimate.`,
        'stage',
      )
    }
    if (!base || base.status !== 'decided') {
      throw ruleViolated('A supplement follows an estimate the payer has decided. Revise the estimate instead.', 'supplementary')
    }
  } else if (base?.status === 'decided') {
    throw ruleViolated(
      'The payer has decided this estimate. More work is a supplement and needs its own approval.',
      'supplementary',
    )
  }

  if (!input.supplementary && base) {
    await tx
      .update(estimateVersions)
      .set({ status: 'superseded', updatedBy: principal.userId })
      .where(eq(estimateVersions.id, base.id))
  }

  const versionNo = (versions.at(-1)?.versionNo ?? 0) + 1
  const [maxSort] = await tx
    .select({ n: sql<number>`coalesce(max(${estimateLines.sort}), -1)::int` })
    .from(estimateLines)
    .where(eq(estimateLines.estimateId, estimate.id))
  const firstSort = Number(maxSort?.n ?? -1) + 1
  const versionId = ulid()
  await tx.insert(estimateVersions).values({
    id: versionId,
    orgId: estimate.orgId,
    branchId: estimate.branchId,
    estimateId: estimate.id,
    jobCardId: estimate.jobCardId,
    versionNo,
    supplementary: input.supplementary,
    status: 'draft',
    note: input.note ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  const lineIds = input.lines.map(() => ulid())
  await tx.insert(estimateLines).values(
    input.lines.map((line, index) => ({
      id: lineIds[index]!,
      orgId: estimate.orgId,
      branchId: estimate.branchId,
      estimateId: estimate.id,
      versionId,
      description: line.description,
      descriptionAr: line.descriptionAr ?? null,
      kind: legacyKindFor(line.type),
      lineType: line.type,
      qty: line.qty,
      unitPriceHalalas: line.unitHalalas,
      partSku: line.partSku ?? null,
      photoCount: line.photoCount ?? 0,
      sort: firstSort + index,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })),
  )
  await syncEstimateTotals(tx, estimate)

  const created = await loadVersion(tx, versionId)
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: job ? 'job_card' : 'estimate',
    entityId: job ? job.id : estimate.id,
    after: {
      kind: input.supplementary ? 'estimate_supplement' : 'estimate_version',
      estimateId: estimate.id,
      versionId,
      versionNo,
      supersedes: !input.supplementary && base ? base.id : null,
      lineIds,
      requested: created.totals.requested,
    },
    reason: input.note ?? null,
    ...meta,
  })
  return created
}

/** Extra work found during repair: always a supplementary version, whatever
 *  the amount, needing a new payer decision. Only its own lines wait. */
export function createSupplement(
  tx: Tx,
  principal: Principal,
  input: Omit<CreateVersionInput, 'supplementary'>,
  meta: Partial<RequestMeta>,
): Promise<EstimateVersion> {
  return createVersion(tx, principal, { ...input, supplementary: true }, meta)
}

async function lockVersion(tx: Tx, versionId: string): Promise<VersionRow> {
  const [row] = await tx
    .select()
    .from(estimateVersions)
    .where(and(eq(estimateVersions.id, versionId), isNull(estimateVersions.deletedAt)))
    .limit(1)
    .for('update')
  if (!row) throw notFound('Estimate version')
  return row
}

/** Marks a fleet job as waiting on (or no longer waiting on) the fleet. */
async function refreshAwaitingPayer(tx: Tx, jobCardId: string | null): Promise<void> {
  const job = await loadJobOf(tx, jobCardId)
  if (!job) return
  const [open] = await tx
    .select({ n: sql<string>`count(*)` })
    .from(estimateVersions)
    .where(
      and(eq(estimateVersions.jobCardId, job.id), eq(estimateVersions.status, 'sent'), isNull(estimateVersions.deletedAt)),
    )
  const awaiting = job.payerType === 'fleet' && Number(open?.n ?? 0) > 0
  if (awaiting !== job.awaitingFleetConfirmation) {
    await tx.update(jobCards).set({ awaitingFleetConfirmation: awaiting }).where(eq(jobCards.id, job.id))
  }
}

/** A draft goes to the payer. The payer's strategy may approve it at once
 *  (the fleet auto-approval limit); a supplement never approves itself. */
export async function sendVersion(
  tx: Tx,
  principal: Principal,
  versionId: string,
  meta: Partial<RequestMeta>,
): Promise<EstimateVersion> {
  const row = await lockVersion(tx, versionId)
  if (row.status !== 'draft') {
    throw ruleViolated(`Version ${row.versionNo} is ${row.status}; only a draft is sent.`, 'status')
  }
  const job = await loadJobOf(tx, row.jobCardId)
  /* A fleet walk-in waits for the fleet to confirm it before any estimate
   * goes to the fleet (HANDOFF §5). */
  if (job?.payerType === 'fleet') {
    const [details] = await tx
      .select({ walkIn: fleetJobDetails.walkInStatus })
      .from(fleetJobDetails)
      .where(and(eq(fleetJobDetails.jobCardId, job.id), isNull(fleetJobDetails.deletedAt)))
      .limit(1)
    if (details?.walkIn === 'awaiting_fleet_confirmation') {
      const m = FLEET_FLOW_MESSAGES.awaitingFleetConfirmation
      throw new ApiError('conflict', m.en, { field: 'walkIn', messages: { en: m.en, ar: m.ar } })
    }
  }
  await tx
    .update(estimateVersions)
    .set({ status: 'sent', sentAt: sql`now()`, updatedBy: principal.userId })
    .where(eq(estimateVersions.id, row.id))
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: job ? 'job_card' : 'estimate',
    entityId: job ? job.id : row.estimateId,
    before: { versionId: row.id, status: row.status },
    after: { kind: 'estimate_version_sent', versionId: row.id, versionNo: row.versionNo, status: 'sent' },
    ...meta,
  })

  const sent = await loadVersion(tx, row.id)
  const strategy = job ? payerStrategyFor(job.payerType) : null
  const auto = job && strategy ? await strategy.autoApproval({ tx, principal, job, meta }) : null
  if (
    job &&
    auto &&
    shouldAutoApprove({
      payerType: job.payerType as PayerType,
      supplementary: row.supplementary,
      totalInclVatHalalas: sent.totals.requested.totalHalalas,
      autoApprovalLimitHalalas: auto.limitHalalas,
    })
  ) {
    const pending = sent.lines.filter((l) => !l.rework && l.decision === 'pending')
    if (pending.length > 0) {
      return decideLines(
        tx,
        principal,
        row.id,
        { decisions: pending.map((l) => ({ lineId: l.id, decision: 'approved' as const })) },
        { channel: 'auto', userId: auto.userId, note: 'within the auto-approval limit' },
        meta,
      )
    }
  }
  await refreshAwaitingPayer(tx, row.jobCardId)
  return sent
}

/** The payer asks for a revision instead of deciding. The next step is a new
 *  version (`createVersion`), which supersedes this one. */
export async function requestRevision(
  tx: Tx,
  principal: Principal,
  versionId: string,
  note: string,
  meta: Partial<RequestMeta>,
): Promise<EstimateVersion> {
  const row = await lockVersion(tx, versionId)
  if (row.status !== 'sent') throw ruleViolated(`Version ${row.versionNo} is ${row.status}; a revision is asked of a sent version.`, 'status')
  await tx
    .update(estimateVersions)
    .set({ status: 'revision_requested', updatedBy: principal.userId })
    .where(eq(estimateVersions.id, row.id))
  const job = await loadJobOf(tx, row.jobCardId)
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: job ? 'job_card' : 'estimate',
    entityId: job ? job.id : row.estimateId,
    before: { versionId: row.id, status: row.status },
    after: { kind: 'estimate_revision_requested', versionId: row.id, status: 'revision_requested' },
    reason: note,
    ...meta,
  })
  await refreshAwaitingPayer(tx, row.jobCardId)
  return loadVersion(tx, row.id)
}

export interface DecisionActor {
  channel: ApprovalChannel
  /** The named user the approval is recorded against. Defaults to the caller;
   *  an auto-approval names the user who set the limit. */
  userId?: string
  note?: string | null
  /** For a `portal` decision: the fleet the caller manages (`app_fleet()`
   *  under the caller's own context), null when they manage none. */
  payerFleetId?: string | null
  /** For a `portal` decision: the payer partner (insurer) the caller decides
   *  for (`app_payer_partner()` under the caller's own context). */
  payerPartnerId?: string | null
}

/** Who may decide a version (HANDOFF §4 rule 5). Retail: the shop records the
 *  customer's decision. Fleet: only that fleet's portal manager — the linkage
 *  the fleet portal uses, a self-scoped customer flagged
 *  `fleet_portal_manager` whose fleet (`app_fleet()`) holds the job card's
 *  customer — and never the person who wrote the version. Insurance: only
 *  the assessor bound to the job's insurer partner (`users.payer_partner_id`,
 *  0237), deciding in the insurer portal. An auto-approval is the system's
 *  path and is not judged here. */
async function assertPayerMayDecide(
  tx: Tx,
  principal: Principal,
  version: VersionRow,
  job: JobRow | null,
  actor: DecisionActor,
): Promise<void> {
  if (actor.channel === 'auto') return
  /* A payer signed in from outside never learns another payer's version
   *  exists: anything not bound to them answers 404, in both languages. */
  const notTheirs = () =>
    new ApiError('not_found', 'Estimate version not found.', {
      field: 'versionId',
      messages: { en: 'Estimate version not found.', ar: 'نسخة التقدير غير موجودة.' },
    })
  if (!job || job.payerType === 'retail') {
    if (actor.channel === 'portal') throw notTheirs()
    return
  }
  if (job.payerType === 'fleet') {
    const [customer] = job.customerId
      ? await tx.select({ fleetId: customers.fleetId }).from(customers).where(eq(customers.id, job.customerId)).limit(1)
      : []
    const own = actor.channel === 'portal' && actor.payerFleetId && customer?.fleetId === actor.payerFleetId
    if (!own && actor.channel === 'portal') throw notTheirs()
    if (!own) {
      throw forbidden({
        en: `Job card ${job.code} is paid by a fleet. Only that fleet’s portal manager decides its estimate lines.`,
        ar: `بطاقة العمل ${job.code} على حساب أسطول. لا يقرر بنود تقديرها إلا مدير بوابة ذلك الأسطول.`,
      })
    }
  } else {
    const own = actor.channel === 'portal' && actor.payerPartnerId && job.payerPartnerId === actor.payerPartnerId
    if (!own && actor.channel === 'portal') throw notTheirs()
    if (!own) {
      throw forbidden({
        en: `Job card ${job.code} is paid by an insurer. Only that insurer's assessor decides its estimate lines.`,
        ar: `بطاقة العمل ${job.code} على حساب شركة تأمين. لا يقرر بنود تقديرها إلا مُقيّم تلك الشركة.`,
      })
    }
  }
  requireDifferentApprover(principal, version.createdBy)
}

/** A decision made by the signed-in caller. Garage staff decide under their
 *  own context. A payer signed in from outside (self or external scope) holds
 *  no row of the job-core tables (their `r_self` / `r_external` deny it), so
 *  their own fleet is read under their context, and the version is then
 *  decided under the system's — against their name — once
 *  `assertPayerMayDecide` has bound them to the job's payer. */
export async function decideAsCaller(
  tx: Tx,
  principal: Principal,
  versionId: string,
  body: Pick<LineDecisionsBody, 'decisions'> & { note?: string },
  meta: Partial<RequestMeta>,
): Promise<EstimateVersion> {
  const outside = principal.scope === 'external' || principal.scope === 'self'
  if (!outside) return decideLines(tx, principal, versionId, body, { channel: 'app', note: body.note ?? null }, meta)
  const [own] = (await tx.execute(sql`select app_fleet() as fleet_id, app_payer_partner() as partner_id`)) as unknown as Array<{
    fleet_id: string | null
    partner_id: string | null
  }>
  await applyTenantContext(tx, systemPrincipal(principal.orgId, 'payer-portal'))
  try {
    return await decideLines(
      tx,
      principal,
      versionId,
      body,
      { channel: 'portal', note: body.note ?? null, payerFleetId: own?.fleet_id ?? null, payerPartnerId: own?.partner_id ?? null },
      meta,
    )
  } finally {
    await applyTenantContext(tx, principal)
  }
}

/** Records the payer's decision on lines of a sent version. Only pending,
 *  non-rework lines of that version may be decided; an adjusted line carries
 *  an approved amount below what was asked. */
export async function decideLines(
  tx: Tx,
  principal: Principal,
  versionId: string,
  body: Pick<LineDecisionsBody, 'decisions'> & { note?: string },
  actor: DecisionActor,
  meta: Partial<RequestMeta>,
): Promise<EstimateVersion> {
  const row = await lockVersion(tx, versionId)
  /* The card is locked, so its payer cannot change while they decide. */
  await assertPayerMayDecide(tx, principal, row, await loadJobOf(tx, row.jobCardId, true), actor)
  if (row.status !== 'sent') {
    throw ruleViolated(`Version ${row.versionNo} is ${row.status}; the payer decides a sent version.`, 'status')
  }
  const current = await loadVersion(tx, row.id)
  const byId = new Map(current.lines.map((l) => [l.id, l]))
  const seen = new Set<string>()
  for (const d of body.decisions) {
    const line = byId.get(d.lineId)
    if (!line) throw notFound('Estimate line')
    if (seen.has(d.lineId)) throw ruleViolated('A line is decided twice in one request.', 'decisions')
    seen.add(d.lineId)
    if (line.rework) throw ruleViolated('Rework is never billed and needs no payer decision.', 'decisions')
    if (line.decision !== 'pending') throw conflict(`"${line.description}" is already ${line.decision}.`)
    if (d.decision === 'adjusted' && (d.approvedHalalas ?? 0) >= line.totalHalalas) {
      throw ruleViolated(
        `An adjusted amount is below the ${line.totalHalalas} halalas asked for "${line.description}"; approve it instead.`,
        'approvedHalalas',
      )
    }
  }

  for (const d of body.decisions) {
    await tx
      .update(estimateLines)
      .set({
        payerDecision: d.decision,
        approvedHalalas: d.decision === 'adjusted' ? (d.approvedHalalas ?? null) : null,
        decisionReason: d.reason && d.reason.length > 0 ? d.reason : null,
        recommendNextVisit: d.recommendNextVisit ?? false,
        updatedBy: principal.userId,
      })
      .where(and(eq(estimateLines.id, d.lineId), eq(estimateLines.versionId, row.id)))
  }

  const userId = actor.userId ?? principal.userId
  const note = actor.note ?? body.note ?? null
  const approvalId = ulid()
  await tx.insert(estimateApprovals).values({
    id: approvalId,
    orgId: row.orgId,
    branchId: row.branchId,
    versionId: row.id,
    lineIds: body.decisions.map((d) => d.lineId),
    userId,
    channel: actor.channel,
    note,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })

  const after = await loadVersion(tx, row.id)
  const stillPending = after.lines.some((l) => !l.rework && l.decision === 'pending')
  if (!stillPending) {
    await tx
      .update(estimateVersions)
      .set({ status: 'decided', decidedAt: sql`now()`, updatedBy: principal.userId })
      .where(eq(estimateVersions.id, row.id))
  }
  const estimate = await loadEstimate(tx, row.estimateId, true)
  await syncEstimateTotals(tx, estimate)

  const job = await loadJobOf(tx, row.jobCardId)
  await writeAudit(tx, {
    actor: principal,
    action: 'approve',
    entity: job ? 'job_card' : 'estimate',
    entityId: job ? job.id : row.estimateId,
    after: {
      kind: 'estimate_decision',
      approvalId,
      versionId: row.id,
      versionNo: row.versionNo,
      channel: actor.channel,
      userId,
      decisions: body.decisions.map((d) => ({
        lineId: d.lineId,
        decision: d.decision,
        approvedHalalas: d.approvedHalalas ?? null,
        reason: d.reason ?? null,
      })),
      approved: after.totals.approved,
      decided: !stillPending,
    },
    reason: note,
    ...meta,
  })
  await refreshAwaitingPayer(tx, row.jobCardId)
  return loadVersion(tx, row.id)
}

/** The live (not superseded) lines of every version on a job card. */
export async function liveLinesOfJob(tx: Tx, jobCardId: string): Promise<LineRow[]> {
  const rows = await tx
    .select({ line: estimateLines })
    .from(estimateLines)
    .innerJoin(estimateVersions, eq(estimateVersions.id, estimateLines.versionId))
    .innerJoin(estimates, eq(estimates.id, estimateLines.estimateId))
    .where(
      and(
        eq(estimates.jobCardId, jobCardId),
        isNull(estimates.deletedAt),
        isNull(estimateLines.deletedAt),
        isNull(estimateVersions.deletedAt),
        ne(estimateVersions.status, 'superseded'),
      ),
    )
    .orderBy(asc(estimateLines.sort))
  return rows.map((r) => r.line)
}

/** The version rework lines join: the newest live version on the job card. */
export async function reworkTargetVersion(tx: Tx, jobCardId: string): Promise<VersionRow | null> {
  const [row] = await tx
    .select({ version: estimateVersions })
    .from(estimateVersions)
    .innerJoin(estimates, eq(estimates.id, estimateVersions.estimateId))
    .where(
      and(
        eq(estimates.jobCardId, jobCardId),
        isNull(estimates.deletedAt),
        isNull(estimateVersions.deletedAt),
        ne(estimateVersions.status, 'superseded'),
      ),
    )
    .orderBy(desc(estimateVersions.createdAt), desc(estimateVersions.versionNo))
    .limit(1)
  return row?.version ?? null
}

/** The legacy approve / reject routes decide an estimate as a whole. Lines of
 *  its backfilled v1 (an estimate that predates job core) follow that decision,
 *  so a card on the legacy flow never shows a line as pending after the shop
 *  and customer said yes. Versions job core wrote are the payer's to decide
 *  line by line and are left alone. */
export async function followLegacyDecision(
  tx: Tx,
  principal: Principal,
  estimateId: string,
  outcome: 'approved' | 'rejected',
): Promise<void> {
  const backfilled = await tx
    .select({ id: estimateVersions.id })
    .from(estimateVersions)
    .where(
      and(
        eq(estimateVersions.estimateId, estimateId),
        eq(estimateVersions.backfilled, true),
        ne(estimateVersions.status, 'superseded'),
        isNull(estimateVersions.deletedAt),
      ),
    )
  if (backfilled.length === 0) return
  const ids = backfilled.map((v) => v.id)
  await tx
    .update(estimateLines)
    .set({
      payerDecision: outcome,
      decisionReason: outcome === 'rejected' ? 'estimate rejected' : null,
      updatedBy: principal.userId,
    })
    .where(
      and(
        inArray(estimateLines.versionId, ids),
        eq(estimateLines.payerDecision, 'pending'),
        eq(estimateLines.isRework, false),
      ),
    )
  await tx
    .update(estimateVersions)
    .set({ status: 'decided', decidedAt: sql`now()`, updatedBy: principal.userId })
    .where(and(inArray(estimateVersions.id, ids), ne(estimateVersions.status, 'decided')))
}

/** For the legacy `PATCH /estimates/:id` line replacement: the backfilled v1
 *  the new lines join (null when the estimate has no version yet), or a 422
 *  when job core owns the estimate's lines. */
export async function legacyLineVersion(tx: Tx, estimateId: string): Promise<string | null> {
  const rows = await tx
    .select({ id: estimateVersions.id, backfilled: estimateVersions.backfilled, status: estimateVersions.status })
    .from(estimateVersions)
    .where(and(eq(estimateVersions.estimateId, estimateId), isNull(estimateVersions.deletedAt)))
  if (rows.some((v) => !v.backfilled)) {
    throw ruleViolated(
      'This estimate has payer-decided versions. Change its lines with a new version or a supplement.',
      'lines',
    )
  }
  return rows.find((v) => v.status !== 'superseded')?.id ?? null
}
