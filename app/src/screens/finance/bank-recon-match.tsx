import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/DataTable'
import { CardSkeleton, ErrorState } from '@/components/ui/States'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { Select } from '@/components/ui/Select'
import { StatusChip } from '@/components/ui/StatusChip'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { queryKeys } from '@/data/useCollection'
import { cn } from '@/lib/cn'
import { matchStatementLine, writeFailureMessage } from './api'
import type { Receipt, Statement } from './bank-recon-parts'
import { fromHalalas, toHalalas } from './money'

/** Design: project/finance-flow/BankRec.dc.html — the desktop panels.
 *
 *  The finance-flow board draws the statement as a list of lines on one side
 *  and, on the other, the match for the line the reader picked. The phone
 *  keeps the workshop-flow composition (`bank-recon-parts.tsx`); these two
 *  panels are the desktop's.
 *
 *  What the board draws and the server cannot back is left out, not drawn
 *  from nothing: the statement-ending, ledger and difference balances (the
 *  server returns no such totals, and adding money up in the browser is what
 *  the money rule forbids), "several open invoices of this customer" and
 *  "write off to an account" (the one write is `POST /bank-statements/:id/match`,
 *  to a receipt or to none), and the Dr/Cr preview — a match posts nothing to
 *  the ledger (`server/src/routes/bank.ts`), so the panel says that instead. */

/** A receipt's amount in halalas — the server figure `amountHalalas` when the
 *  API is present, the parsed display string (`"SAR 1,840"`) on the fixtures. */
export function receiptHalalas(receipt: Record<string, unknown>): number {
  const server = receipt.amountHalalas
  if (typeof server === 'number' && Number.isFinite(server)) return Math.trunc(server)
  const amount = receipt.amount
  if (typeof amount === 'string' || typeof amount === 'number') return toHalalas(amount) ?? 0
  return 0
}

/** The receipts a statement line could be, by the one fact both sides hold
 *  exactly: money in of the same halalas. A comparison of two integers, not a
 *  sum. A receipt another line is already matched to is not offered again, and
 *  a payout (money out) has no receipt to be. */
export function suggestionsFor(
  line: Statement,
  receipts: readonly Receipt[],
  taken: ReadonlySet<string>,
): Receipt[] {
  if (line.matched || line.direction === 'debit' || !(line.amountHalalas > 0)) return []
  return receipts.filter((receipt) => {
    const key = String(receipt._id ?? receipt.id)
    return !taken.has(key) && receiptHalalas(receipt as unknown as Record<string, unknown>) === line.amountHalalas
  })
}

/** The receipt ids lines are already matched to. */
export function matchedReceiptIds(lines: readonly Statement[]): Set<string> {
  const ids = new Set<string>()
  for (const line of lines) if (line.matched && line.matchedReceiptId) ids.add(String(line.matchedReceiptId))
  return ids
}

export function lineKey(line: Statement): string {
  return String(line._id ?? line.reference)
}

type LineState = 'matched' | 'suggested' | 'none'

function LineChip({ state }: { state: LineState }) {
  const { t } = usePreferences()
  if (state === 'matched') return <StatusChip tone="progress">{t('Matched')}</StatusChip>
  if (state === 'suggested') return <StatusChip tone="attention">{t('Suggested')}</StatusChip>
  return <StatusChip tone="neutral">{t('No match')}</StatusChip>
}

/** The board's left section: every imported statement line, matched or not,
 *  each one a button that selects it for the match panel. */
