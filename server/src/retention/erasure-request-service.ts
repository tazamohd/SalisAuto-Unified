/** The erasure-request engine — OC-03.
 *
 *  Two operations, and both go through the same `DataClassEraser` port the
 *  nightly retention job uses:
 *
 *  - `previewErasure` — what the erasure *would* do, writing nothing. Shown to
 *    whoever is about to authorize it, because the act is irreversible and
 *    "here is what is about to happen, to which tables, for whom" is the last
 *    chance to notice that the wrong customer was matched.
 *  - `executeErasure` — the erasure itself, plus one `erasure_request_items`
 *    row per class, which together *are* the response the person is owed.
 *
 *  **Every class is accounted for, including the ones nothing happened to.**
 *  A response listing only erasures leaves the person unable to tell "we hold
 *  nothing of this kind about you" from "we are keeping it and not saying so",
 *  and those are the two answers they most need distinguished. So each class
 *  resolves to one of six outcomes, and the three that owe an explanation
 *  carry one (the CHECK in `0104` refuses the row otherwise).
 *
 *  **Where this stops.** It decides what our own records show and what our own
 *  register says the obligation is. It does not decide whether retaining a
 *  record under that obligation is a sufficient answer to a data subject —
 *  that is a legal question, recorded as open in
 *  `docs/gov-access/identity-verification.md`. The product reports its
 *  register; it does not advise.
 *
 *  **An exempt class is refused here rather than skipped.** The nightly job
 *  may pass over `tax_invoice` in silence because a schedule is owed no
 *  explanation. A person is, so the class lands as `retained_by_law` carrying
 *  the obligation from the taxonomy, and it is impossible for a request to
 *  complete without that line in its response.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyBaseLogger } from 'fastify'
import { ulid } from 'ulid'
import {
  DATA_CLASSES,
  NOT_LINKABLE_MESSAGE,
  type DataClassId,
  type ErasureOutcomeKind,
  type ErasurePreviewItem,
  type RetentionAction,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { erasureRequestItems, erasureRequests, jobCards, retentionErasures } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import {
  ExemptDataClass,
  SubjectSelectionUnsupported,
  type DataClassEraser,
} from './ports/eraser'
import { eraserFor, registerDefaultErasers } from './registry'

/** The action a subject erasure takes on a class.
 *
 *  `anonymise`, always — not the class's retention policy's action, and this
 *  is a deliberate difference from the nightly job.
 *
 *  A retention policy may choose `archive`, which keeps the pre-erasure row in
 *  the ledger's `snapshot` so a dispute can still be answered. That is a
 *  defensible choice for a record the workshop is ageing out on its own
 *  schedule. It is **not** defensible as the response to a person who asked to
 *  be erased: keeping a full copy of the row they asked you to erase, in a
 *  table nobody surfaces, is the kind of thing that reads as compliance and
 *  is not. So a request anonymises, and the snapshot column stays null.
 *
 *  Recorded here rather than inferred at the call site so that a future change
 *  has to argue with this comment. */
const SUBJECT_ERASURE_ACTION: RetentionAction = 'anonymise'

/** One class's projected or actual outcome. */
export interface ClassResult {
  dataClass: DataClassId
  outcome: ErasureOutcomeKind
  rowsAffected: number
  reason: string | null
}

/** How many rows of this class the ledger already holds for this subject.
 *
 *  Distinguishes `nothing_held` from `already_erased`, which the response must
 *  tell apart: the first says the workshop never had it, the second says it is
 *  already gone. Both mean "nothing to do now", and only one of them is
 *  reassuring. */
async function alreadyErasedCount(
  tx: Tx,
  eraser: DataClassEraser,
  subjectIds: readonly string[],
): Promise<number> {
  if (!eraser.subjectColumn || subjectIds.length === 0) return 0
  const table = sql.raw(eraser.sourceTable)
  const belongs =
    eraser.subjectPredicate?.(subjectIds) ?? sql`${table}.${sql.raw(eraser.subjectColumn)} in ${subjectIds}`
  /* Joins the ledger back to the source table on the eraser's own subject
   * link, so "already erased for this person" is counted rather than
   * assumed from the absence of a plan. */
  const rows = (await tx.execute(sql`
    select count(*)::int as n
      from ${retentionErasures} re
      join ${table}
        on ${table}.id = re.source_id
       and ${table}.org_id = re.org_id
     where re.org_id = (select app_org())
       and re.data_class = ${eraser.dataClass}
       and re.source_table = ${eraser.sourceTable}
       and ${belongs}
  `)) as unknown as { n: number }[]
  return rows[0]?.n ?? 0
}

