/** Erasure, as this product can actually perform it (OC-03, checklist N50).
 *
 *  **Erasure here is anonymisation, not deletion**, and the whole design turns
 *  on one fact about this codebase rather than on caution:
 *
 *  `invoices.customer_name` is one of the six inputs to the pre-Phase-2
 *  document hash (`src/zatca/chain.ts`, `v1Hash`), and that hash is
 *  **re-derived from the row** every time `verifyChain` walks the org's
 *  documents. Overwrite a buyer name on an issued invoice and the chain breaks
 *  at that invoice and stays broken for every document after it. A Phase-2
 *  buyer name is worse: it is inside XML signed under a CSID this product
 *  cannot re-sign, so it cannot be changed at all. The statutory retention of a
 *  tax invoice points the same way. So the buyer name on an issued invoice,
 *  credit note, debit note and receipt is retained, and `RETAINED` below says
 *  so with the reason attached — the exceptions are part of the erasure's
 *  output, because an erasure whose exceptions are undocumented is not one
 *  anybody can rely on.
 *
 *  The field-by-field plan, including the questions still open for counsel, is
 *  `docs/pdpl-erasure-plan.md`. This file is that document in executable form,
 *  and `tests/pdpl.test.ts` proves the two agree about which columns change.
 *
 *  **What this does not do.** It does not delete a `customers` row. It cannot:
 *  `invoices.customer_id` references it `ON DELETE restrict`, so a deletion
 *  would either fail or take the invoice with it. It does not touch any
 *  append-only table — `audit_log`, `loyalty_entries`, `marketing_consent_records`
 *  and `consent_records` refuse UPDATE at the database, and the consent history
 *  in particular is the evidence that the workshop had a lawful basis for the
 *  contact it made. Those refusals are a feature here, not an obstacle: an
 *  erasure that could rewrite the audit log would be an erasure that could hide
 *  itself.
 *
 *  **Idempotent.** `customers.anonymised_at` is the marker. A second erasure
 *  request for the same customer finds the work done and reports zero rows
 *  changed rather than running again, so a retry is safe and a duplicate
 *  request cannot look like a second erasure in the record.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import {
  ERASED_PERSONAL_FIELD,
  erasedPhoneToken,
  type ErasureReport,
  type ErasureTableOutcome,
} from '@salis/contract'
import {
  appointmentSeries,
  appointments,
  callLogs,
  customerFeedback,
  customers,
  declinedJobs,
  estimates,
  gatePasses,
  jobCards,
  loanerAgreements,
  portalMessages,
  storedItems,
  towRequests,
  users,
  vehicles,
} from '../db/schema'
import type { Tx } from '../db/tenant'

/** Tables left alone, and why. Returned with every report so a reader can see
 *  the exceptions beside the changes instead of having to find this file. */
const RETAINED: ReadonlyArray<{ table: string; reason: string }> = [
  {
    table: 'invoices',
    reason:
      'A tax invoice is a statutory record, and customer_name is an input to the pre-Phase-2 ' +
      'document hash (src/zatca/chain.ts, v1Hash) which is re-derived from the row on every ' +
      'chain verification. Rewriting it would break the hash chain from that invoice onwards. ' +
      'A Phase-2 buyer name is inside XML signed under a CSID that cannot be re-signed.',
  },
  {
    table: 'credit_notes',
    reason:
      'Chained and signed exactly as invoices are, and part of the same statutory record of the ' +
      'tax position.',
  },
  {
    table: 'debit_notes',
    reason: 'Chained and signed exactly as invoices are.',
  },
  {
    table: 'receipts',
    reason:
      'Evidence of a payment against a retained invoice. Anonymising the payer while keeping the ' +
      'invoice would leave the accounting records unreconcilable.',
  },
  {
    table: 'journal_entries / journal_lines',
    reason:
      'The accounting record. It carries no personal field of its own — it references the ' +
      'invoice — so there is nothing here to anonymise and the ledger is left untouched.',
  },
  {
    table: 'audit_log',
    reason:
      'Append-only at the database (0011). It is the record of what was done to this data, the ' +
      'erasure included, so an erasure that could rewrite it could hide itself.',
  },
  {
    table: 'marketing_consent_records / consent_records',
    reason:
      'Append-only (0091, 0103). The consent history is the evidence that the workshop had a ' +
      'lawful basis for the contact it made, and it names a customer id rather than a person — ' +
      'whose name this erasure has already removed.',
  },
  {
    table: 'loyalty_entries',
    reason:
      'Append-only (0044). A points ledger carries a customer id and an amount, not a personal ' +
      'field.',
  },
  {
    table: 'approval_evidence',
    reason:
      'The signature and signatory name behind an approved estimate. Retained as the evidence ' +
      'that the work was authorised; whether that survives an erasure request is an open ' +
      'question for counsel (docs/pdpl-erasure-plan.md).',
  },
  {
    table: 'otp_challenges',
    reason:
      'Holds the phone number or address a one-time code was sent to, and cannot be rewritten ' +
      'from here: scripts/migrate.ts revokes UPDATE from the application role and grants it back ' +
      'for the two columns (attempts, verified_at) the OTP flow needs, so the role has no ' +
      'privilege on destination. That is the correct least privilege — a role that could redirect ' +
      'destination could redirect an authentication code — and the rows are short-lived, bounded ' +
      'by expires_at. Clearing them is an operational task for a privileged role, not something ' +
      'an erasure route should be able to do; it is an open question in ' +
      'docs/pdpl-erasure-plan.md.',
  },
  {
    table: 'message_deliveries',
    reason:
      'Already holds only a hash and a masked form of the recipient rather than the address ' +
      'itself (the table was designed that way), so there is no plain personal field here to ' +
      'anonymise.',
  },
  {
    table: 'vehicles.plate / vehicles.vin',
    reason:
      'A plate and a VIN identify an asset the workshop has a service record for, and the ' +
      'retained invoices reference that work. Only owner_name is cleared here. Whether a plate ' +
      'is itself personal data in this context is an open question for counsel.',
  },
]

