/** `GET` and `POST /accounting/opening-balances` — opening a pilot's books.
 *
 *  The two halves of one thing, which is why they share a file and a URL:
 *
 *  - **`GET`** answers whether this tenant can post at all (does the base chart
 *    exist?), what its opening entry said (if one was posted), and the trial
 *    balance that follows from the chart's own balances. That last figure is the
 *    one an operator reconciles their worksheet against: `differenceHalalas`
 *    zero means the two sides of the chart are equal.
 *  - **`POST`** provisions the base chart if it is missing, then posts **one**
 *    balanced opening journal entry through `postJournalEntry` — the same
 *    function every invoice, payment and goods receipt posts through, so the
 *    balance rule, the account-existence rule, the append-only rule on a posted
 *    entry and the header totals all apply unchanged.
 *
 *  **Why a bespoke route instead of the generic collection router.**
 *  `accounting/journal-entries` is read-only there: a create that took one column
 *  at a time could leave a header whose lines do not exist, and
 *  `journal_lines_balanced` (`drizzle/0031`) would abort the transaction at
 *  COMMIT with a database error rather than a sentence. Opening balances are the
 *  one manual entry a pilot needs, so they get a body shape that is the whole
 *  entry (`packages/contract/src/entities/opening-balance.ts`).
 *
 *  **One opening entry per tenant, ever.** Checked here and guaranteed by
 *  `journal_entries_opening_balance_uniq` (`drizzle/0139`): a second opening
 *  entry would double every balance it names and there is no screen that could
 *  tell the two apart afterwards. A later correction is a normal journal entry
 *  (or a reversing one), not a second opening.
 *
 *  **Who.** `accounting:c` — the create grant the module already carries — plus
 *  `admin:c`, because opening the books is an administrative act for the
 *  organization rather than a bookkeeping entry in a period: today that is the
 *  owner, who is the person a pilot workshop's books belong to. The `GET` needs
 *  only `accounting:v`. No cell of the RBAC matrix moves.
 *
 *  **What it deliberately does not do.** It does not invent a value for any
 *  account the caller left out: opening stock is a quantity (`parts.opening_stock`
 *  through the importer), and an inventory balance the operator did not state
 *  stays zero until they state it. It does not post a second entry to `3000` for
 *  a difference the caller's figures leave; a set of balances that does not add up
 *  is refused by the contract before this route runs. And it does not call
 *  ZATCA, a bank or any other provider: an opening balance is a bookkeeping fact,
 *  not a filing.
 */
import { and, asc, eq, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { openingBalanceRequest, type OpeningBalanceState } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { postJournalEntry } from '../accounting/posting'
import { ensureBaseChart } from '../accounting/chart'
import { chartOfAccounts, journalEntries, journalLines } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest, conflict } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'

/** The `source` every opening entry carries. Named here once: the unique index
 *  in `drizzle/0139`, this route, the reconciliation script and the runbook all
 *  key on the same string, and a typo in one of them would be a second opening
 *  entry nobody notices. */
export const OPENING_BALANCE_SOURCE = 'opening_balance'
/** The journal the opening entry is posted in, by code. */
export const OPENING_BALANCE_JOURNAL = 'MISC'

const DEBIT_NORMAL = new Set(['Assets', 'Expense'])

interface AccountRow {
  code: string
  name: string
  type: string
  balanceHalalas: number
}

async function readChart(tx: Tx, orgId: string): Promise<AccountRow[]> {
  return tx
    .select({
      code: chartOfAccounts.code,
      name: chartOfAccounts.name,
      type: chartOfAccounts.type,
      balanceHalalas: chartOfAccounts.balanceHalalas,
    })
    .from(chartOfAccounts)
    .where(and(eq(chartOfAccounts.orgId, orgId), isNull(chartOfAccounts.deletedAt)))
    .orderBy(asc(chartOfAccounts.code))
}

/** The state both verbs answer with. `balances` is the chart, `trialBalance` is
 *  the same rows placed on their natural side — computed here rather than by a
 *  second SQL statement so the two cannot disagree. */
