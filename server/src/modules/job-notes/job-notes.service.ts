/** Job card notes rules: reading a card's notes and adding one.
 *
 *  A note may be added at any stage, a closed card included: "the customer rang
 *  about the noise again" is most often written after delivery. The audit trail
 *  records that a note was added and by whom, not what it said — the note is
 *  never changed, so a second copy would add nothing.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route), which has already checked the `jobcards` grant. */
import { ulid } from 'ulid'
import { JOB_CARD_NOTES_LIMIT, type JobCardNotes } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { loadJob } from '../workshop/workshop.service'
import * as repo from './job-notes.repository'

async function notesOf(tx: Tx, jobCardId: string): Promise<JobCardNotes> {
  const rows = await repo.listNotes(tx, jobCardId, JOB_CARD_NOTES_LIMIT)
  const total = await repo.countNotes(tx, jobCardId)
  return { jobCardId, total, rows: rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })) }
}

/** A card's notes, by the card's ULID or code. A card the caller cannot read
 *  is not found. */
export async function readNotesOnCard(tx: Tx, ref: string): Promise<JobCardNotes> {
  const job = await loadJob(tx, ref)
  return notesOf(tx, job.id)
}

/** Adds a note and answers with the card's notes as they now stand. */
export async function addNoteToCard(
  tx: Tx,
  principal: Principal,
  ref: string,
  body: string,
  meta: Partial<RequestMeta> = {},
): Promise<JobCardNotes> {
  const job = await loadJob(tx, ref)
  const id = ulid()
  await repo.insertNote(tx, {
    id,
    orgId: principal.orgId,
    branchId: job.branchId,
    jobCardId: job.id,
    authorId: principal.userId,
    body,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'job_card_note',
    entityId: id,
    after: { jobCardId: job.id },
    ...meta,
  })
  return notesOf(tx, job.id)
}
