import { useSearchParams } from 'react-router'
import type { GeneralLedgerLine } from '@contract'
import { FeatureHeader, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Money, formatSar } from '@/components/ui/Money'
import { DataTable, type Column, EmptyState } from '@/components/ui/DataTable'
import { ErrorState, Loading } from '@/components/ui/States'
import { Select } from '@/components/ui/Select'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import {
  MobileCardHeader,
  MobileCardRow,
  MobileFilterDrawer,
  MobilePageHeader,
  MobileTotals,
} from '@/components/shell/MobileShell'
import { financeReports } from '@/data/repository'
import { useFinanceTerms } from '@/lib/finance-terms'
import { fromHalalas } from '@/screens/finance/money'
import { AGGREGATE_GAP } from './reporting'
import { ReportGap, ServerTotalsNote } from './ReportControls'
import { useGeneralLedger, useTrialBalanceByPeriod } from './useFinanceReports'

/** General Ledger (finance F1-09, F2), from `GET /accounting/reports/general-ledger`.
 *
 *  One account's posted journal items in date order, with Odoo's running
 *  balance: it starts on the account's balance before the period and, with no
 *  end date, finishes on the account's own balance. The account, the period
 *  and the drill from the Trial Balance travel in the URL
 *  (`?accountId=&from=&to=`), so a trial-balance row opens straight here. The
 *  server computes every figure, running balance included. */

export function ledgerHref(query: { accountId: string; from?: string | null; to?: string | null }): string {
  const params = new URLSearchParams({ accountId: query.accountId })
  if (query.from) params.set('from', query.from)
  if (query.to) params.set('to', query.to)
  return `/general-ledger?${params.toString()}`
}

/** The from/to pair the two ledger reports share. */
export function LedgerDateRange({
  from,
  to,
  onFrom,
  onTo,
}: {
  from: string
  to: string
  onFrom: (value: string) => void
  onTo: (value: string) => void
}) {
  const { term } = useFinanceTerms()
  return (
    <>
      <label className="flex flex-col gap-1">
        <span className="text-[11px] font-medium text-muted">{term('from')}</span>
        <Input type="date" value={from} max={to || undefined} onChange={(e) => onFrom(e.target.value)} aria-label={term('from')} inputSize="sm" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-[11px] font-medium text-muted">{term('to')}</span>
        <Input type="date" value={to} min={from || undefined} onChange={(e) => onTo(e.target.value)} aria-label={term('to')} inputSize="sm" />
      </label>
    </>
  )
}

