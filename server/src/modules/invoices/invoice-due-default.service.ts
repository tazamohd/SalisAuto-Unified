/** The due date a new invoice starts with (D-002).
 *
 *  A customer's own payment term comes first, otherwise the organization's
 *  default. This is where the term takes effect: at issue the ledger takes the
 *  due date the invoice carries (`customerDocumentPosting`), so a date typed
 *  over this one wins.
 *
 *  `finance.defaultPaymentTermId` names one of the organization's payment
 *  terms. The setting and the terms are read by `settings` and `accounting`;
 *  whoever raises an invoice needs only the date they give, so that is all this
 *  answers. It is a starting value: the invoice carries the date it is sent
 *  with, and the person raising it may change it. */
import { computeDueDate, type InvoiceDueDefault } from '@salis/contract'
import { partnerFor, termLines } from '../../accounting/accounts'
import { orgTimeZone } from '../../db/org-timezone'
import type { Tx } from '../../db/tenant'
import { notFound } from '../../http/errors'
import { readOrgDecision } from '../../services/org-decisions'
import { calendarDay } from '../maintenance-schedules/maintenance-schedules.service'
import * as repo from './invoices.repository'

/** Today on the organization's own calendar, and the due date the
 *  customer's own term, else the organization's default one, gives an invoice
 *  raised today. A customer this caller cannot see is a 404, never an answer
 *  from the default. `dueDate` is null when no term
 *  is set, or the one set no longer exists: a due date is never invented. A
 *  retired term still answers while the setting names it, the same as the
 *  preview in Financial Settings. */
export async function defaultDueDate(
  tx: Tx,
  orgId: string,
  now: Date = new Date(),
  customerId: string | null = null,
): Promise<InvoiceDueDefault> {
  if (customerId && !(await repo.customerExists(tx, orgId, customerId))) throw notFound('Customer')
  const invoiceDate = calendarDay(await orgTimeZone(tx, orgId), now)
  const partner = await partnerFor(tx, { orgId, customerId })
  const term =
    partner?.paymentTerm ??
    (await termLines(tx, orgId, await readOrgDecision(tx, orgId, 'finance.defaultPaymentTermId')))
  return { invoiceDate, dueDate: term ? computeDueDate(invoiceDate, term) : null }
}