/** One UPDATE, described so the report can name exactly what changed. */
interface Step {
  table: string
  columns: string[]
  run: (tx: Tx, orgId: string, customerId: string) => Promise<number>
}

/** `UPDATE … RETURNING id` is how a row count is obtained here: drizzle's
 *  `rowCount` is driver-dependent across the versions this repo pins, and a
 *  report that under-counts is worse than no report. */
async function countOf(result: unknown[]): Promise<number> {
  return result.length
}

const STEPS: readonly Step[] = [
  {
    table: 'customers',
    /* `phone` cannot be nulled: it is NOT NULL and UNIQUE (org_id, phone), so
     * it becomes a token that is unique by construction and cannot be mistaken
     * for a telephone number. `vehicleCount`, `totalSpentHalalas` and the
     * last-visit fields are not personal data — they are counts of the
     * workshop's own trade — and are left so the retained invoices still
     * reconcile against the customer row they point at. */
    columns: ['name', 'phone', 'email', 'notes', 'anonymised_at'],
    run: async (tx, orgId, customerId) =>
      countOf(
        await tx
          .update(customers)
          .set({
            name: ERASED_PERSONAL_FIELD,
            phone: erasedPhoneToken(customerId),
            email: null,
            notes: null,
            anonymisedAt: new Date(),
          })
          .where(and(eq(customers.orgId, orgId), eq(customers.id, customerId)))
          .returning({ id: customers.id }),
      ),
  },
  {
    table: 'users',
    /* The portal login that *is* this customer. The account is left in place
     * and emptied of the person rather than deleted, because `audit_log` rows
     * reference the user id and deleting it would orphan the record of what
     * that account did.
     *
     * `email` is NOT NULL and UNIQUE (org_id, email), so it cannot be nulled or
     * set to a shared marker: it becomes an address at the `.invalid` TLD, which
     * RFC 2606 reserves precisely so that it can never resolve or be delivered
     * to, keyed by the user's own id so it stays unique. `password_hash` is
     * nulled, and `verifyPassword` returns false for a null hash after a dummy
     * verification, so the account cannot be signed in to by password at all —
     * which is what erasing a person's login has to mean.
     *
     * `status` is deliberately not touched: this codebase's user-status
     * vocabulary is `pending` and `active`, there is no word in it for "erased",
     * and inventing one here would put a value on the column that no screen
     * renders. Removing the credential is the effective control. */
    columns: ['name', 'name_ar', 'email', 'password_hash'],
    run: async (tx, orgId, customerId) =>
      countOf(
        await tx
          .update(users)
          .set({
            name: ERASED_PERSONAL_FIELD,
            nameAr: null,
            email: sql`'erased+' || ${users.id} || '@invalid'`,
            passwordHash: null,
          })
          .where(and(eq(users.orgId, orgId), eq(users.customerId, customerId)))
          .returning({ id: users.id }),
      ),
  },
  {
    table: 'vehicles',
    /* The owner's name only. Plate and VIN identify the car, which the
     * retained service and invoice records are about — see RETAINED. */
    columns: ['owner_name'],
    run: async (tx, orgId, customerId) =>
      countOf(
        await tx
          .update(vehicles)
          .set({ ownerName: null })
          .where(and(eq(vehicles.orgId, orgId), eq(vehicles.customerId, customerId)))
          .returning({ id: vehicles.id }),
      ),
  },
  {
    table: 'job_cards',
    /* A denormalised copy of the name for display. The job itself — what was
     * done to which car — is the workshop's own record and stays. */
    columns: ['customer_name'],
    run: async (tx, orgId, customerId) =>
      countOf(
        await tx
          .update(jobCards)
          .set({ customerName: ERASED_PERSONAL_FIELD })
          .where(and(eq(jobCards.orgId, orgId), eq(jobCards.customerId, customerId)))
          .returning({ id: jobCards.id }),
      ),
  },
  {
    table: 'appointments',
    columns: ['customer_name'],
    run: async (tx, orgId, customerId) =>
      countOf(
        await tx
          .update(appointments)
          .set({ customerName: ERASED_PERSONAL_FIELD })
          .where(and(eq(appointments.orgId, orgId), eq(appointments.customerId, customerId)))
          .returning({ id: appointments.id }),
      ),
  },
  {
    table: 'appointment_series',
    columns: ['customer_name'],
    run: async (tx, orgId, customerId) =>
      countOf(
        await tx
          .update(appointmentSeries)
          .set({ customerName: ERASED_PERSONAL_FIELD })
          .where(and(eq(appointmentSeries.orgId, orgId), eq(appointmentSeries.customerId, customerId)))
          .returning({ id: appointmentSeries.id }),
      ),
  },
  {
    table: 'estimates',
    /* An estimate is not a tax document: it carries no ZATCA hash and is not
     * part of the statutory record, so unlike an invoice its name copy and its
     * free-text notes are both cleared. */
    columns: ['customer_name', 'notes'],
    run: async (tx, orgId, customerId) =>
      countOf(
        await tx
          .update(estimates)
          .set({ customerName: ERASED_PERSONAL_FIELD, notes: null })
          .where(and(eq(estimates.orgId, orgId), eq(estimates.customerId, customerId)))
          .returning({ id: estimates.id }),
      ),
  },
  {
    table: 'declined_jobs',
    /* The follow-up notes are about the person, not about the work: they are
     * why this customer said no and what was said to them afterwards. */
    columns: ['customer_name', 'reason_notes', 'follow_up_notes'],
    run: async (tx, orgId, customerId) =>
      countOf(
        await tx
          .update(declinedJobs)
          .set({ customerName: ERASED_PERSONAL_FIELD, reasonNotes: null, followUpNotes: null })
          .where(and(eq(declinedJobs.orgId, orgId), eq(declinedJobs.customerId, customerId)))
          .returning({ id: declinedJobs.id }),
      ),
  },
  {
    table: 'customer_feedback',
    columns: ['customer_name'],
    run: async (tx, orgId, customerId) =>
      countOf(
        await tx
          .update(customerFeedback)
          .set({ customerName: ERASED_PERSONAL_FIELD })
          .where(and(eq(customerFeedback.orgId, orgId), eq(customerFeedback.customerId, customerId)))
          .returning({ id: customerFeedback.id }),
      ),
  },
  {
    table: 'call_logs',
    /* A call log holds the number that was dialled, which is the personal datum
     * itself rather than a copy of one. */
    columns: ['customer_name', 'phone', 'notes'],
    run: async (tx, orgId, customerId) =>
      countOf(
        await tx
          .update(callLogs)
          .set({ customerName: ERASED_PERSONAL_FIELD, phone: ERASED_PERSONAL_FIELD, notes: null })
          .where(and(eq(callLogs.orgId, orgId), eq(callLogs.customerId, customerId)))
          .returning({ id: callLogs.id }),
      ),
  },
  {
    table: 'tow_requests',
    columns: ['contact_name', 'contact_phone', 'notes'],
    run: async (tx, orgId, customerId) =>
      countOf(
        await tx
          .update(towRequests)
          .set({
            contactName: ERASED_PERSONAL_FIELD,
            contactPhone: ERASED_PERSONAL_FIELD,
            notes: null,
          })
          .where(and(eq(towRequests.orgId, orgId), eq(towRequests.customerId, customerId)))
          .returning({ id: towRequests.id }),
      ),
  },
  {
    table: 'loaner_agreements',
    columns: ['customer_name', 'notes'],
    run: async (tx, orgId, customerId) =>
      countOf(
        await tx
          .update(loanerAgreements)
          .set({ customerName: ERASED_PERSONAL_FIELD, notes: null })
          .where(and(eq(loanerAgreements.orgId, orgId), eq(loanerAgreements.customerId, customerId)))
          .returning({ id: loanerAgreements.id }),
      ),
  },
  {
    table: 'stored_items',
    columns: ['notes'],
    run: async (tx, orgId, customerId) =>
      countOf(
        await tx
          .update(storedItems)
          .set({ notes: null })
          .where(and(eq(storedItems.orgId, orgId), eq(storedItems.customerId, customerId)))
          .returning({ id: storedItems.id }),
      ),
  },
  {
    table: 'gate_passes',
    /* `gate_passes` carries the name but not the customer id, so it is reached
     * through the job card it was raised against — which is where its copy of
     * the name came from. */
    columns: ['customer_name'],
    run: async (tx, orgId, customerId) =>
      countOf(
        await tx
          .update(gatePasses)
          .set({ customerName: ERASED_PERSONAL_FIELD })
          .where(
            and(
              eq(gatePasses.orgId, orgId),
              sql`${gatePasses.jobCardId} in (
                select j."id" from "job_cards" j
                 where j."org_id" = ${orgId} and j."customer_id" = ${customerId}
              )`,
            ),
          )
          .returning({ id: gatePasses.id }),
      ),
  },
  {
    table: 'portal_messages',
    /* Correspondence with the person. The thread is kept — that the workshop
     * and this customer exchanged messages is part of the service record — and
     * emptied of what was said. */
    columns: ['body'],
    run: async (tx, orgId, customerId) =>
      countOf(
        await tx
          .update(portalMessages)
          .set({ body: ERASED_PERSONAL_FIELD })
          .where(and(eq(portalMessages.orgId, orgId), eq(portalMessages.customerId, customerId)))
          .returning({ id: portalMessages.id }),
      ),
  },
]

