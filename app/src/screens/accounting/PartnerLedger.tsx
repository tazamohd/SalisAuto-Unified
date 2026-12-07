import { useState } from 'react'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Input } from '@/components/ui/Input'
import { KpiCard, TONES } from '@/components/ui/KpiCard'
import { formatSar } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { Select } from '@/components/ui/Select'
import { ErrorState, Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useWholeCollection } from '@/data/useCollection'
import type { PartnerLedgerReport } from '@contract'
import { usePartnerLedger } from './useFinanceReports'
import { refusalText } from '@/lib/refusal-text'

/** The partner ledger — one counterparty's account statement (finance F2-09).
 *
 *  This is the statement a customer or a supplier asks for: every posted
 *  movement on their account, oldest first, with a running balance. It is
 *  **not** `PartnersCurrentAccount`, which is the equity statement for the
 *  owners' current accounts; the two share a word and nothing else.
 *
 *  Line-based, because that is what the question needs. A payment allocated
 *  across three invoices is one document and three journal lines, and only the
 *  lines say how much of it landed on each. `residualHalalas` is what the
 *  matching engine still holds open on a line, and `matchingNumber` is the
 *  group a settled line was matched in — so an invoice and the payment that
 *  cleared it can be read together.
 *
 *  Every figure is the server's, the opening balance included: a window that
 *  starts in the middle of a partner's history carries the earlier movement as
 *  its opening balance, which the browser could not compute from the rows it
 *  was sent.
 *
 *  A panel rather than a registered screen, the way `PeriodLock` is: it opens
 *  under the Accounting hub beside the other finance panels, so the statement
 *  sits next to the ledger it is drawn from. */

const sar = (halalas: number) => formatSar(halalas / 100)

/** A balance is shown as owed *to* the workshop when it is a debit, and *by*
 *  the workshop when it is a credit — the sign, said in words, because a bare
 *  negative number in a statement is read wrong as often as right. */
function balanceLabel(halalas: number, t: (source: string) => string): string {
  if (halalas === 0) return t('settled')
  return halalas > 0 ? t('owed to the workshop') : t('owed by the workshop')
}

