/** The audit trail.
 *
 *  Every mutation writes one row, inside the same transaction as the change it
 *  records — so there is no state in which the change happened and the record
 *  of it did not. The table is append-only at the database level
 *  (`drizzle/0001_rls.sql`), not merely by convention.
 */
import { ulid } from 'ulid'
import { auditLog } from '../db/schema'
import type { Tx } from '../db/tenant'
import type { Principal } from '../db/tenant'
import { auditTargetOf } from './target'

export type AuditAction =
  | 'create'
  | 'update'
  | 'delete'
  | 'restore'
  | 'bulk_update'
  | 'bulk_delete'
  | 'transition'
  | 'assign'
  | 'approve'
  | 'reject'
  | 'decline'
  | 'post'
  /** A payroll run's lines written from the roster: the run was drafted. */
  | 'draft'
  | 'issue'
  | 'cancel'
  | 'pay'
  | 'movement'
  | 'receive'
  | 'reserve'
  | 'release'
  | 'command'
  /** Bulk egress: the whole scoped set of a collection left as a file. Not a
   *  mutation, and audited all the same — it is the disclosure the export grant
   *  (`x`) exists to control, and the log is where "who took the customer list"
   *  is answered (DF-006). */
  | 'export'
  /** One auto-reorder evaluation run (BLK-013 wave 2): what it looked at and
   *  which draft requisitions it created, as one row for the set. */
  | 'evaluate'
  /** A platform principal (`superadmin`) reading tenant data through an
   *  ordinary tenant endpoint (DEF-010). Tenant reads are not audited — RLS
   *  confines them to the reader's own org — but a platform read crosses the
   *  one boundary the rest of the system exists to keep, so each organization
   *  whose rows it returned gets a record of it. See `platform-reads.ts`. */
  | 'read'
  /** A job card that stayed at one stage past the garage's threshold was
   *  flagged to managers (`jobs/stuck-jobs.ts`). Once per stay. */
  | 'escalate'
  /** A manager moved a job card past an incomplete check-in or inspection
   *  (`jobTransitionBody.exception`). Beside the `transition` row, with its own
   *  reason, so every waived gate can be searched for. */
  | 'override'
  | 'seed'
  /** One bulk import (BLK-013 wave 2, pack AH): the batch as one row, beside
   *  the per-record `create` rows it made (each with `source: 'import'`). */
  | 'import'
  /** The mirror of a posted journal entry, logged against the original
   *  (finance F2-07). `delete` would be wrong: nothing was removed, and the
   *  original is append-only in the database. */
  | 'reverse'
  /** An accounting month closed, and one reopened (finance F2-07). The
   *  reopening carries its reason, because a figure that moves after a filing
   *  is the first thing an auditor asks about. */
  | 'lock'
  | 'unlock'
  /** A fiscal year closed (finance F2-08). Its own action rather than a
   *  `create` on the register row, because the close is the one posting the
   *  month lock lets into a locked month: the row names the exemption it used,
   *  and that is a thing to be able to search the log for. */
  | 'close'

export interface AuditInput {
  actor: Principal
  action: AuditAction
  entity: string
  entityId: string | null
  before?: unknown
  after?: unknown
  reason?: string | null
  source?: 'api' | 'seed' | 'job' | 'import'
  requestId?: string
  ip?: string
  userAgent?: string
  /** The organization (and branch) the act belongs to, when the caller knows
   *  it. Honoured only for a platform actor — see `target.ts`; a tenant actor's
   *  row always goes to its own org, and RLS would refuse anything else. */
  orgId?: string
  branchId?: string | null
}

/** Values that must never be copied into an audit payload. The log is read by
 *  support staff; a password hash or a token in it is a credential leak with a
 *  long retention period. */
const REDACTED_KEYS = new Set([
  'password',
  'passwordHash',
  'password_hash',
  'refreshToken',
  'refreshTokenHash',
  'refresh_token_hash',
  'accessToken',
  'token',
  'codeHash',
  'pickupCodeHash',
  'pickup_code_hash',
  'code_hash',
  'secret',
  'otp',
])

export function scrub(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(scrub)
  /* A Date has no own entries, so the object branch would store `{}`. */
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString()
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      out[key] = REDACTED_KEYS.has(key) ? '[redacted]' : scrub(item)
    }
    return out
  }
  return value
}

/** Writes one audit row.
 *
 *  For a platform actor the row is filed under the organization that owns the
 *  record, not the actor's home org (DEF-010, `target.ts`), so the tenant whose
 *  data was touched has the record and the home org's log does not gain a row
 *  about someone else's customer. */
export async function writeAudit(tx: Tx, input: AuditInput): Promise<void> {
  const target = await auditTargetOf(tx, input)
  await tx.insert(auditLog).values({
    id: ulid(),
    orgId: target.orgId,
    branchId: target.branchId,
    actorId: input.actor.userId,
    actorRole: input.actor.role,
    action: input.action,
    entity: input.entity,
    entityId: input.entityId,
    before: input.before === undefined ? null : scrub(input.before),
    after: input.after === undefined ? null : scrub(input.after),
    reason: input.reason ?? null,
    source: input.source ?? 'api',
    requestId: input.requestId ?? null,
    ip: input.ip ?? null,
    userAgent: input.userAgent ?? null,
    /* OC-07. `actorId` above stays what it has always been — the identity the
     * act was performed as — and these three are the other half: who was
     * actually at the keyboard, and under which authorisation. Null on every
     * row written outside an impersonation, which is every row the system
     * wrote before this feature existed, so no existing query changes meaning
     * and `impersonator_id IS NOT NULL` is exactly the set of acts support
     * took wearing somebody else's identity.
     *
     * Read off the principal, which reads it off the signed token
     * (`security/principal.ts`), so a handler cannot forget to pass it and a
     * caller cannot assert it. That is the reason this is not an `AuditInput`
     * field: an optional field is a field a route can omit, and a route that
     * omitted this one would write a row claiming the subject acted alone. */
    impersonatorId: input.actor.impersonation?.actorUserId ?? null,
    impersonatorRole: input.actor.impersonation?.actorRole ?? null,
    impersonationId: input.actor.impersonation?.id ?? null,
  })
}