/** Every table this anonymiser writes to, and the columns it writes. Exported
 *  so `tests/pdpl.test.ts` can assert the plan document and the code agree
 *  about the list rather than the two drifting apart silently. */
export const ANONYMISED_TABLES: ReadonlyArray<{ table: string; columns: readonly string[] }> =
  STEPS.map((step) => ({ table: step.table, columns: step.columns }))

/** Every table deliberately left alone, with its reason. */
export const RETAINED_TABLES = RETAINED

/** Whether this customer has already been erased. */
export async function isAnonymised(tx: Tx, orgId: string, customerId: string): Promise<boolean> {
  const [row] = await tx
    .select({ anonymisedAt: customers.anonymisedAt })
    .from(customers)
    .where(and(eq(customers.orgId, orgId), eq(customers.id, customerId)))
    .limit(1)
  return Boolean(row?.anonymisedAt)
}

/** Whether the customer exists at all, read under the caller's RLS so a
 *  foreign tenant's customer and a missing one are the same answer. */
export async function customerExists(tx: Tx, orgId: string, customerId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.orgId, orgId), eq(customers.id, customerId), isNull(customers.deletedAt)))
    .limit(1)
  return Boolean(row)
}

/** Anonymise one customer's personal fields, in the caller's transaction.
 *
 *  Runs inside the request's transaction on purpose: either every table is
 *  anonymised or none is, so a failure halfway cannot leave a customer whose
 *  name is gone from the job cards and still on the estimates. The caller
 *  stores the returned report on the request row.
 *
 *  Already-erased customers return a report with every count at zero, which is
 *  the truthful answer to "what did this run change" rather than a refusal the
 *  caller would have to special-case. */
export async function anonymiseCustomer(
  tx: Tx,
  orgId: string,
  customerId: string,
): Promise<ErasureReport> {
  const already = await isAnonymised(tx, orgId, customerId)

  const anonymised: ErasureTableOutcome[] = []
  for (const step of STEPS) {
    const rows = already ? 0 : await step.run(tx, orgId, customerId)
    anonymised.push({ table: step.table, columns: [...step.columns], rows })
  }

  return {
    subjectKind: 'customer',
    subjectId: customerId,
    anonymised,
    retained: RETAINED.map((entry) => ({ ...entry })),
    completedAt: new Date().toISOString(),
  }
}
