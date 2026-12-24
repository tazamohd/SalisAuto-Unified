/** The due date a new invoice starts with (D-002).
 *
 *  `finance.defaultPaymentTermId` names one of the organization's payment
 *  terms. The setting and the terms are read by `settings` and `accounting`;
 *  whoever raises an invoice needs only the date they give, so that is all this
 *  answers. It is a starting value: the invoice carries the date it is sent
 *  with, and the person raising it may change it. */
import { computeDueDate, type InvoiceDueDefault } from '@salis/contract'
import { termLines } from '../../accounting/accounts'
import { orgTimeZone } from '../../db/org-timezone'
import type { Tx } from '../../db/tenant'
import { readOrgDecision } from '../../services/org-decisions'
import { calendarDay } from '../maintenance-schedules/maintenance-schedules.service'

/** Today on the organization's own calendar, and the due date its default
 *  payment term gives an invoice raised today. `dueDate` is null when no term
 *  is set, or the one set no longer exists: a due date is never invented. A
 *  retired term still answers while the setting names it, the same as the
 *  preview in Financial Settings. */
export async function defaultDueDate(tx: Tx, orgId: string, now: Date = new Date()): Promise<InvoiceDueDefault> {
  const invoiceDate = calendarDay(await orgTimeZone(tx, orgId), now)
  const term = await termLines(tx, orgId, await readOrgDecision(tx, orgId, 'finance.defaultPaymentTermId'))
  return { invoiceDate, dueDate: term ? computeDueDate(invoiceDate, term) : null }
}
