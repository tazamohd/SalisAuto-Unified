import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { MAX_GROUP_LEVEL, type TrialBalancePeriodAccount, type TrialBalancePeriodGroup } from '@contract'
import { FeatureHeader, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { Icon } from '@/components/ui/Icon'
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
import { useTrialBalanceByPeriod } from './useFinanceReports'
import { LedgerDateRange, ledgerHref } from './GeneralLedger'

/** Trial Balance by period (finance F1-09, F2), from
 *  `GET /accounting/reports/trial-balance-by-period`.
 *
 *  Odoo's layout: per account the balance before the period (initial), the
 *  period's debits and credits, and the balance at its end, every balance
 *  signed debit minus credit. A group level folds the accounts under their
 *  account group at that depth of the group tree. A row opens that account's
 *  General Ledger for the same period. The server sums everything; the client
 *  only lays it out, and a build with no API names the gap instead. */

type Row =
  | ({ kind: 'group' } & TrialBalancePeriodGroup)
  | ({ kind: 'account' } & TrialBalancePeriodAccount)

const LEVELS = Array.from({ length: Math.min(MAX_GROUP_LEVEL, 4) + 1 }, (_, level) => level)

export function TrialBalance() {
  const { t } = usePreferences()
  const { term } = useFinanceTerms()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [groupLevel, setGroupLevel] = useState(0)
  const query = { from: from || undefined, to: to || undefined, groupLevel }
  const report = useTrialBalanceByPeriod(query)
  const data = report.data

  /* A group heading, then the accounts shown under it; ungrouped accounts last. */
  const rows: Row[] = useMemo(() => {
    if (!data) return []
    const accounts = data.accounts.map((a) => ({ kind: 'account' as const, ...a }))
    if (data.groupLevel === 0) return accounts
    const out: Row[] = []
    for (const group of data.groups) {
      out.push({ kind: 'group', ...group })
      out.push(...accounts.filter((a) => a.groupId === group.groupId))
    }
    out.push(...accounts.filter((a) => a.groupId === null))
    return out
  }, [data])

  const totals = data?.totals
  const balanced = data?.balanced ?? true
  const stats: Stat[] = [
    { label: 'Total Debit', value: totals ? formatSar(fromHalalas(totals.debitHalalas)) : '—', caption: term('debit'), highlight: true },
    { label: 'Total Credit', value: totals ? formatSar(fromHalalas(totals.creditHalalas)) : '—', caption: term('credit') },
    {
      label: 'Difference',
      value: totals ? formatSar(fromHalalas(totals.endHalalas)) : '—',
      caption: balanced ? 'Balanced' : 'Out of balance',
      tone: balanced ? 'info' : 'warning',
    },
    { label: 'Accounts', value: data?.accounts.length ?? 0, caption: 'In trial balance' },
  ]

  const amount = (halalas: number, bold: boolean) => (
    <Money sar={fromHalalas(halalas)} className={bold ? 'font-bold' : undefined} />
  )
  const columns: Column<Row>[] = [
    { header: term('code'), cell: (r) => (r.kind === 'group' ? `${r.codePrefixStart}–${r.codePrefixEnd}` : r.code), code: true },
    {
      header: term('account'),
      cell: (r) =>
        r.kind === 'group' ? (
          <span className="font-bold text-heading">{r.name}</span>
        ) : (
          <span className="flex items-center gap-2">
            <Icon name="BookOpen" size={14} className="flex-shrink-0 text-salis-blue" aria-hidden />
            {r.name}
          </span>
        ),
    },
    { header: term('initialBalance'), cell: (r) => amount(r.initialHalalas, r.kind === 'group'), className: 'text-end' },
    { header: term('debit'), cell: (r) => amount(r.debitHalalas, r.kind === 'group'), className: 'text-end' },
    { header: term('credit'), cell: (r) => amount(r.creditHalalas, r.kind === 'group'), className: 'text-end' },
    { header: term('endBalance'), cell: (r) => amount(r.endHalalas, true), className: 'text-end' },
  ]

  /* The period and grouping controls. Drawn inline on desktop; on a phone the
   * same markup is the body of the header's filter drawer, so there is one set
   * of controls and one piece of state either way. */
  const controls = (
    <div className="flex flex-wrap items-end gap-3">
      <LedgerDateRange from={from} to={to} onFrom={setFrom} onTo={setTo} />
      <label className="flex flex-col gap-1">
        <span className="text-[11px] font-medium text-muted">{term('groupLevel')}</span>
        <Select size="md" aria-label={term('groupLevel')} value={String(groupLevel)} onChange={(e) => setGroupLevel(Number(e.target.value))}>
          {LEVELS.map((level) => (
            <option key={level} value={String(level)}>
              {level === 0 ? term('accounts') : `${term('accountGroups')} · ${level}`}
            </option>
          ))}
        </Select>
      </label>
    </div>
  )

  const header = isMobile ? (
    <MobilePageHeader
      icon="Scale"
      title="Trial Balance"
      subtitle={t('Debit and credit columns with period totals')}
      actions={<MobileFilterDrawer label="Filters">{controls}</MobileFilterDrawer>}
    />
  ) : (
    <FeatureHeader icon="Scale" title={t('Trial Balance')} subtitle={t('Debit and credit columns with period totals')} />
  )

  if (financeReports === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <ReportGap
          icon="Scale"
          title={t('Trial Balance')}
          collection={AGGREGATE_GAP.ledger}
          detail={t(
            'The trial balance is summed by the server over your whole organization. Connect the API to see it — no figures are estimated here.',
          )}
        />
      </div>
    )
  }

  if (report.isLoading) {
    return <Loading label={t('Loading the trial balance…')} />
  }
  if (report.isError || !data) {
    return <ErrorState description={report.error?.message} onRetry={() => void report.refetch()} />
  }

  const open = (r: Row) => {
    if (r.kind === 'account') navigate(ledgerHref({ accountId: r.accountId, from: data.from, to: data.to }))
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      {isMobile ? (
        <MobileTotals
          label="Totals"
          items={stats.map((stat) => ({ label: stat.label, value: stat.value, attention: stat.tone === 'warning' }))}
        />
      ) : (
        <>
          {controls}
          <StatRow stats={stats} />
        </>
      )}
      <ServerTotalsNote endpoint="GET /accounting/reports/trial-balance-by-period" />

      {!balanced && (
        <div className="flex items-center gap-2 rounded-lg border border-salis-orange/30 bg-salis-orange/[.06] px-4 py-3 text-[13px] text-body">
          <Icon name="AlertTriangle" size={16} className="flex-shrink-0 text-salis-orange-ink" />
          {t('The trial balance does not balance — total debits do not equal total credits.')}
        </div>
      )}
      {data.branchScoped && (
        <p className="text-[12px] text-muted">{t('Figures are your branch’s journal items only; organization opening balances are not included.')}</p>
      )}

      <DataTable
        caption="Trial balance report"
        columns={columns}
        rows={rows}
        rowKey={(r) => (r.kind === 'group' ? `g:${r.groupId}` : r.accountId)}
        onRowClick={open}
        footer={
          totals ? (
            <div className="flex items-center justify-between border-t-2 border-border px-6 py-3 text-[13px] font-bold text-heading">
              <span>{term('total')}</span>
              <span className="flex items-center gap-6">
                {amount(totals.initialHalalas, true)}
                {amount(totals.debitHalalas, true)}
                {amount(totals.creditHalalas, true)}
                {amount(totals.endHalalas, true)}
              </span>
            </div>
          ) : undefined
        }
        mobileCard={(r) => (
          <>
            <MobileCardHeader title={r.kind === 'group' ? `${r.codePrefixStart}–${r.codePrefixEnd}` : r.code} code />
            <MobileCardRow>{r.name}</MobileCardRow>
            <MobileCardRow label={term('initialBalance')}>{amount(r.initialHalalas, false)}</MobileCardRow>
            <MobileCardRow label={term('debit')}>{amount(r.debitHalalas, false)}</MobileCardRow>
            <MobileCardRow label={term('credit')}>{amount(r.creditHalalas, false)}</MobileCardRow>
            <MobileCardRow label={term('endBalance')}>{amount(r.endHalalas, true)}</MobileCardRow>
          </>
        )}
        empty={<EmptyState icon="Scale" title={t('No accounts found')} />}
      />
    </div>
  )
}
