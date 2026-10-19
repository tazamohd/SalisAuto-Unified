/** Writers for the privacy registers (OC-03) — consent and data-subject
 *  requests. Spread into `WRITERS` so the generic router gives them RBAC,
 *  tenant RLS, audit and optimistic concurrency, and only what is specific to
 *  the registers lives here:
 *
 *  1. **Every DSR status move is checked** against the transition table in
 *     `packages/contract/src/entities/privacy.ts`. A move not listed is a 422
 *     `rule_violated`.
 *  2. **A request starts at `received`; a consent record starts at what was
 *     first captured.** Transition timestamps (`verifiedAt`, `startedAt`,
 *     `completedAt`, `rejectedAt`, and consent's `grantedAt`/`withdrawnAt`) are
 *     derived from the move, never posted.
 *  3. **The subject is verified against this tenant.** A `customerId` on either
 *     register must resolve to one of the caller's own customers under RLS, or
 *     the write is refused — a consent or an erasure cannot be recorded against
 *     a stranger's id.
 *  4. **Erasure is the one side effect.** When a request of type `erasure`
 *     reaches `completed`, the matched customer's personal data that no
 *     exemption keeps is anonymised in this same transaction (see
 *     `anonymiseSubject`), and the exempt classes it left whole are recorded on
 *     the request. The operation is idempotent: the overwrites are
 *     deterministic, so running it again lands the same bytes.
 */
import { and, eq, isNotNull, isNull, sql } from 'drizzle-orm'
import {
  DATA_SUBJECT_REQUEST_TRANSITIONS,
  ERASURE_EXEMPT_DATA_CLASSES,
  consentRecordCreate,
  consentRecordUpdate,
  dataSubjectRequestCreate,
  dataSubjectRequestUpdate,
  transitionAllowed,
} from '@salis/contract'
import { randomCode } from './compliance-writers'
import { customers, vehicles } from './db/schema'
import type { Tx } from './db/tenant'
import { notFound, ruleViolated } from './http/errors'
import type { Writer } from './writers'

/** The status a patch moves to, or `null` when it does not move one. */
function movingTo(input: Record<string, unknown>, existing: Record<string, unknown> | null): string | null {
  if (!existing || !('status' in input) || input.status === undefined) return null
  return input.status === existing.status ? null : String(input.status)
}

/** A value from the patch if it carries one, else from the stored row. */
function merged<T = unknown>(
  key: string,
  input: Record<string, unknown>,
  existing: Record<string, unknown> | null,
): T | null {
  if (key in input && input[key] !== undefined) return input[key] as T
  return (existing?.[key] as T | undefined) ?? null
}

function hasText(value: unknown): boolean {
  return typeof value === 'string' && value.trim().length > 0
}

/** Resolves a `customerId` to one of this tenant's live customers, under the
 *  caller's own RLS context, or refuses. Returns the id so callers can store a
 *  value they have proven belongs here. */
async function requireOwnCustomer(tx: Tx, customerId: string): Promise<string> {
  const [row] = await tx
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.id, customerId), isNull(customers.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Customer')
  return row.id
}

/** The exempt classes an erasure preserves, in the shape the row stores and the
 *  screen reads. Carries no period — the period is the organization's setting
 *  (V5-04), confirmed with counsel. */
const EXEMPTIONS_APPLIED = ERASURE_EXEMPT_DATA_CLASSES.map((e) => ({
  dataClass: e.dataClass,
  basis: e.basis,
  note: e.note,
}))

/** Anonymises the subject's personal data that no exemption keeps, in the
 *  caller's transaction. Idempotent in the strict sense: a row already
 *  anonymised is matched by none of the predicates below, so a second run
 *  touches nothing, bumps no version and writes no audit — it returns 0.
 *  Exempt records (invoices, payments, the ZATCA chain, the ledger, the audit
 *  trail) are never touched here; they are listed on the request instead.
 *  Returns the number of rows this call actually rewrote.
 *
 *  Exported so a test can drive it directly and prove the property. */
