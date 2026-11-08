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
  | 'seed'
  /** One bulk import (BLK-013 wave 2, pack AH): the batch as one row, beside
   *  the per-record `create` rows it made (each with `source: 'import'`). */
  | 'import'
  /** A posted journal entry mirrored by a new reversing entry (Phase 1 of
   *  docs/plans/FINANCE_ODOO_PARITY_PLAN.md). Recorded against the ORIGINAL
   *  entry, naming the reversal's code and the reason, because "was this
   *  entry undone, and why" is a question asked of the original. The
   *  reversing entry gets its own `create` row. Not `cancel`: nothing about
   *  the original changed — a posted entry is immutable (`drizzle/0106`) — and
   *  an audit trail that said otherwise would be describing a write the
   *  database refuses. */
  | 'reverse'
  /** An accounting period closed, and reopened (`drizzle/0151`). Two actions
   *  rather than one `transition`, because the question an auditor asks is
   *  "when was this month reopened, and by whom", and that has to be
   *  answerable by filtering the log on one action. */
  | 'lock'
  | 'unlock'
  /** A fiscal year closed to retained earnings (Phase 4A,
   *  `drizzle/0156`). Recorded against the `year_end_closes` row, naming the
   *  close's figures, the months it required locked and the lock exemption it
   *  used — the one posting this product allows into a locked month, so the
   *  audit log is where "who put an entry in a closed year" is answered.
   *  Not `lock`: a close is not another period lock, it is the posting that
   *  the locks made possible, and an auditor filtering for one does not want
   *  the other. */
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
  'code_hash',
  'secret',
  'otp',
])

export function scrub(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(scrub)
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
