import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/DataTable'
import { CardSkeleton, ErrorState } from '@/components/ui/States'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { queryKeys, type RowOf } from '@/data/useCollection'
import { cn } from '@/lib/cn'
import { matchStatementLine, writeFailureMessage, type BankMatchTarget } from './api'
import { fromHalalas } from './money'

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

/** The board's left section: "Needs your decision", the open statement lines.
 *
 *  The board offers two to three choices per line (match, split, other income,
 *  create a fee expense, ignore). The server holds one write —
 *  `POST /bank-statements/:id/match`, to a receipt or to none — so that is the
 *  one decision offered: pick the receipt (or none) and reconcile. A line
 *  resolved in this visit stays in the list with the board's confirmation line
 *  until the page is left, so the decision does not vanish under the hand that
 *  made it. */
export function UnmatchedPanel({
  lines,
  receipts,
  loading,
  error,
  onRetry,
}: {
  lines: readonly Statement[]
  receipts: readonly Receipt[]
  loading: boolean
  error: Error | null
  onRetry: () => void
}) {
  const { t } = usePreferences()
  /* Action-level RBAC (S3-3): the match route requires `accounting:e`
   * (`server/src/routes/bank.ts`). The decision controls are hidden, not
   * disabled, from a role without the grant; the lines stay readable. */
  const { can } = useSession()
  const mayReconcile = can('accounting', 'e')
  const toast = useToast()
  const client = useQueryClient()
  const [picked, setPicked] = useState<Record<string, string>>({})
  const [resolved, setResolved] = useState<Record<string, string | null>>({})

  const match = useMutation({
    mutationFn: ({ lineId, receiptId }: { lineId: string; receiptId?: string }) =>
      matchStatementLine(
        lineId,
        (receiptId ? { kind: 'receipt', id: receiptId } : { kind: 'none' }) satisfies BankMatchTarget,
      ),
    onSuccess: (_data, { lineId, receiptId }) => {
      setResolved((prev) => ({ ...prev, [lineId]: receiptId ?? null }))
      void client.invalidateQueries({ queryKey: queryKeys.all('bankStatements') })
      void client.invalidateQueries({ queryKey: ['bank-match-queue'] })
      toast.show({ title: t('Reconciled'), description: t('The statement line is matched to a receipt.') })
    },
    onError: (err) => {
      toast.show({
        title: t('Could not reconcile'),
        description: writeFailureMessage(err, t('The line could not be matched. Nothing was saved.')),
        error: true,
      })
    },
  })

  const receiptLabel = useMemo(() => {
    const byKey = new Map<string, string>()
    for (const receipt of receipts) byKey.set(String(receipt._id ?? receipt.id), String(receipt.id))
    return byKey
  }, [receipts])

  const shown = lines.filter((line) => !line.matched || String(line._id ?? '') in resolved)

  return (
    <Card className="flex flex-col gap-3 p-5">
      <h2 className="m-0 flex flex-wrap items-baseline gap-2 font-display text-title-md text-heading">
        {t('Needs your decision')}
        <span className="font-ui text-label font-normal text-muted">{t('Unmatched lines')}</span>
      </h2>
      {error ? (
        <ErrorState description={error.message} onRetry={onRetry} />
      ) : loading ? (
        <CardSkeleton count={3} />
      ) : shown.length === 0 ? (
        <EmptyState
          icon="Landmark"
          title={lines.length === 0 ? t('No statement lines') : t('No unmatched lines')}
          description={
            lines.length === 0
              ? t('No bank-statement lines have been imported for your organization yet.')
              : t('Every imported line is matched to the books.')
          }
        />
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {shown.map((line) => {
            const lineId = String(line._id ?? '')
            const done = lineId in resolved
            const busy = match.isPending && match.variables?.lineId === lineId
            const receiptId = resolved[lineId]
            return (
              <li
                key={lineId || line.reference}
                className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3"
              >
                <span className="flex items-start justify-between gap-3">
                  <span dir="auto" className="min-w-0 text-copy font-semibold text-heading">
                    {line.description}
                  </span>
                  <span className="flex flex-shrink-0 flex-col items-end">
                    <Money
                      sar={fromHalalas(line.amountHalalas)}
                      className={cn(
                        'font-semibold',
                        line.direction === 'debit' ? 'text-salis-orange-ink' : 'text-heading',
                      )}
                    />
                    <span className="text-label text-muted">
                      {line.direction === 'debit' ? t('Money out') : t('Money in')}
                    </span>
                  </span>
                </span>
                <span className="text-label text-muted">
                  <span dir="ltr" className="font-mono">
                    {line.date}
                  </span>
                  {' · '}
                  <span dir="ltr" className="font-mono">
                    {line.reference}
                  </span>
                </span>
                {done ? (
                  <span role="status" className="flex items-center gap-1.5 text-label font-semibold text-salis-blue">
                    <Icon name="CheckCircle2" size={14} />
                    {receiptId ? (
                      <>
                        {t('Matched')}{' '}
                        <span dir="ltr" className="font-mono">
                          {receiptLabel.get(receiptId) ?? receiptId}
                        </span>
                      </>
                    ) : (
                      t('Matched with no receipt')
                    )}
                  </span>
                ) : mayReconcile ? (
                  <span className="flex flex-wrap items-center gap-2">
                    <Select
                      value={picked[lineId] ?? ''}
                      onChange={(event) => setPicked((prev) => ({ ...prev, [lineId]: event.target.value }))}
                      aria-label={t('Receipt to match')}
                      className="min-h-10 px-2 text-label"
                    >
                      <option value="">{t('No receipt')}</option>
                      {receipts.map((receipt) => (
                        <option key={String(receipt._id ?? receipt.id)} value={String(receipt._id ?? receipt.id)}>
                          {receipt.id}
                        </option>
                      ))}
                    </Select>
                    <Button
                      variant="primary"
                      size="sm"
                      className="min-h-10"
                      disabled={busy}
                      onClick={() => match.mutate({ lineId, receiptId: picked[lineId] || undefined })}
                    >
                      <Icon name="ArrowLeftRight" size={14} />
                      {busy ? t('Matching…') : t('Reconcile')}
                    </Button>
                  </span>
                ) : (
                  <span className="text-label text-muted">{t('Unreconciled')}</span>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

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
    </Card>
  )
}
