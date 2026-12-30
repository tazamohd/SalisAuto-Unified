/** The Diagnostic Report's write path (D-DiagnosticReport).
 *
 *  One route per collection — the routing chain, findings, parts, labour and
 *  the copies sent out — each nested under the job card the record is about:
 *  `POST /job-cards/:id/diagnostic-{stages,findings,parts,labour,copies}`.
 *
 *  Until these existed the five `diag_*` tables were written by the seed alone
 *  (0174: "there is no write path to link yet"), so a technician's finding
 *  reached the database through no route and a report could only ever show the
 *  demo's rows.
 *
 *  Three things every route here has in common:
 *
 *  - **The card is read first, under the caller's own row-level security.** A
 *    card the caller cannot see — another tenant's, another branch's, or for a
 *    technician one not assigned to them — is a 404 here, before anything is
 *    written, rather than a foreign-key failure at the insert.
 *  - **The record belongs where its card lives.** `branchId` is the card's, so
 *    the desk that serves the car sees the record, whoever recorded it.
 *  - **`jobcards:e`, not `jobcards:c`.** The generic collection router's create
 *    wants the module-wide `c` letter, which a technician does not hold; the
 *    matrix gives technician view-and-edit on job cards, and recording a
 *    finding is editing the card's record. It is the reason
 *    `POST /job-cards/:id/inspection-findings` is its own route.
 *
 *  Reads are unchanged: the collections stay read-only through the generic
 *  router and scoped with `?filter[jobCardId]=…` (0174). Nothing here updates
 *  or deletes a record: a report is a record of what was found, and revising it
 *  is a decision this path does not make.
 */
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import type { z } from 'zod'
import {
  diagnosticCopyCreateBody,
  diagnosticFindingCreateBody,
  diagnosticLabourCreateBody,
  diagnosticPartCreateBody,
  diagnosticStageCreateBody,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { DEFAULT_ORG_TIMEZONE } from '../db/org-timezone'
import { diagCopies, diagFindings, diagLabour, diagParts, diagStages } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey, type CollectionDef } from '../registry'
import { findOne } from '../query'
import { requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'

type Columns = Record<string, unknown>

/** The desk's key from its label — `Request parts pricing` becomes
 *  `request-parts-pricing` — so the chain has a stable key without the screen
 *  asking for one. A label with no Latin letters in it still gets a key. */
export function stageKeyOf(label: string): string {
  const key = label
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  return key || 'stage'
}

/** `1 Dec · 07:35`, in the organization's zone — the shape the seeded rows
 *  carry. The time a record was made is the server's to state. */
export function atLabelOf(now: Date): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: DEFAULT_ORG_TIMEZONE,
  }).formatToParts(now)
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? ''
  return `${get('day')} ${get('month')} · ${get('hour')}:${get('minute')}`
}

interface WriteContext<Body> {
  principal: Principal
  /** The job card, as `findOne` returned it under the caller's own scope. */
  job: Columns
  body: Body
  now: Date
}

/** What the route needs from a body schema: a parse that answers with the
 *  body, or with the issues that refused it. */
interface BodyParser<Body> {
  safeParse(
    input: unknown,
  ): { success: true; data: Body } | { success: false; error: { issues: { message: string; path: unknown[] }[] } }
}

interface Kind<Body> {
  collection: string
  entity: string
  body: BodyParser<Body>
  write(tx: Tx, context: WriteContext<Body>): Promise<Columns>
}

const collection = (key: string): CollectionDef => {
  const found = collectionByKey(key)
  if (!found) throw new Error(`collection "${key}" is not registered`)
  return found
}

/** The card's branch, so the record sits where the car is served; the
 *  caller's only if the card itself names none. */
const branchOf = (job: Columns, principal: Principal): string | null =>
  typeof job.branchId === 'string' && job.branchId ? job.branchId : principal.branchId

const owner = (principal: Principal) => ({ createdBy: principal.userId, updatedBy: principal.userId })

