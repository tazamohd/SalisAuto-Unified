/** The ledger as an accountant touches it: manual journal entries, and the
 *  fiscal period that decides whether the ledger may still move.
 *
 *   - POST /accounting/journal-entries              post a manual entry  accounting:c
 *   - GET  /accounting/journal-entries/:id/lines    the entry's lines    accounting:v
 *   - POST /accounting/journal-entries/:id/reverse  post the mirror      accounting:a
 *   - GET  /accounting/periods                      months and their state    accounting:v
 *   - POST /accounting/periods/:period/lock         close a month        accounting:a
 *   - POST /accounting/periods/:period/unlock       reopen one           accounting:a
 *
 *  Finance F2-07. Before it, the ledger was writable only by the server to
 *  itself: `postJournalEntry` turned an invoice, a payment or a payroll run
 *  into a balanced entry, and there was no way at all to record the accrual,
 *  the correction or the opening balance that no document in this product
 *  produces. `app/src/screens/accounting/JournalEntryFormModal.tsx` has
 *  existed for months pointed at the generic collection router, which refuses
 *  the write, so the modal showed `NoWritesNotice` and did nothing.
 *
 *  ── Three decisions, each of which removes a screen ─────────────────────
 *
 *  **A manual entry is posted when it is created.** No draft. Odoo keeps one,
 *  and the cost of keeping one here is a second write path into `journal_lines`
 *  — the one thing `postJournalEntry` exists to prevent and the one thing
 *  `drizzle/0106` makes the database refuse once an entry is posted. A manual
 *  entry is one form submitted in one go; there is nothing to save half of. So
 *  there is no draft list, no "post" button, and no state in which an entry
 *  exists but does not count.
 *
 *  **A correction is a reversal.** `POST …/reverse` posts the mirror of an
 *  entry as a new entry, dated today unless asked otherwise, with
 *  `source = 'reversal'` and `source_id` = the original. That makes
 *  `journal_entries_source_uniq` (`drizzle/0048`) the database's own guarantee
 *  of one reversal per entry: a double-click is a 409, not a second mirror.
 *  Reversal is `accounting:a` rather than `:c` — undoing a posting is an
 *  authority, not a data entry.
 *
 *  **A period is open or locked.** One lock, not Odoo's two. Locking is the
 *  consequential action on these routes and it is `accounting:a`; posting is
 *  `accounting:c`, so the two can be held by different people. Reopening takes
 *  a reason and keeps it on the row, because a figure that moves after a
 *  filing is the first thing an auditor asks about.
 *
 *  **The lock is enforced in the posting gateway, not here.** `assertPeriodOpen`
 *  is called by `postJournalEntry`, so locking January also stops an invoice, a
 *  payment, a supplier bill and an expense dated in January. That is the point
 *  of closing a month, and one call site is the only way it stays true of
 *  routes written later.
 *
 *  **No impersonation guard, deliberately.** `IMPERSONATION_BLOCKED` in the
 *  contract names four acts an operator acting as a tenant user may not
 *  perform, and the line it draws is reversibility and identity, not
 *  sensitivity. Posting a supplier bill to the ledger carries no guard today
 *  (`routes/payables.ts` guards only the payment); a manual entry is the same
 *  kind of act, and its correction — a reversal — leaves both the entry and
 *  the reason in the ledger. So these routes follow the existing line rather
 *  than invent a fifth blocked category, and rely on `writeAudit`, which names
 *  the operator and the subject on every row here.
 *
 *  Lock order, for the deadlock question: journal entry (the reversal's source,
 *  FOR UPDATE) → fiscal_periods → chart_of_accounts (inside postJournalEntry)
 *  → the JE document sequence. The same direction every other posting route
 *  takes, so none of them can meet this one head-on.
 *
 *  The rules live in `modules/finance/ledger.service.ts` and the queries in
 *  `modules/finance/ledger.repository.ts`; this file is the HTTP surface.
 */
