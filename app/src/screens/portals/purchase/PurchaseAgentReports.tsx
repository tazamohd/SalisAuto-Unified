import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { PageHeader } from '@/components/ui/PageHeader'
import { formatSar } from '@/components/ui/Money'
import { usePreferences } from '@/providers/PreferencesProvider'
import { procurementInsights, type ProcurementSummary } from '@/data/repository'
import { Halalas, LiveOnlyNotice, SourceNote, daysFromMinutes } from './insights'

/** Procurement Reports (BLK-013 wave 2). Was an honest gap: every report and
 *  KPI ("Monthly Spend Summary: 284,500 SAR") was a fixture.
 *
 *  `GET /procurement/reports/summary` aggregates the recorded orders on the
 *  server (§A10) — never a sum of the page this screen happens to hold:
 *
 *   - committed spend: VAT-inclusive totals of purchase orders from `approved`
 *     onwards, by supplier and by UTC calendar month of approval; drafts are
 *     counted apart and never added in;
 *   - lead time: `ordered → received` on orders that have fully arrived, per
 *     supplier; an order received without a recorded order date is counted,
 *     not guessed at;
 *   - parts-network spend by member, for roles that can see the network.
 *
 *  No savings figure and no supplier score: the server says
 *  `savingsTracked: false`, because a saving needs a reference price nobody
 *  records and a score would be a weighting this code would have to invent. */