const KINDS = {
  stages: {
    collection: 'diagStages',
    entity: 'diag_stage',
    body: diagnosticStageCreateBody,
    async write(tx, { principal, job, body, now }) {
      const [row] = await tx
        .insert(diagStages)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: branchOf(job, principal),
          jobCardId: String(job.id),
          stageKey: stageKeyOf(body.label),
          role: body.role,
          label: body.label,
          labelAr: body.labelAr ?? null,
          ownerName: body.ownerName ?? null,
          ownerNameAr: body.ownerNameAr ?? null,
          atLabel: atLabelOf(now),
          action: body.action ?? null,
          actionAr: body.actionAr ?? null,
          adds: body.adds ?? null,
          addsAr: body.addsAr ?? null,
          ...owner(principal),
        })
        .returning()
      if (!row) throw notFound('Diagnostic stage')
      return row as unknown as Columns
    },
  } satisfies Kind<z.infer<typeof diagnosticStageCreateBody>>,
  findings: {
    collection: 'diagFindings',
    entity: 'diag_finding',
    body: diagnosticFindingCreateBody,
    async write(tx, { principal, job, body }) {
      const [row] = await tx
        .insert(diagFindings)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: branchOf(job, principal),
          jobCardId: String(job.id),
          dtc: body.dtc || null,
          finding: body.finding,
          findingAr: body.findingAr ?? null,
          system: body.system ?? null,
          systemAr: body.systemAr ?? null,
          severity: body.severity,
          evidence: body.evidence || null,
          ...owner(principal),
        })
        .returning()
      if (!row) throw notFound('Diagnostic finding')
      return row as unknown as Columns
    },
  } satisfies Kind<z.infer<typeof diagnosticFindingCreateBody>>,
  parts: {
    collection: 'diagParts',
    entity: 'diag_part',
    body: diagnosticPartCreateBody,
    async write(tx, { principal, job, body }) {
      const [row] = await tx
        .insert(diagParts)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: branchOf(job, principal),
          jobCardId: String(job.id),
          partSku: body.partSku,
          description: body.description,
          descriptionAr: body.descriptionAr ?? null,
          qty: body.qty,
          priceHalalas: body.priceHalalas,
          stock: body.stock,
          eta: body.eta || null,
          ...owner(principal),
        })
        .returning()
      if (!row) throw notFound('Diagnostic part')
      return row as unknown as Columns
    },
  } satisfies Kind<z.infer<typeof diagnosticPartCreateBody>>,
  labour: {
    collection: 'diagLabour',
    entity: 'diag_labour',
    body: diagnosticLabourCreateBody,
    async write(tx, { principal, job, body }) {
      const [row] = await tx
        .insert(diagLabour)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: branchOf(job, principal),
          jobCardId: String(job.id),
          task: body.task,
          taskAr: body.taskAr ?? null,
          hours: body.hours,
          rateHalalas: body.rateHalalas,
          ...owner(principal),
        })
        .returning()
      if (!row) throw notFound('Diagnostic labour line')
      return row as unknown as Columns
    },
  } satisfies Kind<z.infer<typeof diagnosticLabourCreateBody>>,
  copies: {
    collection: 'diagCopies',
    entity: 'diag_copy',
    body: diagnosticCopyCreateBody,
    async write(tx, { principal, job, body, now }) {
      const [row] = await tx
        .insert(diagCopies)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: branchOf(job, principal),
          jobCardId: String(job.id),
          recipient: body.recipient,
          recipientAr: body.recipientAr ?? null,
          /* The report draws an icon beside each copy; a desk named by hand
           * has none of its own, so it takes the bell the seeded rows use. */
          icon: 'Bell',
          atLabel: atLabelOf(now),
          state: body.state,
          ...owner(principal),
        })
        .returning()
      if (!row) throw notFound('Diagnostic copy')
      return row as unknown as Columns
    },
  } satisfies Kind<z.infer<typeof diagnosticCopyCreateBody>>,
} as const

type DiagnosticKind = keyof typeof KINDS

/** Registers the five creates. Each one is the same route with a different
 *  body and table, written once so the three rules in the module header hold
 *  for all five or none of them. */
export function registerDiagnosticsRoutes(app: FastifyInstance, deps: RouteDeps): void {
  for (const kind of Object.keys(KINDS) as DiagnosticKind[]) {
    /* Each kind parses its own body before `write` sees it, so the body is
     * only ever this kind's parsed shape here; the loop is what the five share. */
    const spec = KINDS[kind] as Kind<unknown>
    const def = collection(spec.collection)
    app.post(`/job-cards/:id/diagnostic-${kind}`, async (request, reply) => {
      const principal = principalOf(request)
      requirePermission(principal, 'jobcards', 'e')
      const parsed = spec.body.safeParse(request.body)
      if (!parsed.success) {
        const issue = parsed.error.issues[0]
        throw badRequest(issue?.message ?? 'Invalid diagnostic record.', issue?.path.join('.'))
      }
      const { id } = request.params as { id: string }

      const created = await withTenant(deps.db, principal, async (tx) => {
        const job = await findOne(tx, collection('jobs'), id)
        const row = await spec.write(tx, { principal, job, body: parsed.data, now: new Date() })
        await writeAudit(tx, {
          actor: principal,
          action: 'create',
          entity: spec.entity,
          entityId: String(row.id),
          after: row,
          ...metaOf(request),
        })
        return presentRow(def, principal, row)
      })

      reply.code(201)
      return created
    })
  }
}