export async function anonymiseSubject(tx: Tx, customerId: string): Promise<number> {
  const id = customerId.toLowerCase()
  /* The id can never be dialled and `.invalid` can never receive mail; the
   * phone is unique per org, so the id (itself unique) keeps it unique. The
   * sentinel email is also the guard — a row already carrying it is erased, so
   * the predicate skips it and the operation is a true no-op on repeat. */
  const sentinelEmail = `erased+${id}@erased.invalid`
  const erasedCustomer = await tx
    .update(customers)
    .set({ name: 'Erased subject', phone: id, email: sentinelEmail, notes: null })
    .where(
      and(
        eq(customers.id, customerId),
        isNull(customers.deletedAt),
        /* `IS DISTINCT FROM` so a NULL email (a customer who never gave one) is
         * still distinct from the sentinel and gets erased; only the sentinel
         * itself is skipped. */
        sql`${customers.email} is distinct from ${sentinelEmail}`,
      ),
    )
    .returning({ id: customers.id })

  /* The owner name carried on the subject's vehicles — the plate and VIN
   * identify the car, not the person, and stay. A vehicle whose owner name is
   * already cleared is left alone. */
  const erasedVehicles = await tx
    .update(vehicles)
    .set({ ownerName: null })
    .where(
      and(
        eq(vehicles.customerId, customerId),
        isNull(vehicles.deletedAt),
        isNotNull(vehicles.ownerName),
      ),
    )
    .returning({ id: vehicles.id })

  return erasedCustomer.length + erasedVehicles.length
}

export const PRIVACY_WRITERS: Readonly<Record<string, Writer>> = {
  /* Consent: one standing per (subject, purpose). A create captures the first
   * decision; an update flips it. `grantedAt`/`withdrawnAt` are stamped from
   * the flip, and the audit log is the history of the flips. */
  consentRecords: {
    create: consentRecordCreate,
    update: consentRecordUpdate,
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing) {
        value.customerId = await requireOwnCustomer(ctx.tx, String(value.customerId))
        const now = new Date()
        value.grantedAt = value.granted === true ? now : null
        value.withdrawnAt = value.granted === false ? now : null
        return value
      }
      /* Subject and purpose are fixed by the schema's omission of them from the
       * update; only the standing and its evidence move. */
      if ('granted' in value && value.granted !== undefined && value.granted !== existing.granted) {
        const now = new Date()
        if (value.granted === true) {
          value.grantedAt = now
          value.withdrawnAt = null
        } else {
          value.withdrawnAt = now
        }
      }
      return value
    },
  },

  /* Data-subject requests. Received, identity verified, worked, finished —
   * fulfilled or refused with a reason. Erasure is the one move with a side
   * effect, and it needs a matched customer to act on. */
  dataSubjectRequests: {
    create: dataSubjectRequestCreate,
    update: dataSubjectRequestUpdate,
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if ('customerId' in value && value.customerId != null && value.customerId !== '') {
        value.customerId = await requireOwnCustomer(ctx.tx, String(value.customerId))
      }
      value.handledBy = ctx.principal.userId

      if (!existing) {
        value.code = randomCode('DSR')
        value.status = 'received'
        return value
      }

      const to = movingTo(value, existing)
      if (!to) return value

      checkTransition(existing.status as string, to, 'data-subject request')
      const now = new Date()
      if (to === 'verifying') value.verifiedAt = now
      if (to === 'in_progress') value.startedAt = now
      if (to === 'rejected') {
        if (!hasText(merged('rejectionReason', value, existing))) {
          throw ruleViolated('Record why the request is refused before rejecting it.', 'rejectionReason')
        }
        value.rejectedAt = now
      }
      if (to === 'completed') {
        value.completedAt = now
        if (existing.requestType === 'erasure') {
          const customerId = merged<string>('customerId', value, existing)
          if (!customerId) {
            throw ruleViolated('Match the request to a customer before completing an erasure.', 'customerId')
          }
          value.recordsAffected = await anonymiseSubject(ctx.tx, customerId)
          value.exemptionsApplied = EXEMPTIONS_APPLIED
        }
      }
      return value
    },
  },
}

/** Refuses a status move the DSR table does not list. */
function checkTransition(from: string, to: string, what: string): void {
  if (!(to in DATA_SUBJECT_REQUEST_TRANSITIONS)) {
    throw ruleViolated(`"${to}" is not a ${what} status.`, 'status')
  }
  if (!transitionAllowed(DATA_SUBJECT_REQUEST_TRANSITIONS, from as never, to as never)) {
    throw ruleViolated(`A ${what} that is ${from} cannot move to ${to}.`, 'status')
  }
}