export function PurchaseAgentReports() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const summary = useQuery({
    queryKey: ['procurement', 'summary', from, to],
    queryFn: () => procurementInsights!.summary({ from: from || undefined, to: to || undefined }),
    enabled: procurementInsights !== null,
  })

  const header = isMobile ? (
    <MobilePageHeader icon="BarChart3" title="Procurement Reports" subtitle="Committed spend and supplier lead time" />
  ) : (
    <PageHeader icon="BarChart3" title={t('Procurement Reports')} subtitle={t('Committed spend and supplier lead time')} />
  )

  if (procurementInsights === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <LiveOnlyNotice endpoint="procurement/reports/summary" />
      </div>
    )
  }

  const data = summary.data
  const kpis = data
    ? [
        { label: t('Committed spend'), value: formatSar(data.committed.totalHalalas / 100), icon: 'Coins', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)', mono: true },
        { label: t('Committed orders'), value: String(data.committed.orders), icon: 'ShoppingCart', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
        {
          label: t('Average lead time (days)'),
          value: daysFromMinutes(data.leadTime.avgMinutes),
          icon: 'Timer',
          bg: 'var(--tint-orange)',
          fg: 'var(--salis-orange)',
          mono: true,
        },
        { label: t('Drafts not counted'), value: String(data.draftsExcluded.orders), icon: 'FilePen', bg: 'var(--tint-neutral)', fg: 'var(--text-muted)' },
      ]
    : []

  type Supplier = ProcurementSummary['bySupplier'][number]
  type Month = ProcurementSummary['byMonth'][number]
  type Lead = ProcurementSummary['leadTime']['bySupplier'][number]
  type Member = NonNullable<ProcurementSummary['network']>['byMember'][number]

  const supplierColumns: Column<Supplier>[] = [
    { header: t('Supplier'), cell: (s) => s.supplierName },
    { header: t('Orders'), cell: (s) => s.orders },
    { header: t('Committed'), cell: (s) => <Halalas value={s.totalHalalas} /> },
  ]
  const monthColumns: Column<Month>[] = [
    { header: t('Month'), cell: (m) => m.month, code: true },
    { header: t('Orders'), cell: (m) => m.orders },
    { header: t('Committed'), cell: (m) => <Halalas value={m.totalHalalas} /> },
  ]
  const leadColumns: Column<Lead>[] = [
    { header: t('Supplier'), cell: (l) => l.supplierName },
    { header: t('Orders received'), cell: (l) => l.samples },
    { header: t('Average (days)'), cell: (l) => <span dir="ltr" className="font-mono">{daysFromMinutes(l.avgMinutes)}</span> },
    { header: t('Fastest (days)'), cell: (l) => <span dir="ltr" className="font-mono">{daysFromMinutes(l.minMinutes)}</span> },
    { header: t('Slowest (days)'), cell: (l) => <span dir="ltr" className="font-mono">{daysFromMinutes(l.maxMinutes)}</span> },
  ]
  const memberColumns: Column<Member>[] = [
    { header: t('Member'), cell: (m) => m.memberName },
    { header: t('Orders'), cell: (m) => m.orders },
    { header: t('Total'), cell: (m) => <Halalas value={m.totalHalalas} /> },
  ]

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}

      <div className={isMobile ? 'grid grid-cols-2 gap-3' : 'flex flex-wrap items-end gap-3'}>
        <label className="flex min-w-0 flex-col gap-1 text-[12.5px] text-muted">
          {t('From')}
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label={t('Report from date')} className={isMobile ? 'w-full' : 'w-44'} />
        </label>
        <label className="flex min-w-0 flex-col gap-1 text-[12.5px] text-muted">
          {t('To')}
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label={t('Report to date')} className={isMobile ? 'w-full' : 'w-44'} />
        </label>
      </div>

      <SourceNote>
        {t('Totals are summed by the server over every recorded order in the range, VAT included, dated by approval. Months are calendar months in UTC. No savings figure is shown: nothing records the price that would otherwise have been paid.')}
      </SourceNote>

      {summary.isError ? (
        <ErrorState description={summary.error?.message} onRetry={() => void summary.refetch()} />
      ) : summary.isLoading || !data ? (
        <Loading label={t('Loading reports...')} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            {kpis.map((k) => (
              <KpiCard key={k.label} {...k} />
            ))}
          </div>

          <section className="flex flex-col gap-2" aria-label={t('Committed spend by supplier')}>
            <h2 className="m-0 text-[15px] font-semibold text-heading">{t('Committed spend by supplier')}</h2>
            <DataTable
              caption="Committed spend by supplier"
              columns={supplierColumns}
              rows={data.bySupplier}
              rowKey={(s) => `${s.supplierId ?? ''}:${s.supplierName}`}
              empty={<EmptyState icon="Coins" title={t('No committed orders in this range')} />}
              mobileCard={(s) => (
                <>
                  <MobileCardHeader title={s.supplierName} trailing={<Halalas value={s.totalHalalas} />} />
                  <MobileCardRow label={t('Orders')}>{s.orders}</MobileCardRow>
                </>
              )}
            />
          </section>

          <section className="flex flex-col gap-2" aria-label={t('Committed spend by month')}>
            <h2 className="m-0 text-[15px] font-semibold text-heading">{t('Committed spend by month')}</h2>
            <DataTable
              caption="Committed spend by month"
              columns={monthColumns}
              rows={data.byMonth}
              rowKey={(m) => m.month}
              empty={<EmptyState icon="CalendarClock" title={t('No committed orders in this range')} />}
              mobileCard={(m) => (
                <>
                  <MobileCardHeader title={m.month} code trailing={<Halalas value={m.totalHalalas} />} />
                  <MobileCardRow label={t('Orders')}>{m.orders}</MobileCardRow>
                </>
              )}
            />
          </section>

          <section className="flex flex-col gap-2" aria-label={t('Lead time from order to receipt')}>
            <h2 className="m-0 text-[15px] font-semibold text-heading">{t('Lead time from order to receipt')}</h2>
            <DataTable
              caption="Lead time from order to receipt"
              columns={leadColumns}
              rows={data.leadTime.bySupplier}
              rowKey={(l) => `${l.supplierId ?? ''}:${l.supplierName}`}
              empty={
                <EmptyState
                  icon="Timer"
                  title={t('No fully received orders in this range')}
                  description={t('Lead time is measured once an order with a recorded order date has fully arrived.')}
                />
              }
              mobileCard={(l) => (
                <>
                  <MobileCardHeader title={l.supplierName} />
                  <MobileCardRow label={t('Average (days)')}>{daysFromMinutes(l.avgMinutes)}</MobileCardRow>
                  <MobileCardRow label={t('Orders received')}>{l.samples}</MobileCardRow>
                </>
              )}
            />
            {data.leadTime.receivedWithoutOrderDate > 0 ? (
              <p className="m-0 text-[12.5px] text-muted">
                {t('Received orders with no recorded order date, left out of the lead time:')}{' '}
                <span dir="ltr" className="font-mono">{data.leadTime.receivedWithoutOrderDate}</span>
              </p>
            ) : null}
          </section>

          {data.network ? (
            <section className="flex flex-col gap-2" aria-label={t('Parts-network spend by member')}>
              <h2 className="m-0 text-[15px] font-semibold text-heading">{t('Parts-network spend by member')}</h2>
              <DataTable
                caption="Parts-network spend by member"
                columns={memberColumns}
                rows={data.network.byMember}
                rowKey={(m) => `${m.memberId ?? ''}:${m.memberName}`}
                empty={<EmptyState icon="Route" title={t('No parts-network orders in this range')} />}
                mobileCard={(m) => (
                  <>
                    <MobileCardHeader title={m.memberName} trailing={<Halalas value={m.totalHalalas} />} />
                    <MobileCardRow label={t('Orders')}>{m.orders}</MobileCardRow>
                  </>
                )}
              />
            </section>
          ) : null}
        </>
      )}
    </div>
  )
}
