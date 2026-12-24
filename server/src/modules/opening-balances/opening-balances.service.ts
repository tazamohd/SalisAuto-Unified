/** Opening balances: reading the state of a tenant's books and opening them
 *  with one balanced journal entry.
 *
 *  The entry is posted through `postJournalEntry`, so the balance rule, the
 *  account-existence rule and the append-only rule apply unchanged. Queries
 *  live in `opening-balances.repository.ts`; the grants (`accounting:v`, and
 *  `accounting:c` plus `admin:c` to post) are checked by the route. Why this is
 *  a bespoke route and why there is only ever one opening entry is written at
 *  the top of `routes/opening-balances.ts`.
 */
import { ulid } from 'ulid'
import type { OpeningBalanceRequest, OpeningBalanceState } from '@salis/contract'
import { ensureBaseChart } from '../../accounting/chart'
import { postJournalEntry } from '../../accounting/posting'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict } from '../../http/errors'
import { assertNoCreditAccountLine } from '../customer-wallet/customer-wallet.service'
import * as repo from './opening-balances.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** The `source` every opening entry carries. Named here once: the unique index
 *  in `drizzle/0139`, this module, the reconciliation script and the runbook all
 *  key on the same string, and a typo in one of them would be a second opening
 *  entry nobody notices. */
export const OPENING_BALANCE_SOURCE = 'opening_balance'
/** The journal the opening entry is posted in, by code. */
export const OPENING_BALANCE_JOURNAL = 'MISC'

const DEBIT_NORMAL = new Set(['Assets', 'Expense'])

/** The state both verbs answer with. `balances` is the chart, `trialBalance` is
 *  the same rows placed on their natural side — computed here rather than by a
 *  second SQL statement so the two cannot disagree. */
export async function readState(tx: Tx, orgId: string): Promise<OpeningBalanceState> {
  const accounts = await repo.listChart(tx, orgId)
  const entry = await repo.findEntryBySource(tx, orgId, OPENING_BALANCE_SOURCE)

  let entryView: OpeningBalanceState['entry'] = null
  if (entry) {
    const lines = await repo.listEntryLines(tx, orgId, entry.id)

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

/** Provisions the base chart if it is missing, posts the one opening entry,
 *  audits both, and answers with the state that follows. */
export async function openBooks(
  tx: Tx,
  principal: Principal,
  body: OpeningBalanceRequest,
  meta: AuditMeta = {},
): Promise<OpeningBalanceState> {
  /* A fresh tenant has no chart at all, and `postJournalEntry` refuses an
   * entry naming an account that is not there. Provisioning first means the
   * operator's first finance action is the one that opens the books rather
   * than one that has to be preceded by a hidden seed. */
  const created = await ensureBaseChart(tx, principal)

  /* Checked under the same transaction as the insert. Two concurrent
   * requests serialise on this read and `journal_entries_opening_balance_uniq`
   * refuses the loser even if both read "none" — belt and brace, the same
   * shape `alreadyPosted` gives every other posting. */
  const existing = await repo.findEntryRefBySource(tx, principal.orgId, OPENING_BALANCE_SOURCE)
  if (existing) {
    throw conflict(
      `The books are already open: entry ${existing.code} carries this tenant's opening balances. A correction is a new journal entry, not a second opening.`,
    )
  }

  await assertNoCreditAccountLine(tx, principal.orgId, body.lines.map((line) => line.accountCode))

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
    ...meta,
  })
  if (created.length > 0) {
    await writeAudit(tx, {
      actor: principal,
      action: 'create',
      entity: 'chart_of_accounts',
      entityId: principal.orgId,
      after: { event: 'base_chart_provisioned', accounts: created },
      ...meta,
    })
  }

  return readState(tx, principal.orgId)
}
