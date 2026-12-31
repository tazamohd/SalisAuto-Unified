/** Notes about a customer: reading them and adding one.
 *
 *  The audit trail records that a note was added and by whom, not what it said:
 *  the note is never edited, and a copy there would outlive the erasure of the
 *  customer it names.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route), which has already checked the `customers` grant. */
import { ulid } from 'ulid'
import { CUSTOMER_NOTES_LIMIT, type CustomerNotes } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { notFound } from '../../http/errors'
import { findCustomer } from '../customer-register/customer-register.repository'
import * as repo from './customer-notes.repository'

/** The customer, or not found: theirs to read is decided by RLS, and for a
 *  technician by the jobs assigned to them. */
async function customerOf(tx: Tx, principal: Principal, id: string): Promise<{ id: string; orgId: string }> {
  const customer = await findCustomer(tx, principal, id)
  if (!customer) throw notFound('Customer')
  return customer
}

async function notesOf(tx: Tx, customerId: string): Promise<CustomerNotes> {
  const rows = await repo.listNotes(tx, customerId, CUSTOMER_NOTES_LIMIT)
  const total = await repo.countNotes(tx, customerId)
  return { customerId, total, rows: rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })) }
}

/** The customer's notes, and the customer they are about for the read's audit. */
export async function readNotesOnCustomer(
  tx: Tx,
  principal: Principal,
  id: string,
): Promise<{ customer: { id: string; orgId: string }; notes: CustomerNotes }> {
  const customer = await customerOf(tx, principal, id)
  return { customer, notes: await notesOf(tx, customer.id) }
}

/** Adds a note and answers with the customer's notes as they now stand. */
export async function addNoteToCustomer(
  tx: Tx,
  principal: Principal,
  customerId: string,
  body: string,
  meta: Partial<RequestMeta> = {},
): Promise<CustomerNotes> {
  const customer = await customerOf(tx, principal, customerId)
  const id = ulid()
  await repo.insertNote(tx, {
    id,
    orgId: customer.orgId,
    customerId: customer.id,
    authorId: principal.userId,
    body,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'customer_note',
    entityId: id,
    after: { customerId: customer.id },
    ...meta,
  })
  return notesOf(tx, customer.id)
}
