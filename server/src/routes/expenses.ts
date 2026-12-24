/** Expenses: recorded, then approved, then paid — and posted to the general
 *  ledger at the two moves that have ledger consequences.
 *
 *  Why a bespoke route. The `expenses` collection is **read-only** through the
 *  generic router (the registry carries no `writable: true` for it, and
 *  writers.ts has no writer), so before FI11 nothing recorded an expense at
 *  all: the only rows were the seeded ones, and nothing that happened to an
 *  expense reached the ledger. The collection stays read-only on purpose:
 *  making it generically writable would let a client PATCH `status` straight
 *  to `paid`, which moves the status without the posting that must go with
 *  it. A lifecycle that has ledger consequences is a named action, modelled on
 *  `routes/insurance-claims.ts`:
 *
 *   - record  — POST /accounting/expenses                → pending
 *   - approve — POST /accounting/expenses/:id/approve  pending  → approved
 *   - pay     — POST /accounting/expenses/:id/pay      approved → paid
 *
 *  Recording posts nothing. Nothing is recognised before approval — that is
 *  what the approval's segregation of duties is for — so a create that posted
 *  would anticipate the approval, post twice, and let whoever records an
 *  expense reach the ledger. The row gets its code (EXP-NNNN) and its audit
 *  entry; the ledger work stays with approve and pay, each through the same
 *  `postOnce` as before. (Rejecting is not built. A reject, when it is, posts
 *  nothing either.)
 *
 *  The postings, each in the transaction that moves the status and after its
 *  version-checked update, so a failed posting rolls the transition back:
 *
 *   - approve: Dr 6000 Operating Expenses / Cr 2000 Accounts Payable
 *   - pay:     Dr 2000 Accounts Payable   / Cr 1000 Cash & Bank
 *
 *  Decisions, each recorded as a known gap in
 *  `docs/21_DOMAIN_DOCUMENTATION/CHART_OF_ACCOUNTS_MAPPING.md`:
 *
 *   - Every category posts to 6000. An expense has no account column, and a
 *     free-text category ("Salaries") is too ambiguous to route to 6100, which
 *     payroll owns. Per-category accounts need an account on the expense.
 *   - Approval credits 2000 AP, not cash: an expense carries a vendor, and
 *     recording a vendor's bill and paying it are two events — the same
 *     split goods receipts already use.
 *   - No input-VAT line. An expense carries one gross figure and no VAT, as
 *     the VAT return already assumes (`routes/finance-reports.ts`).
 *   - A SAR 0 expense posts nothing (`postOnce`); the contract refuses one at
 *     the create.
 *
 *  Permissions. Recording is `expenses:c`. Approval is `expenses:a` (the
 *  accountant and the owner), checked against the role's SAR ceiling on the
 *  expense amount, then segregation of duties against whoever recorded it —
 *  the same order as claims and estimates. Paying is `expenses:e`, which
 *  only the accountant holds: the owner's `vax` on expenses authorises, it
 *  does not operate.
 *
 *  The module is `expenses` and not `accounting`: the expense lifecycle is not
 *  ledger authority, and gating it on `accounting` conflated "may record what
 *  the workshop spends" with "may post journal entries, open supplier bills
 *  and register payments". Every role's grant here is the one it holds on
 *  `accounting`, cell for cell, so nothing moves except the owner's, which
 *  gains `c` — the owner records an expense and nothing more.
 *
 *  The rules (the status moves, the postings, the approval ceiling and
 *  segregation of duties) live in `modules/expenses/expenses.service.ts` and
 *  the queries in `expenses.repository.ts`; this file is HTTP only.
 */
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { IDEMPOTENCY_HEADER, expenseCreate, idempotencyKey as idempotencyKeySchema } from '@salis/contract'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, issueField } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { findReplay, hashBody, recordResult } from '../http/idempotency'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import { assertNotImpersonating } from '../security/impersonation'
import { presentRow, type RouteDeps } from './collections'
import * as expenses from '../modules/expenses/expenses.service'

/** The permission module the four expense routes are gated on.
 *
 *  `expenses`, its own module, and not `accounting`: recording an operating
 *  expense is not ledger authority. Every role's grant on `expenses` is the
 *  one it holds on `accounting`, cell for cell, except the owner's, which
 *  gains `c` — the owner records an expense and nothing more (the owner's
 *  decision of 17 December). */
const EXPENSE_MODULE = 'expenses'

function def() {
  const found = collectionByKey('expenses')
  if (!found) throw new Error('collection "expenses" is not registered')
  return found
}

function parseOr400<T>(schema: { safeParse(v: unknown): { success: true; data: T } | { success: false; error: { issues: { code?: string; message: string; path: PropertyKey[]; keys?: PropertyKey[] }[] } } }, body: unknown, fallback: string): T {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? fallback, issueField(issue))
  }
  return parsed.data
}