export function StatementLinesPanel({
  lines,
  receipts,
  selected,
  onSelect,
  loading,
  error,
  onRetry,
}: {
  lines: readonly Statement[]
  receipts: readonly Receipt[]
  selected: string | null
  onSelect: (key: string) => void
  loading: boolean
  error: Error | null
  onRetry: () => void
}) {
  const { t } = usePreferences()
  const taken = useMemo(() => matchedReceiptIds(lines), [lines])

  return (
    <section className="flex min-w-0 flex-col gap-2">
      <h2 className="m-0 flex flex-wrap items-baseline gap-2 font-display text-title-md text-heading">
        {t('Bank statement')}
        <span className="font-ui text-label font-normal text-muted">
          {t('Pick a line to match it')}
        </span>
      </h2>
      {error ? (
        <ErrorState description={error.message} onRetry={onRetry} />
      ) : loading ? (
        <CardSkeleton count={3} />
      ) : lines.length === 0 ? (
        <Card className="p-5">
          <EmptyState
            icon="Landmark"
            title={t('No statement lines')}
            description={t('No bank-statement lines have been imported for your organization yet.')}
          />
        </Card>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {lines.map((line) => {
            const key = lineKey(line)
            const state: LineState = line.matched
              ? 'matched'
              : suggestionsFor(line, receipts, taken).length > 0
                ? 'suggested'
                : 'none'
            const isSelected = key === selected
            return (
              <li key={key}>
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelect(key)}
                  className={cn(
                    'flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-lg border px-3.5 py-3 text-start',
                    'transition-colors duration-200 motion-reduce:transition-none',
                    'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
                    isSelected ? 'border-salis-blue bg-blue-tint' : 'border-border bg-card hover:bg-inset',
                  )}
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="text-copy text-heading">
                      <span dir="ltr" className="font-mono">
                        {line.date}
                      </span>
                      {' · '}
                      <span dir="auto">{line.description}</span>
                    </span>
                    <span className="text-label text-muted">
                      <span dir="ltr" className="font-mono">
                        {line.reference}
                      </span>
                      {' · '}
                      {line.direction === 'debit' ? t('Money out') : t('Money in')}
                    </span>
                  </span>
                  <span className="flex flex-shrink-0 flex-wrap items-center justify-end gap-2">
                    <Money
                      sar={fromHalalas(line.amountHalalas)}
                      className={cn('font-semibold', line.direction === 'debit' ? 'text-salis-orange-ink' : 'text-heading')}
                    />
                    <LineChip state={state} />
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

type Choice = { kind: 'receipt'; id: string } | { kind: 'other' } | { kind: 'none' }

/** The board's right section: the match for the selected line.
 *
 *  Exact-amount receipts are offered first with the board's "Exact" chip, then
 *  any other receipt from the book side, then "no receipt" (a bank fee, a
 *  transfer) — the three things `POST /bank-statements/:id/match` accepts.
 *  Gated on `accounting:e`, as the route is; without it the panel reads only. */
export function MatchPanel({
  line,
  lines,
  receipts,
}: {
  line: Statement
  lines: readonly Statement[]
  receipts: readonly Receipt[]
}) {
  const { t } = usePreferences()
  const { can } = useSession()
  const mayReconcile = can('accounting', 'e')
  const toast = useToast()
  const client = useQueryClient()
  const key = lineKey(line)
  const taken = useMemo(() => matchedReceiptIds(lines), [lines])
  const exact = useMemo(() => suggestionsFor(line, receipts, taken), [line, receipts, taken])
  const [choice, setChoice] = useState<Choice | null>(null)
  const [other, setOther] = useState('')
  const picked: Choice = choice ?? (exact[0] ? { kind: 'receipt', id: String(exact[0]._id ?? exact[0].id) } : { kind: 'other' })

  const receiptLabel = useMemo(() => {
    const byKey = new Map<string, string>()
    for (const receipt of receipts) byKey.set(String(receipt._id ?? receipt.id), String(receipt.id))
    return byKey
  }, [receipts])

  const match = useMutation({
    mutationFn: ({ lineId, receiptId }: { lineId: string; receiptId?: string }) =>
      matchStatementLine(lineId, receiptId),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: queryKeys.all('bankStatements') })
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

  const receiptId =
    picked.kind === 'receipt' ? picked.id : picked.kind === 'other' ? other || undefined : undefined
  const ready = picked.kind !== 'other' || other !== ''
  const radioName = `match-${key}`
  const optionClass = (on: boolean) =>
    cn(
      'flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg border px-3.5 py-3 text-copy',
      on ? 'border-salis-blue bg-blue-tint' : 'border-border bg-card',
    )

  return (
    <Card className="flex min-w-0 flex-col gap-3 p-5">
      <h2 className="m-0 flex flex-col gap-0.5 font-display text-title-md text-heading">
        {t('Match the selected line')}
        <span className="font-ui text-label font-normal text-muted">
          <span dir="ltr" className="font-mono">
            {line.reference}
          </span>
          {' · '}
          <Money sar={fromHalalas(line.amountHalalas)} />
        </span>
      </h2>

      {line.matched ? (
        <p role="status" className="m-0 flex items-center gap-1.5 text-copy font-semibold text-salis-blue">
          <Icon name="CheckCircle2" size={16} />
          {line.matchedReceiptId ? (
            <>
              {t('Matched')}{' '}
              <span dir="ltr" className="font-mono">
                {receiptLabel.get(String(line.matchedReceiptId)) ?? line.matchedReceiptId}
              </span>
            </>
          ) : (
            t('Matched with no receipt')
          )}
        </p>
      ) : !mayReconcile ? (
        <p className="m-0 text-copy text-muted">{t('Unreconciled')}</p>
      ) : (
        <fieldset className="m-0 flex flex-col gap-2 border-none p-0">
          <legend className="sr-only">{t('Receipt to match')}</legend>
          {exact.map((receipt) => {
            const id = String(receipt._id ?? receipt.id)
            const on = picked.kind === 'receipt' && picked.id === id
            return (
              <label key={id} className={optionClass(on)}>
                <span className="flex min-w-0 items-start gap-2.5">
                  <input
                    type="radio"
                    name={radioName}
                    checked={on}
                    onChange={() => setChoice({ kind: 'receipt', id })}
                    className="mt-1 accent-salis-blue"
                  />
                  <span className="flex min-w-0 flex-col">
                    <span>
                      {t('Receipt')}{' '}
                      <span dir="ltr" className="font-mono">
                        {receipt.id}
                      </span>
                      {receipt.customer ? <> · <span dir="auto">{receipt.customer}</span></> : null}
                    </span>
                    {receipt.invoice ? (
                      <span className="text-label text-muted">
                        {t('Invoice')}{' '}
                        <span dir="ltr" className="font-mono">
                          {receipt.invoice}
                        </span>
                      </span>
                    ) : null}
                  </span>
                </span>
                <StatusChip tone="progress">{t('Same amount')}</StatusChip>
              </label>
            )
          })}
          <label className={optionClass(picked.kind === 'other')}>
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
              <input
                type="radio"
                name={radioName}
                checked={picked.kind === 'other'}
                onChange={() => setChoice({ kind: 'other' })}
                className="accent-salis-blue"
              />
              <span>{t('Another receipt')}</span>
              <Select
                value={other}
                onChange={(event) => {
                  setOther(event.target.value)
                  setChoice({ kind: 'other' })
                }}
                aria-label={t('Receipt to match')}
                className="min-h-10 px-2 text-label"
              >
                <option value="">{t('Choose a receipt')}</option>
                {receipts
                  .filter((receipt) => !taken.has(String(receipt._id ?? receipt.id)))
                  .map((receipt) => (
                    <option key={String(receipt._id ?? receipt.id)} value={String(receipt._id ?? receipt.id)}>
                      {receipt.id}
                    </option>
                  ))}
              </Select>
            </span>
          </label>
          <label className={optionClass(picked.kind === 'none')}>
            <span className="flex min-w-0 items-start gap-2.5">
              <input
                type="radio"
                name={radioName}
                checked={picked.kind === 'none'}
                onChange={() => setChoice({ kind: 'none' })}
                className="mt-1 accent-salis-blue"
              />
              <span className="flex flex-col">
                <span>{t('No receipt')}</span>
                <span className="text-label text-muted">{t('A bank fee, a transfer or a direct debit')}</span>
              </span>
            </span>
          </label>
        </fieldset>
      )}

      <p className="m-0 rounded-lg bg-inset px-3.5 py-3 text-label text-muted">
        {t('Matching records that this line is that receipt. It posts nothing to the ledger: the receipt already recorded the cash when it was taken.')}
      </p>

      {!line.matched && mayReconcile ? (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            disabled={!ready || match.isPending}
            onClick={() => match.mutate({ lineId: String(line._id ?? ''), receiptId })}
          >
            <Icon name="ArrowLeftRight" size={15} />
            {match.isPending ? t('Matching…') : t('Reconcile')}
          </Button>
        </div>
      ) : null}
    </Card>
  )
}
