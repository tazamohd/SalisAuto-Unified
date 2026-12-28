/** Audit log: the one query behind the org-wide audit trail feed and its CSV
 *  export — a flat, most-recent-first read of `audit_log` with the actor's
 *  name joined in, narrowed by category and a search term.
 *
 *  Each function takes the caller's `tx` — opened by `withTenant()`, so row
 *  level security already limits it to the caller's organization — and
 *  returns rows.
 */
import { and, desc, eq, ilike, isNotNull, isNull, ne, or, sql, type SQL } from 'drizzle-orm'
import {
  AUDIT_PASSWORD_RESET_PHRASE,
  AUDIT_SESSION_PHRASES,
  AUDIT_SYSTEM_ACTOR,
  AUDIT_VERBS,
  type AuditPhrase,
} from '@salis/contract'
import { auditLog, users } from '../../db/schema'
import type { Tx } from '../../db/tenant'

/** Escapes `%`/`_`, and the backslash that escapes them, the way `query.ts`'s `?q=` search does, so a search term
 *  containing them matches literally rather than as a wildcard. */
function likeTerm(q: string): string {
  return `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`
}

/** `case <action> when 'create' then 'created' … end`, or null for an action
 *  the table has no words for. */
function phraseCase(phrases: Readonly<Record<string, AuditPhrase>>, language: keyof AuditPhrase): SQL {
  const whens = Object.entries(phrases).map(
    ([action, phrase]) => sql`when ${action}::text then ${phrase[language]}::text`,
  )
  return sql`case ${auditLog.action} ${sql.join(whens, sql` `)} end`
}

/** The line the screen shows for an entry: who, then `auditSentence` of the
 *  contract, written in SQL from the same tables so a search finds the words
 *  that are read on the screen. */
function shownLine(language: keyof AuditPhrase): SQL {
  const plain = sql`coalesce(${phraseCase(AUDIT_VERBS, language)}, ${auditLog.action}) || ' ' || replace(${auditLog.entity}, '_', ' ')`
  return sql`coalesce(${users.name}, ${AUDIT_SYSTEM_ACTOR[language]}::text) || ' ' || case ${auditLog.entity}
    when 'password_reset' then ${AUDIT_PASSWORD_RESET_PHRASE[language]}::text
    when 'session' then coalesce(${phraseCase(AUDIT_SESSION_PHRASES, language)}, ${plain})
    else ${plain} end`
}

/** Mirrors `categoryOf` (in the service) as a SQL predicate, so the same three
 *  buckets that function assigns in JS are what `?category=` narrows to in
 *  the query — filtering by a fourth, independently-drifting notion of "auth"
 *  would be a bug waiting to surface as "this row is missing from its own
 *  category". */
function categoryCondition(category: string | undefined): SQL | undefined {
  const notAuth = and(ne(auditLog.entity, 'session'), ne(auditLog.entity, 'password_reset'))
  switch (category) {
    case 'auth':
      return or(eq(auditLog.entity, 'session'), eq(auditLog.entity, 'password_reset'))
    case 'data':
      return and(notAuth, eq(auditLog.source, 'api'), isNotNull(auditLog.actorId))
    case 'system':
      return and(notAuth, or(ne(auditLog.source, 'api'), isNull(auditLog.actorId)))
    default:
      return undefined
  }
}

/** Every row but the routine session renewals.
 *
 *  A signed-in browser renews its session every few minutes and each renewal
 *  is recorded (`auth/service.ts`), so they bury everything a person did. Only
 *  that one event is matched: a refused, replayed or reused token is written
 *  as `reject` and is always listed. Rows with no `after` are kept, which is
 *  why the comparison is `is distinct from`. */
const notARoutineRenewal = or(
  ne(auditLog.entity, 'session'),
  ne(auditLog.action, 'update'),
  sql`${auditLog.after} ->> 'event' is distinct from 'refresh_rotated'`,
)

export interface AuditFilter {
  category?: string
  q?: string
  /** List the routine session renewals too. Off unless asked for. */
  sessionRenewals?: boolean
}

/** The newest `limit` audit rows matching the category and search term, with
 *  the actor's name joined in. */
export async function listAuditRows(tx: Tx, options: AuditFilter & { limit: number }) {
  const conditions: SQL[] = []

  if (!options.sessionRenewals && notARoutineRenewal) conditions.push(notARoutineRenewal)

  const categoryFilter = categoryCondition(options.category)
  if (categoryFilter) conditions.push(categoryFilter)

  if (options.q) {
    const term = likeTerm(options.q.trim().replace(/\s+/g, ' '))
    const matches = or(
      ilike(auditLog.action, term),
      ilike(auditLog.entity, term),
      ilike(auditLog.entityId, term),
      ilike(auditLog.reason, term),
      ilike(users.name, term),
      sql`${shownLine('en')} ilike ${term}`,
      sql`${shownLine('ar')} ilike ${term}`,
    )
    if (matches) conditions.push(matches)
  }

  return tx
    .select({
      id: auditLog.id,
      actorId: auditLog.actorId,
      actorName: users.name,
      actorRole: auditLog.actorRole,
      action: auditLog.action,
      entity: auditLog.entity,
      entityId: auditLog.entityId,
      reason: auditLog.reason,
      source: auditLog.source,
      ip: auditLog.ip,
      ts: auditLog.ts,
    })
    .from(auditLog)
    .leftJoin(users, eq(users.id, auditLog.actorId))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(auditLog.ts))
    .limit(options.limit)
}