/** The validated `Idempotency-Key`, or undefined when none was sent. Same
 *  rules as the private helper `routes/payables.ts` carries (which this
 *  module does not reach into): anything but one non-empty string is missing,
 *  and a malformed one is refused with `field: 'Idempotency-Key'`. Recording
 *  an expense moves no money, so the key is offered rather than required. */
function idempotencyKeyOf(request: FastifyRequest): string | undefined {
  const raw = request.headers[IDEMPOTENCY_HEADER]
  const key = typeof raw === 'string' && raw.length > 0 ? raw : undefined
  if (key === undefined) return undefined
  const parsed = idempotencyKeySchema.safeParse(key)
  if (!parsed.success) throw badRequest('Idempotency-Key must be 8–128 characters.', 'Idempotency-Key')
  return parsed.data
}

/** Runs `fn` once per key: a replay returns the stored response, and the same
 *  key with a different body is a 409 (the body is hashed too). With no key
 *  `fn` simply runs. Same contract as `routes/payables.ts`. */
async function once<T>(
  tx: Tx,
  request: FastifyRequest,
  args: { principal: Principal; endpoint: string; status: number; key: string | undefined },
  fn: () => Promise<T>,
): Promise<{ status: number; body: unknown }> {
  if (!args.key) return { status: args.status, body: await fn() }
  const requestHash = hashBody({ params: request.params ?? null, body: request.body ?? null })
  const replay = await findReplay(tx, {
    orgId: args.principal.orgId,
    key: args.key,
    endpoint: args.endpoint,
    requestHash,
  })
  if (replay) return replay
  const body = await fn()
  await recordResult(tx, {
    orgId: args.principal.orgId,
    key: args.key,
    endpoint: args.endpoint,
    requestHash,
    status: args.status,
    body,
  })
  return { status: args.status, body }
}

export function registerExpenseRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* --------------------------------------------------------- record one */

  /** `POST /accounting/expenses` — records an expense, `pending` (FI11).
   *
   *  The contract validates the body (`expenseCreate`: the day, a category, an
   *  optional vendor and a positive whole number of halalas; a status, a VAT
   *  or any unknown field is a 400 naming it). Nothing is posted: see the top
   *  of this file. With an `Idempotency-Key` a retry returns the first
   *  response instead of a second expense; without one a double submission
   *  records two visible pending rows, which an approver sees, and no money
   *  has moved. */
  app.post('/accounting/expenses', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, EXPENSE_MODULE, 'c')
    const input = parseOr400(expenseCreate, request.body, 'Invalid expense.')
    const key = idempotencyKeyOf(request)

    const result = await withTenant(deps.db, principal, async (tx) =>
      once(tx, request, { principal, endpoint: 'POST /accounting/expenses', status: 201, key }, async () =>
        presentRow(
          def(),
          principal,
          (await expenses.createExpense(tx, principal, input, metaOf(request))) as Record<string, unknown>,
        ),
      ),
    )
    reply.code(result.status)
    return result.body
  })
  /* ------------------------------------------------------- whole-scope counts */

  /** `GET /accounting/expenses/summary`
   *
   *  The status totals for the Expenses Management board (F-165), counted in
   *  SQL over every expense the caller's tenant holds — never from a page of
   *  rows. Counts only; the money stays on each row. Categories are the
   *  free-text category, with the empty category reported as an empty string. */
  app.get('/accounting/expenses/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, EXPENSE_MODULE, 'v')
    return withTenant(deps.db, principal, (tx) => expenses.expenseStatusSummary(tx, principal))
  })

  /* ------------------------------------------------------ approve an expense */
  app.post('/accounting/expenses/:id/approve', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, EXPENSE_MODULE, 'a')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const after = await expenses.approveExpense(tx, principal, id, metaOf(request))
      return presentRow(def(), principal, after as Record<string, unknown>)
    })
  })

  /* ---------------------------------------------------------- pay an expense */
  app.post('/accounting/expenses/:id/pay', async (request) => {
    const principal = principalOf(request)
    /* OC-07, and *before* the grant check: paying an expense moves money
     * outward, and the rule is that an impersonated session cannot do it —
     * not "cannot do it if its role could have". Checked first, every money
     * route in this change answers the same way whatever the subject's
     * grants, which is also what makes the refusal testable. Gated on the
     * expense module's `e` rather than `payments:c`, which is why the first
     * pass's sweep of `payments:c` call sites missed it entirely. Reviewer
     * finding on #154. */
    assertNotImpersonating(principal, 'payments')
    requirePermission(principal, EXPENSE_MODULE, 'e')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const after = await expenses.payExpense(tx, principal, id, metaOf(request))
      return presentRow(def(), principal, after as Record<string, unknown>)
    })
  })
}