async function readState(tx: Tx, orgId: string): Promise<OpeningBalanceState> {
  const accounts = await readChart(tx, orgId)
  const [entry] = await tx
    .select()
    .from(journalEntries)
    .where(
      and(
        eq(journalEntries.orgId, orgId),
        eq(journalEntries.source, OPENING_BALANCE_SOURCE),
        isNull(journalEntries.deletedAt),
      ),
    )
    .limit(1)

  let entryView: OpeningBalanceState['entry'] = null
  if (entry) {
    const lines = await tx
      .select({
        accountCode: journalLines.accountCode,
        debitHalalas: journalLines.debitHalalas,
        creditHalalas: journalLines.creditHalalas,
        narration: journalLines.narration,
        accountName: chartOfAccounts.name,
        accountType: chartOfAccounts.type,
      })
      .from(journalLines)
      .leftJoin(chartOfAccounts, eq(chartOfAccounts.id, journalLines.accountId))
      .where(and(eq(journalLines.orgId, orgId), eq(journalLines.journalEntryId, entry.id)))
      .orderBy(asc(journalLines.sort))

    entryView = {
      id: entry.id,
      code: entry.code,
      entryDate: entry.entryDate,
      ref: entry.ref,
      narration: entry.narration,
      totalDebitHalalas: entry.debitHalalas,
      totalCreditHalalas: entry.creditHalalas,
      lines: lines.map((line) => ({
        accountCode: line.accountCode,
        accountName: line.accountName ?? '',
        accountType: line.accountType ?? '',
        debitHalalas: line.debitHalalas,
        creditHalalas: line.creditHalalas,
        narration: line.narration,
      })),
    }
  }

  let debit = 0
  let credit = 0
  for (const account of accounts) {
    if (DEBIT_NORMAL.has(account.type)) debit += account.balanceHalalas
    else credit += account.balanceHalalas
  }

  return {
    chartProvisioned: accounts.length > 0,
    chartAccounts: accounts.length,
    posted: entry !== undefined,
    entry: entryView,
    balances: accounts.map((account) => ({
      accountCode: account.code,
      accountName: account.name,
      accountType: account.type,
      balanceHalalas: account.balanceHalalas,
    })),
    trialBalance: {
      debitHalalas: debit,
      creditHalalas: credit,
      differenceHalalas: debit - credit,
    },
  }
}

export function registerOpeningBalanceRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/accounting/opening-balances', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'accounting', 'v')
    return withTenant(deps.db, principal, (tx) => readState(tx, principal.orgId))
  })

  app.post('/accounting/opening-balances', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'accounting', 'c')
    /* The same double gate the CSV importer uses: a bookkeeping create grant is
     * not enough to open an organization's books. */
    requirePermission(principal, 'admin', 'c')

    const parsed = openingBalanceRequest.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid opening entry.', issue?.path.join('.'))
    }
    const body = parsed.data

    const state = await withTenant(deps.db, principal, async (tx) => {
      /* A fresh tenant has no chart at all, and `postJournalEntry` refuses an
       * entry naming an account that is not there. Provisioning first means the
       * operator's first finance action is the one that opens the books rather
       * than one that has to be preceded by a hidden seed. */
      const created = await ensureBaseChart(tx, principal)

      /* Checked under the same transaction as the insert. Two concurrent
       * requests serialise on this read and `journal_entries_opening_balance_uniq`
       * refuses the loser even if both read "none" — belt and brace, the same
       * shape `alreadyPosted` gives every other posting. */
      const [existing] = await tx
        .select({ id: journalEntries.id, code: journalEntries.code })
        .from(journalEntries)
        .where(
          and(
            eq(journalEntries.orgId, principal.orgId),
            eq(journalEntries.source, OPENING_BALANCE_SOURCE),
            isNull(journalEntries.deletedAt),
          ),
        )
        .limit(1)
      if (existing) {
        throw conflict(
          `The books are already open: entry ${existing.code} carries this tenant's opening balances. A correction is a new journal entry, not a second opening.`,
        )
      }

      const entryId = await postJournalEntry(tx, principal, {
        entryDate: body.entryDate,
        ref: body.ref ?? null,
        narration: body.narration,
        /* The general journal: an opening entry is neither a sale, a purchase
         * nor a bank movement, and `MISC` is where every other non-document
         * posting already goes (`STOCK_POSTING_JOURNAL`). */
        journal: OPENING_BALANCE_JOURNAL,
        source: OPENING_BALANCE_SOURCE,
        /* Not the request: a retried request cannot post twice, but neither can
         * a replayed one whose body was edited, because there is only ever one
         * opening entry per tenant. */
        sourceId: ulid(),
        lines: body.lines.map((line) => ({
          accountCode: line.accountCode,
          debitHalalas: line.debitHalalas,
          creditHalalas: line.creditHalalas,
          narration: line.narration ?? null,
        })),
      })

      const total = body.lines.reduce((sum, line) => sum + line.debitHalalas, 0)

      /* One audit row for the entry, and one for the chart when this request
       * created it. The chart row records *which* codes appeared, because
       * "provisioned the base chart" is a claim a reviewer should be able to
       * check against the account list rather than trust. */
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'journal_entry',
        entityId: entryId,
        after: {
          source: OPENING_BALANCE_SOURCE,
          entryDate: body.entryDate,
          ref: body.ref ?? null,
          lines: body.lines.length,
          totalHalalas: total,
        },
        reason: 'opening balances',
        ...metaOf(request),
      })
      if (created.length > 0) {
        await writeAudit(tx, {
          actor: principal,
          action: 'create',
          entity: 'chart_of_accounts',
          entityId: principal.orgId,
          after: { event: 'base_chart_provisioned', accounts: created },
          ...metaOf(request),
        })
      }

      return readState(tx, principal.orgId)
    })

    reply.code(201)
    return state
  })
}