import type { FastifyInstance } from 'fastify'
import {
  fiscalPeriodKey,
  fiscalPeriodLock,
  fiscalPeriodUnlock,
  journalEntryCreate,
  journalEntryReverse,
} from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import * as ledger from '../modules/finance/ledger.service'

export interface LedgerDeps {
  db: Database
}

const MODULE = 'accounting'

function parseOr400<T>(
  schema: {
    safeParse(v: unknown): { success: true; data: T } | { success: false; error: { issues: { message: string; path: PropertyKey[] }[] } }
  },
  body: unknown,
  fallback: string,
): T {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? fallback, issue?.path.join('.') || undefined)
  }
  return parsed.data
}

export function registerLedgerRoutes(app: FastifyInstance, deps: LedgerDeps): void {
  /* ------------------------------------------------- post a manual entry */
  app.post('/accounting/journal-entries', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const input = parseOr400(journalEntryCreate, request.body, 'Invalid journal entry.')

    const body = await withTenant(deps.db, principal, (tx) =>
      ledger.postManualEntry(tx, principal, input, metaOf(request)),
    )
    reply.code(201)
    return body
  })

  /* ------------------------------------------------------ an entry's lines
   *
   * The header is already served by the generic collection router — the
   * `journalEntries` collection is read-only but readable — so this adds only
   * what that router cannot join: the lines, each with its account's name. The
   * same split `routes/payables.ts` makes for a bill and its payments, and the
   * reason the path is `/lines` rather than `/:id`: declaring a second
   * `GET /accounting/journal-entries/:id` would collide with the generic one. */
  app.get('/accounting/journal-entries/:id/lines', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) => ledger.entryLines(tx, id))
  })

  /* ----------------------------------------------------- reverse an entry */
  app.post('/accounting/journal-entries/:id/reverse', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'a')
    const input = parseOr400(journalEntryReverse, request.body, 'Invalid reversal.')
    const { id } = request.params as { id: string }

    const body = await withTenant(deps.db, principal, (tx) =>
      ledger.reverseEntry(tx, principal, id, input, metaOf(request)),
    )
    reply.code(201)
    return body
  })

  /* ---------------------------------------------------------- the periods */
  app.get('/accounting/periods', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const query = (request.query ?? {}) as { months?: string }
    const asked = Number(query.months)
    /* 1..60 months. The default of twelve is a year of close history, which is
     * what the screen shows; sixty is five years, past which the list stops
     * being a list. */
    const months = Number.isInteger(asked) && asked >= 1 && asked <= 60 ? asked : 12
    return withTenant(deps.db, principal, (tx) => ledger.periods(tx, months))
  })

  /* -------------------------------------------------------- close a month */
  app.post('/accounting/periods/:period/lock', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'a')
    const { period } = request.params as { period: string }
    const key = fiscalPeriodKey.safeParse(period)
    if (!key.success) throw badRequest(key.error.issues[0]?.message ?? 'Invalid period.', 'period')
    const input = parseOr400(fiscalPeriodLock, request.body, 'Invalid lock.')

    return withTenant(deps.db, principal, (tx) =>
      ledger.setPeriod(
        tx,
        principal,
        {
          period: key.data,
          status: 'locked',
          note: input.note ?? null,
        },
        metaOf(request),
      ),
    )
  })

  /* ------------------------------------------------------- reopen a month */
  app.post('/accounting/periods/:period/unlock', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'a')
    const { period } = request.params as { period: string }
    const key = fiscalPeriodKey.safeParse(period)
    if (!key.success) throw badRequest(key.error.issues[0]?.message ?? 'Invalid period.', 'period')
    const input = parseOr400(fiscalPeriodUnlock, request.body, 'Invalid reopening.')

    return withTenant(deps.db, principal, (tx) =>
      ledger.setPeriod(
        tx,
        principal,
        {
          period: key.data,
          status: 'open',
          reason: input.reason,
        },
        metaOf(request),
      ),
    )
  })
}