export function GeneralLedger() {
  const { t } = usePreferences()
  const { term } = useFinanceTerms()
  const isMobile = useIsMobile()
  const [params, setParams] = useSearchParams()
  const accountId = params.get('accountId') ?? ''
  const from = params.get('from') ?? ''
  const to = params.get('to') ?? ''
  const setParam = (key: 'accountId' | 'from' | 'to', value: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value) next.set(key, value)
        else next.delete(key)
        return next
      },
      { replace: true },
    )

  /* The account picker lists the accounts the trial balance shows. */
  const accounts = useTrialBalanceByPeriod({})
  const ledger = useGeneralLedger({ accountId: accountId || undefined, from: from || undefined, to: to || undefined })
  const data = ledger.data

  /* Account and period. Inline on desktop; on a phone the same markup is the
   * body of the header's filter drawer — one set of controls, one state. */
  const controls = (
    <div className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1">
        <span className="text-[11px] font-medium text-muted">{term('account')}</span>
        <Select size="md" aria-label={term('account')} value={accountId} onChange={(e) => setParam('accountId', e.target.value)}>
          <option value="">—</option>
          {(accounts.data?.accounts ?? []).map((a) => (
            <option key={a.accountId} value={a.accountId}>
              {`${a.code} · ${a.name}`}
            </option>
          ))}
          {accountId && data && !accounts.data?.accounts.some((a) => a.accountId === accountId) ? (
            <option value={accountId}>{`${data.account.code} · ${data.account.name}`}</option>
          ) : null}
        </Select>
      </label>
      <LedgerDateRange from={from} to={to} onFrom={(v) => setParam('from', v)} onTo={(v) => setParam('to', v)} />
    </div>
  )

  const header = isMobile ? (
    <MobilePageHeader
      icon="BookOpen"
      title="General Ledger"
      subtitle={t('Account listing with balances and date filters')}
      actions={<MobileFilterDrawer label="Filters">{controls}</MobileFilterDrawer>}
    />
  ) : (
    <FeatureHeader icon="BookOpen" title={t('General Ledger')} subtitle={t('Account listing with balances and date filters')} />
  )

  if (financeReports === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <ReportGap
          icon="BookOpen"
          title={t('General Ledger')}
          collection={AGGREGATE_GAP.ledger}
          detail={t(
            'The account listing is computed by the server from the chart of accounts. Connect the API to see it — no accounts are invented here.',
          )}
        />
      </div>
    )
  }

  const stats: Stat[] = data
    ? [
        { label: term('initialBalance'), value: formatSar(fromHalalas(data.openingHalalas)), caption: data.account.code, highlight: true },
        { label: term('debit'), value: formatSar(fromHalalas(data.debitHalalas)), caption: term('journalItems') },
        { label: term('credit'), value: formatSar(fromHalalas(data.creditHalalas)), caption: term('journalItems') },
        { label: term('endBalance'), value: formatSar(fromHalalas(data.closingHalalas)), caption: term('balance'), tone: 'info' },
      ]
    : []

  const columns: Column<GeneralLedgerLine>[] = [
    { header: term('date'), cell: (l) => l.date, code: true },
    { header: term('journalEntry'), cell: (l) => l.entryCode, code: true },
    { header: term('journal'), cell: (l) => l.journalCode ?? '—', code: true },
    { header: term('label'), cell: (l) => l.label ?? l.ref ?? '—' },
    { header: term('matching'), cell: (l) => l.matchingNumber ?? '—', code: true },
    { header: term('debit'), cell: (l) => <Money sar={fromHalalas(l.debitHalalas)} />, className: 'text-end' },
    { header: term('credit'), cell: (l) => <Money sar={fromHalalas(l.creditHalalas)} />, className: 'text-end' },
    { header: term('balance'), cell: (l) => <Money sar={fromHalalas(l.balanceHalalas)} className="font-semibold" />, className: 'text-end' },
  ]

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      {isMobile ? null : controls}
      <ServerTotalsNote endpoint="GET /accounting/reports/general-ledger" />

      {!accountId ? (
        <EmptyState icon="BookOpen" title={`${term('account')} · ${term('generalLedger')}`} />
      ) : ledger.isLoading ? (
        <Loading label={t('Loading the ledger…')} />
      ) : ledger.isError || !data ? (
        <ErrorState description={ledger.error?.message} onRetry={() => void ledger.refetch()} />
      ) : (
        <>
          {isMobile ? (
            <MobileTotals
              label="Totals"
              items={stats.map((stat) => ({ label: stat.label, value: stat.value, attention: stat.tone === 'warning' }))}
            />
          ) : (
            <StatRow stats={stats} />
          )}
          {data.branchScoped && (
            <p className="text-[12px] text-muted">{t('Figures are your branch’s journal items only; organization opening balances are not included.')}</p>
          )}
          {data.truncated && (
            <div className="flex items-center gap-2 rounded-lg border border-salis-orange/30 bg-salis-orange/[.06] px-4 py-3 text-[13px] text-body">
              <Icon name="AlertTriangle" size={16} className="flex-shrink-0 text-salis-orange-ink" />
              {`${data.lines.length} / ${data.lineCount} · ${term('journalItems')}`}
            </div>
          )}
          <DataTable
            caption="General ledger entries"
            columns={columns}
            rows={data.lines}
            rowKey={(l) => l.lineId}
            footer={
              <div className="flex items-center justify-between border-t-2 border-border px-6 py-3 text-[13px] font-bold text-heading">
                <span>{`${data.account.code} · ${term('endBalance')}`}</span>
                <Money sar={fromHalalas(data.closingHalalas)} className="font-bold" />
              </div>
            }
            mobileCard={(l) => (
              <>
                <MobileCardHeader title={l.entryCode} code trailing={<span dir="ltr">{l.date}</span>} />
                <MobileCardRow>{l.label ?? l.ref ?? '—'}</MobileCardRow>
                <MobileCardRow label={term('debit')}><Money sar={fromHalalas(l.debitHalalas)} /></MobileCardRow>
                <MobileCardRow label={term('credit')}><Money sar={fromHalalas(l.creditHalalas)} /></MobileCardRow>
                <MobileCardRow label={term('balance')}><Money sar={fromHalalas(l.balanceHalalas)} className="font-semibold text-heading" /></MobileCardRow>
              </>
            )}
            empty={<EmptyState icon="BookOpen" title={`${term('journalItems')}: 0`} />}
          />
        </>
      )}
    </div>
  )
}