export function PartnerLedger() {
  const { t, rtl } = usePreferences()
  const [partnerId, setPartnerId] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  /* Every partner, not the first page of them. `useCollection` sends no
   * `pageSize`, so a live server answers with its default of 25 (the demo
   * fixture answers with everything, which is why the difference is
   * invisible without an API): a workshop with 200 customers could not open
   * the ledger for any partner past the twenty-fifth alphabetically, and the
   * picker has neither a search nor a pager to reach them with.
   * `useWholeCollection` is what the chart of accounts already uses for the
   * same reason, and it pages until a page comes back short. */
  const { data: partners = [], isLoading: loadingPartners } = useWholeCollection('partners')
  const ledger = usePartnerLedger({
    partnerId: partnerId || undefined,
    from: from || undefined,
    to: to || undefined,
  })

  const columns: Column<PartnerLedgerReport['rows'][number]>[] = [
    { header: 'Date', cell: (row) => <span dir="ltr" className="text-muted">{row.entryDate}</span> },
    { header: 'Entry', cell: (row) => <MonoId id={row.entryCode} />, code: true },
    { header: 'Journal', cell: (row) => <span dir="ltr" className="text-muted">{row.journalCode ?? '—'}</span> },
    {
      header: 'Account',
      cell: (row) => (
        <span className="text-heading">
          <span dir="ltr" className="font-mono text-muted">{row.accountCode}</span> {row.accountName}
        </span>
      ),
    },
    { header: 'Reference', cell: (row) => <span className="text-muted">{row.ref ?? row.narration ?? '—'}</span> },
    {
      header: 'Debit',
      className: 'text-end',
      cell: (row) =>
        row.debitHalalas === 0 ? (
          <span className="text-muted">—</span>
        ) : (
          <span dir="ltr" className="font-mono text-heading">{sar(row.debitHalalas)}</span>
        ),
    },
    {
      header: 'Credit',
      className: 'text-end',
      cell: (row) =>
        row.creditHalalas === 0 ? (
          <span className="text-muted">—</span>
        ) : (
          <span dir="ltr" className="font-mono text-heading">{sar(row.creditHalalas)}</span>
        ),
    },
    {
      header: 'Balance',
      className: 'text-end',
      cell: (row) => (
        <span dir="ltr" className="font-mono font-semibold text-heading">{sar(row.balanceHalalas)}</span>
      ),
    },
    {
      header: 'Still open',
      className: 'text-end',
      cell: (row) =>
        row.residualHalalas === 0 ? (
          <span className="text-muted" title={t('Matched')}>{t('Matched')}</span>
        ) : (
          <span dir="ltr" className="font-mono font-semibold text-[color:var(--salis-orange-ink)]">
            {sar(row.residualHalalas)}
          </span>
        ),
    },
    {
      header: 'Match',
      cell: (row) => <span dir="ltr" className="font-mono text-muted">{row.matchingNumber ?? '—'}</span>,
    },
  ]

  const report = ledger.data

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-base font-bold text-heading">{t('Partner Ledger')}</h2>
        <p className="text-xs text-muted">
          {t("One customer's or supplier's account, movement by movement")}
        </p>
      </div>

      <Card className="rounded-xl p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted">{t('Partner')}</span>
            <Select
              value={partnerId}
              onChange={(event) => setPartnerId(event.target.value)}
              aria-label={t('Choose the partner whose account to read')}
              disabled={loadingPartners}
            >
              <option value="">{t('Choose a partner')}</option>
              {partners.map((partner) => (
                <option key={partner._id} value={partner._id ?? ''}>
                  {partner.name}
                </option>
              ))}
            </Select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted">{t('From')}</span>
            <Input
              type="date"
              value={from}
              max={to || undefined}
              onChange={(event) => setFrom(event.target.value)}
              aria-label={t('Show movement from this date')}
              dir="ltr"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted">{t('To')}</span>
            <Input
              type="date"
              value={to}
              min={from || undefined}
              onChange={(event) => setTo(event.target.value)}
              aria-label={t('Show movement up to this date')}
              dir="ltr"
            />
          </label>
        </div>
        <p className="mt-3 text-[11px] text-muted">
          {t('A date range does not hide earlier movement: what came before it is carried in as the opening balance.')}
        </p>
      </Card>

      {!partnerId ? (
        <EmptyState icon="Users" title={t('Choose a partner to read their account')} />
      ) : ledger.isLoading ? (
        <Loading label={t('Loading the account statement…')} />
      ) : ledger.isError ? (
        <ErrorState
          description={refusalText(ledger.error, t, rtl)}
          onRetry={() => void ledger.refetch()}
        />
      ) : !report ? null : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            <KpiCard
              label={t('Opening balance')}
              value={sar(report.openingBalanceHalalas)}
              icon="ArrowRight"
              bg={TONES.navy.bg}
              fg={TONES.navy.fg}
              mono
            />
            <KpiCard
              label={t('Closing balance')}
              value={sar(report.closingBalanceHalalas)}
              icon="Scale"
              bg={TONES.blue.bg}
              fg={TONES.blue.fg}
              mono
            />
            <KpiCard
              label={t('Still open')}
              value={sar(report.residualHalalas)}
              icon="Clock"
              bg={TONES.orange.bg}
              fg={TONES.orange.fg}
              mono
            />
            <KpiCard
              label={t('Movements')}
              value={String(report.rows.length)}
              icon="List"
              bg={TONES.bright.bg}
              fg={TONES.bright.fg}
            />
          </div>

          <Card className="rounded-xl p-4">
            <p className="text-xs font-semibold text-heading">
              {report.partnerName}{' '}
              <span className="font-normal text-muted">
                — {sar(report.closingBalanceHalalas)} {balanceLabel(report.closingBalanceHalalas, t)}
              </span>
            </p>
            <div className="mt-3">
              <DataTable
                caption="Partner ledger movements"
                columns={columns}
                rows={report.rows}
                rowKey={(row) => row.lineId}
                mobileCard={(row) => (
                  <>
                    <MobileCardHeader
                      title={row.entryCode}
                      trailing={
                        <span dir="ltr" className="font-mono text-sm font-bold text-heading">
                          {sar(row.balanceHalalas)}
                        </span>
                      }
                    />
                    <MobileCardRow label={t('Date')}>
                      <span dir="ltr">{row.entryDate}</span>
                    </MobileCardRow>
                    <MobileCardRow label={t('Account')}>
                      <span dir="ltr">{row.accountCode}</span> {row.accountName}
                    </MobileCardRow>
                    <MobileCardRow label={row.debitHalalas === 0 ? t('Credit') : t('Debit')}>
                      <span dir="ltr" className="font-semibold">
                        {sar(row.debitHalalas === 0 ? row.creditHalalas : row.debitHalalas)}
                      </span>
                    </MobileCardRow>
                    {row.residualHalalas !== 0 ? (
                      <MobileCardRow label={t('Still open')}>
                        <span dir="ltr" className="font-semibold">{sar(row.residualHalalas)}</span>
                      </MobileCardRow>
                    ) : null}
                  </>
                )}
                empty={<EmptyState icon="FileText" title={t('No movement on this account in this range')} />}
              />
            </div>
          </Card>
        </>
      )}
    </div>
  )
}