/** The class's own exemption reason, in English, for the item row.
 *
 *  Both languages travel to the client through the taxonomy
 *  (`DATA_CLASSES[].exemptReason`); the stored `reason` is the English one,
 *  the way every other stored note in this system is, so a reviewer reading
 *  the table sees the obligation rather than a key. */
function exemptReasonOf(dataClass: DataClassId): string {
  const entry = DATA_CLASSES.find((candidate) => candidate.id === dataClass)
  return (
    entry?.exemptReason?.en ??
    'The law requires this record to be kept, so it is retained rather than erased.'
  )
}

/** Resolves every class for one subject, optionally doing the work.
 *
 *  `apply` false is the preview: it runs each eraser's `plan` (which writes
 *  nothing) and projects the outcome. `apply` true runs the erasure. The two
 *  share this function rather than having one each, because the thing that
 *  must not differ between the preview and the act is **which rows are
 *  selected** — a preview that showed a different set than the erasure
 *  touched would be worse than no preview at all. */
async function resolveClasses(
  tx: Tx,
  input: {
    subjectId: string
    apply: { requestId: string } | null
    log?: FastifyBaseLogger
  },
): Promise<ClassResult[]> {
  const subjectIds = [input.subjectId]
  const results: ClassResult[] = []

  /* Held to the end, so a signature being captured on one of this person's
   * cards either commits first and is erased below, or waits and is captured
   * under the erased name (`captureSignoff` takes the same lock). */
  if (input.apply) {
    await tx.execute(sql`select id from ${jobCards} where customer_id = ${input.subjectId} order by id for no key update`)
  }

  for (const entry of DATA_CLASSES) {
    /* An exempt class never reaches an eraser — the registry refuses to hand
     * one out — so it is answered from the taxonomy. This is the branch that
     * makes a request's response different from the job's skip list. */
    if (entry.exempt) {
      results.push({
        dataClass: entry.id,
        outcome: 'retained_by_law',
        rowsAffected: 0,
        reason: exemptReasonOf(entry.id),
      })
      continue
    }

    try {
      const eraser = eraserFor(entry.id)

      if (!eraser.subjectColumn) {
        /* The class holds no link to a person. Not a failure and not a
         * refusal: a fact about the schema, which the person is told. */
        results.push({
          dataClass: entry.id,
          outcome: 'not_linkable',
          rowsAffected: 0,
          reason: NOT_LINKABLE_MESSAGE.en,
        })
        continue
      }

      const plan = await eraser.plan(tx, { subjectIds })
      const archived = (await eraser.archivedFiles?.(tx, subjectIds, input.apply !== null)) ?? 0

      if (plan.sourceIds.length === 0 && archived > 0) {
        results.push({ dataClass: entry.id, outcome: 'erased', rowsAffected: archived, reason: null })
        continue
      }

      if (plan.sourceIds.length === 0) {
        /* Nothing to do — but which of the two "nothing"s? The ledger knows. */
        const already = await alreadyErasedCount(tx, eraser, subjectIds)
        results.push({
          dataClass: entry.id,
          outcome: already > 0 ? 'already_erased' : 'nothing_held',
          rowsAffected: 0,
          reason: null,
        })
        continue
      }

      if (!input.apply) {
        results.push({
          dataClass: entry.id,
          outcome: 'erased',
          rowsAffected: plan.sourceIds.length + archived,
          reason: null,
        })
        continue
      }

      const applied = await eraser.apply(tx, plan, SUBJECT_ERASURE_ACTION, {
        kind: 'erasure_request',
        requestId: input.apply.requestId,
      })
      results.push({
        dataClass: entry.id,
        outcome: 'erased',
        rowsAffected: applied.rowsAffected + archived,
        reason: null,
      })
    } catch (error) {
      /* One class failing does not stop the others, and does not let the
       * request claim it handled the class. `SubjectSelectionUnsupported` is
       * reported as the schema fact it is; everything else as a failure with
       * the driver's own message, which is what a reviewer needs. */
      if (error instanceof SubjectSelectionUnsupported) {
        results.push({
          dataClass: entry.id,
          outcome: 'not_linkable',
          rowsAffected: 0,
          reason: NOT_LINKABLE_MESSAGE.en,
        })
        continue
      }
      const message =
        error instanceof ExemptDataClass
          ? error.messageEn
          : error instanceof Error
            ? error.message
            : String(error)
      results.push({ dataClass: entry.id, outcome: 'failed', rowsAffected: 0, reason: message })
      input.log?.error({ err: error, dataClass: entry.id }, 'erasure request class failed')
    }
  }

  return results
}

