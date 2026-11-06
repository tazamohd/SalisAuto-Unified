/** Close a month, and reopen one — Phase 1 of
 *  docs/plans/FINANCE_ODOO_PARITY_PLAN.md.
 *
 *  A locked month refuses every posting dated into it: not only a manual
 *  journal entry but an invoice, a payment, a supplier bill and an expense
 *  too, because the check lives in the posting gateway
 *  (`server/src/accounting/periods.ts`) rather than in each route. That makes
 *  this the most consequential control on the accounting screens, and it is
 *  why the two directions do not look alike:
 *
 *   - **Closing** takes one tap and an optional note. It is the safe direction:
 *     nothing is lost, and it can be undone.
 *   - **Reopening** takes a reason, typed, in the row itself. A figure that
 *     moves after a return has been filed is the first thing an auditor asks
 *     about, and the answer is stored on the period rather than only in the
 *     audit log.
 *
 *  One lock, not Odoo's two. A second "advisors may still post" date answers a
 *  question the permission matrix already answers, and two dates that disagree
 *  are a support call.
 *
 *  Reads `GET /accounting/periods`, which returns a month with no stored row
 *  as open — there is no seeded calendar, so most months have no row and the
 *  server is the one place that reads absence as permission.
 */
import { useEffect, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { ErrorState } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import type { FiscalPeriodRow } from '@/data/repository'
import { ledger, ledgerFailureMessage, ledgerWritable } from './ledger-api'

/** How many months the panel offers. A year of close history is what an
 *  accountant works across; past that the list stops being a list. */
const MONTHS = 12

export function PeriodLock() {
  const { t } = usePreferences()
  const { can } = useSession()
  const [rows, setRows] = useState<FiscalPeriodRow[] | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  /** The month whose reopen reason is being typed, and the reason so far. */
  const [reopening, setReopening] = useState<string | null>(null)
  const [reason, setReason] = useState('')

  /* `accounting:a` locks and reopens. Posting is `accounting:c`, so an
   * organization that wants the two authorities apart can hold them apart
   * without a permission this product does not have. */
  const mayLock = can('accounting', 'a')

  const load = async () => {
    setFailure(null)
    try {
      setRows((await ledger.periods(MONTHS)).rows)
    } catch (cause) {
      setFailure(ledgerFailureMessage(cause, t('The accounting periods could not be read.')))
    }
  }

  useEffect(() => {
    if (!ledgerWritable) return
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const act = async (run: () => Promise<unknown>, period: string) => {
    setBusy(period)
    setFailure(null)
    try {
      await run()
      setReopening(null)
      setReason('')
      await load()
    } catch (cause) {
      setFailure(ledgerFailureMessage(cause, t('The period could not be changed.')))
    } finally {
      setBusy(null)
    }
  }

  if (!ledgerWritable) {
    return (
      <Card className="p-4">
        <p className="text-[13px] font-semibold text-heading">{t('Closing a month')}</p>
        <p className="mt-1 text-xs text-muted">
          {t('Closing and reopening an accounting period needs the live API.')}
        </p>
      </Card>
    )
  }

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex rounded bg-tint-blue p-2 text-salis-blue">
          <Icon name="Lock" size={18} />
        </span>
        <div className="flex-1">
          <p className="text-[13px] font-semibold text-heading">{t('Closing a month')}</p>
          <p className="mt-0.5 text-xs text-muted">
            {t('A closed month refuses every posting dated into it — an invoice and a payment as much as a journal entry.')}
          </p>
        </div>
      </div>

      {failure ? (
        <p
          className="mt-3 rounded border border-border bg-tint-orange px-3 py-2 text-[12px] text-salis-orange-ink"
          role="alert"
        >
          {failure}
        </p>
      ) : null}

      {rows === null && !failure ? (
        <p className="mt-3 text-xs text-muted">{t('Reading the accounting periods…')}</p>
      ) : null}

      {rows !== null && rows.length === 0 ? (
        <ErrorState description={t('The server returned no accounting periods.')} onRetry={() => void load()} />
      ) : null}

      <ul className="mt-3 flex flex-col gap-2">
        {(rows ?? []).map((row) => (
          <li key={row.period} className="flex flex-col gap-2 border-t border-border pt-2">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-[13px] text-heading" dir="ltr">
                {row.period}
              </span>
              {row.status === 'locked' ? (
                <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t('Closed')}</Badge>
              ) : (
                <Badge background="var(--tint-neutral)" color="var(--text-muted)">{t('Open')}</Badge>
              )}
              {row.note ? <span className="text-xs text-muted">{row.note}</span> : null}
              {row.reopenReason ? (
                <span className="text-xs text-salis-orange-ink">
                  {t('Reopened:')} {row.reopenReason}
                </span>
              ) : null}
              <div className="flex-1" />
              {mayLock && row.status === 'open' ? (
                <Button
                  variant="subtle"
                  size="sm"
                  disabled={busy === row.period}
                  onClick={() => void act(() => ledger.lockPeriod(row.period), row.period)}
                  aria-label={t('Close this month')}
                >
                  <Icon name="Lock" size={14} />
                  {t('Close')}
                </Button>
              ) : null}
              {mayLock && row.status === 'locked' ? (
                <Button
                  variant="subtle"
                  size="sm"
                  disabled={busy === row.period}
                  onClick={() => {
                    setReopening(reopening === row.period ? null : row.period)
                    setReason('')
                  }}
                  aria-label={t('Reopen this month')}
                >
                  {/* `RotateCcw`, not an open padlock: the icon registry
                      (generated from the design bundle) has no unlock glyph, and a
                      reopening is an undo of the close. */}
                  <Icon name="RotateCcw" size={14} />
                  {t('Reopen')}
                </Button>
              ) : null}
            </div>

            {/* The reason is typed in the row rather than in a second dialog:
                it is one field, and the month it belongs to stays on screen
                beside it. */}
            {reopening === row.period ? (
              <div className="flex flex-wrap items-end gap-2">
                <label className="flex min-w-[14rem] flex-1 flex-col gap-1">
                  <span className="text-[11px] font-medium text-muted">
                    {t('Why is this month being reopened?')}
                  </span>
                  <Input
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    placeholder={t('Supplier bill arrived late')}
                    aria-label={t('Why is this month being reopened?')}
                    inputSize="sm"
                  />
                </label>
                <Button
                  size="sm"
                  disabled={!reason.trim() || busy === row.period}
                  onClick={() =>
                    void act(() => ledger.unlockPeriod(row.period, reason.trim()), row.period)
                  }
                >
                  {t('Reopen the month')}
                </Button>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </Card>
  )
}
