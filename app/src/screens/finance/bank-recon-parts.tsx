import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { type RowOf } from '@/data/useCollection'
import { cn } from '@/lib/cn'

/** The panels of the BankRecon boards (`project/workshop-flow/BankRecon*.dc.html`).
 *
 *  Split out of `BankReconciliation.tsx` so the screen keeps one file per
 *  composition's frame and the panels stay shared between the desktop board and
 *  the phone board, which draw the same three sections in a different order of
 *  columns.
 *
 *  Every figure here is read, not computed. A line's amount is the server's
 *  `amountHalalas`; the matched count is a count of lines the server marked
 *  matched. The boards also draw an "unmatched difference" — a sum of the open
 *  lines' money — and that is deliberately absent: the server returns no such
 *  total, and adding money up in the browser to fill a board's box is what the
 *  money rule forbids. Recorded in WAVE-0 with the board's other gaps. */

export type Statement = RowOf<'bankStatements'> & { _id?: string }
export type Receipt = RowOf<'receipts'> & { _id?: string }

/*  "Needs your decision" — the board's left section — used to live here as
 *  `UnmatchedPanel`, offering one choice per line because the server held one
 *  write (`POST /bank-statements/:id/match`, to a receipt or to none). Finance
 *  parity Phase 3 widened that write to a receipt, a payment on account or a
 *  posted journal entry, and moved the section into `BankReconciliation.tsx`
 *  as `MatchQueueSection`, whose candidates the server ranks. The panel was
 *  removed rather than left unused: it was the last caller of
 *  `matchStatementLine`, which Phase 3 replaced with `bank.match` in
 *  `bank-api.ts`, so keeping it would have meant a dead component wired to a
 *  write path that no longer exists. */

interface AccountGroup {
  account: string
  total: number
  matched: number
  first: string
  last: string
}

/** Statement lines per account, with the period they cover. Counts and dates
 *  only — no money is added up here. */
export function groupByAccount(lines: readonly Statement[]): AccountGroup[] {
  const groups = new Map<string, AccountGroup>()
  for (const line of lines) {
    const key = line.account || ''
    const group = groups.get(key) ?? { account: key, total: 0, matched: 0, first: line.date, last: line.date }
    group.total += 1
    if (line.matched) group.matched += 1
    if (line.date < group.first) group.first = line.date
    if (line.date > group.last) group.last = line.date
    groups.set(key, group)
  }
  return [...groups.values()]
}

/** The board's right section: the account the statement belongs to, how many
 *  of its lines are matched, and the board's bar. One card per account the
 *  imported lines name, because nothing pins a statement to a single account.
 *
 *  The board's "matched automatically" reads "matched" here: the server records
 *  that a line is matched, not who or what matched it. The import time it draws
 *  under the account is absent too — a statement line carries no import stamp. */
export function AccountSummary({ lines }: { lines: readonly Statement[] }) {
  const { t } = usePreferences()
  const groups = groupByAccount(lines)
  if (groups.length === 0) return null
  return (
    <>
      {groups.map((group) => {
        const all = group.matched === group.total
        const percent = Math.round((group.matched / group.total) * 100)
        return (
          <Card key={group.account} className="flex flex-col gap-3 p-5">
            <h2 className="m-0 flex flex-col gap-0.5 font-display text-title-md text-heading">
              <span dir="auto">{group.account || t('Account')}</span>
              <span className="font-ui text-label font-normal text-muted">
                {t('Statement period')}{' '}
                <span dir="ltr" className="font-mono">
                  {group.first === group.last ? group.first : `${group.first} – ${group.last}`}
                </span>
              </span>
            </h2>
            <span className="flex items-center justify-between gap-2 text-copy text-body">
              <span>{t('Matched')}</span>
              <span dir="ltr" className="font-mono font-semibold text-heading">
                {group.matched} / {group.total}
              </span>
            </span>
            <span className="block h-2.5 overflow-hidden rounded-full bg-inset" aria-hidden="true">
              <span
                className={cn('block h-full rounded-full', all ? 'bg-salis-blue' : 'bg-salis-bright')}
                style={{ width: `${percent}%` }}
              />
            </span>
            {all ? (
              <span role="status" className="flex items-center gap-1.5 text-label font-semibold text-salis-blue">
                <Icon name="CheckCircle2" size={14} />
                {t('Every line is matched')}
              </span>
            ) : null}
          </Card>
        )
      })}
    </>
  )
}

/** The fixture state of the board's right section: no statement source, so no
 *  account and no count — an em dash, never a sum of the book side. */
export function NoFeedSummary() {
  const { t } = usePreferences()
  return (
    <Card className="flex flex-col gap-1 p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="m-0 text-copy text-body">{t('Statement lines')}</p>
        <p className="m-0 font-mono text-title-sm text-heading">—</p>
      </div>
      <p className="m-0 text-label text-muted">{t('No bank feed connected')}</p>
    </Card>
  )
}

/** The fixture state of the board's left section: there is nothing to decide
 *  because no statement source is connected, and it says which collection is
 *  missing rather than drawing pretend lines. */
export function NoSourcePanel() {
  const { t } = usePreferences()
  return (
    <Card className="flex flex-col gap-3 p-5">
      <h2 className="m-0 flex flex-wrap items-baseline gap-2 font-display text-title-md text-heading">
        {t('Needs your decision')}
        <span className="font-ui text-label font-normal text-muted">{t('Unmatched lines')}</span>
      </h2>
      <EmptyState
        icon="Landmark"
        title={t('No bank statement source connected')}
        description={t(
          'Reconciliation needs statement lines to match receipts against. The server has no bank-statement collection yet, so no automated match can run. Nothing here is matched or unmatched — it is unreconciled.',
        )}
      />
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button
          variant="subtle"
          size="md"
          disabled
          title={t('Importing a statement needs the bank-statement service, which is not built yet.')}
        >
          <Icon name="Upload" size={15} />
          {t('Import statement')}
        </Button>
      </div>
      <p className="m-0 flex items-start gap-1.5 text-[11px] text-muted">
        <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" />
        {t('Missing server collection: bankStatements (imported statement lines and a matching endpoint).')}
      </p>
    </Card>
  )
}