/** What the erasure would do, writing nothing.
 *
 *  Runs in the caller's transaction and is never committed with side effects:
 *  every eraser's `plan` is a SELECT. */
export async function previewErasure(
  tx: Tx,
  subjectId: string,
): Promise<ErasurePreviewItem[]> {
  registerDefaultErasers()
  const results = await resolveClasses(tx, { subjectId, apply: null })

  return results.map((result): ErasurePreviewItem => {
    const entry = DATA_CLASSES.find((candidate) => candidate.id === result.dataClass)!
    return {
      dataClass: result.dataClass,
      label: entry.label,
      exempt: entry.exempt,
      tables: [...entry.tables],
      rowsFound: result.rowsAffected,
      projectedOutcome: result.outcome,
      reason:
        result.outcome === 'retained_by_law'
          ? entry.exemptReason
          : result.outcome === 'not_linkable'
            ? NOT_LINKABLE_MESSAGE
            : null,
    }
  })
}

export interface ExecuteResult {
  requestId: string
  items: ClassResult[]
  rowsErased: number
  classesFailed: number
}

/** Runs the erasure for a request whose identity is already verified.
 *
 *  The caller (`routes/erasure-requests.ts`) checks the status and the
 *  verification before calling, the CHECK in `0104` refuses a `completed` row
 *  without them, and this function takes the verified request as given — three
 *  layers, because the failure being prevented is erasing a third party's data
 *  on an unverified request.
 *
 *  Everything happens in one transaction: the erasures, the per-class item
 *  rows, the request's own completion, and the audit row. A failure anywhere
 *  rolls back the lot, so there is no state in which rows are anonymised but
 *  the request does not say so — which would leave the person's data gone and
 *  no record of who authorized it. */
export async function executeErasure(input: {
  db: Database
  principal: Principal
  requestId: string
  subjectId: string
  log?: FastifyBaseLogger
}): Promise<ExecuteResult> {
  registerDefaultErasers()

  return withTenant(input.db, input.principal, async (tx) => {
    const results = await resolveClasses(tx, {
      subjectId: input.subjectId,
      apply: { requestId: input.requestId },
      log: input.log,
    })

    for (const result of results) {
      await tx.insert(erasureRequestItems).values({
        id: ulid(),
        orgId: input.principal.orgId,
        branchId: null,
        requestId: input.requestId,
        dataClass: result.dataClass,
        outcome: result.outcome,
        rowsAffected: result.rowsAffected,
        reason: result.reason,
        createdBy: input.principal.userId,
        updatedBy: input.principal.userId,
      })
    }

    const rowsErased = results.reduce((total, result) => total + result.rowsAffected, 0)
    const classesFailed = results.filter((result) => result.outcome === 'failed').length

    await tx
      .update(erasureRequests)
      .set({
        status: 'completed',
        completedAt: new Date(),
        completedBy: input.principal.userId,
        updatedBy: input.principal.userId,
      })
      .where(and(eq(erasureRequests.id, input.requestId), isNull(erasureRequests.deletedAt)))

    /* `after` carries the counts and the per-class outcomes, never the data
     * that was erased. Re-recording the person's details in the audit log
     * would defeat the erasure — and the audit trail is an exempt class, so
     * nothing can later trim it. */
    await writeAudit(tx, {
      actor: input.principal,
      action: 'delete',
      entity: 'erasure_request',
      entityId: input.requestId,
      after: {
        subjectId: input.subjectId,
        rowsErased,
        classesFailed,
        outcomes: results.map((result) => ({
          dataClass: result.dataClass,
          outcome: result.outcome,
          rowsAffected: result.rowsAffected,
        })),
      },
      reason: 'data-subject erasure request executed',
    })

    return { requestId: input.requestId, items: results, rowsErased, classesFailed }
  })
}
