import { Link } from 'react-router'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { KpiCard } from '@/components/ui/KpiCard'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { usePagedCollection } from '@/data/useCollection'
import {
  MemberRating,
  NetworkBadge,
  quotedPartsLabel,
  type Member,
  type NetworkRequest,
  type Quotation,
} from '@/screens/network/parts-network/bits'
import { Halalas, SourceNote } from '@/screens/portals/purchase/insights'

/** Marketplace (BLK-013 wave 2). Was an honest gap: the design's listings —
 *  parts "for sale" at invented prices from invented sellers — had no
 *  collection behind them.
 *
 *  There is still no listings table, and none is invented here. What this
 *  workshop's parts market actually consists of is already recorded in the
 *  parts network: the offers members made against its requests (pending
 *  quotations, with the price each member quoted), the parts members have asked
 *  it for (incoming requests), and the directory of who it trades with. This
 *  screen reads those four collections as they are — the same ones
 *  `PartsNetwork.tsx` and `PurchaseAgentQuotations` read — and every tile is
 *  the server's own `page.total` for its filter, not a count of rows held
 *  here. Acting on an offer (accepting it) stays on the Parts Network
 *  quotations screen, which owns that transaction. */
const PREVIEW = { pageSize: 25 }

export function PartsMarketplace() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()

  const offers = usePagedCollection('partsNetworkQuotations', { ...PREVIEW, filter: { status: 'pending' }, sort: 'unitPriceHalalas:asc' })
  const wanted = usePagedCollection('partsNetworkRequests', { ...PREVIEW, filter: { direction: 'incoming', status: 'open' } })
  const asking = usePagedCollection('partsNetworkRequests', { pageSize: 200, filter: { direction: 'outgoing' } })
  const members = usePagedCollection('partsNetworkMembers', { ...PREVIEW, filter: { status: 'active' } })

  const header = isMobile ? (
    <MobilePageHeader icon="Store" title={t('Marketplace')} subtitle={t('Parts marketplace')} />
  ) : (
    <PageHeader icon="Store" title={t('Marketplace')} subtitle={t('Parts marketplace')} />
  )
  const shell = isMobile
    ? 'flex animate-fade-up flex-col gap-4 motion-reduce:animate-none'
    : 'flex animate-fade-up flex-col gap-6 motion-reduce:animate-none'

  const failed = [offers, wanted, members].find((q) => q.isError)
  if (failed) {
    return (
      <div className={shell}>
        {header}
        <ErrorState description={failed.error?.message} onRetry={() => void failed.refetch()} />
      </div>
    )
  }

  /* The request each offer answers, for its part name. Outgoing requests are
   * this workshop's own asks; an offer always answers one of them. */
  const requestById = new Map<string, NetworkRequest>()
  for (const request of asking.data?.rows ?? []) {
    if (request._id) requestById.set(request._id, request)
  }

  const total = (q: { data?: { page: { total: number } } }) => (q.data ? String(q.data.page.total) : '—')
  const kpis = [
    { label: t('Offers on your requests'), value: total(offers), icon: 'Tag', bg: 'var(--tint-orange)', fg: 'var(--salis-orange)' },
    { label: t('Parts members want'), value: total(wanted), icon: 'PackageSearch', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
    { label: t('Active members'), value: total(members), icon: 'Building2', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
  ]

  const offerColumns: Column<Quotation>[] = [
    /* The part the quote prices, named from its own line: a quote pricing only
     * line 2 of a request is labelled with line 2's part, not the header's. */
    { header: t('Part'), cell: (q) => quotedPartsLabel(q, requestById.get(q.requestId), t) ?? <span className="text-muted">{t('Unknown request')}</span> },
    { header: t('Member'), cell: (q) => q.memberName },
    /* Several part lines: a price and an availability per line, so the
     * single figures read «By line» and the total is the quote's. */
    { header: t('Unit Price'), cell: (q) => (q.lines.length > 1 ? t('By line') : <Halalas value={q.unitPriceHalalas} />) },
    { header: t('Available'), cell: (q) => (q.lines.length > 1 ? t('By line') : q.qtyAvailable) },
    { header: t('Total'), cell: (q) => <Halalas value={q.totalHalalas} /> },
    { header: t('Lead Time'), cell: (q) => (q.leadTimeDays == null ? '—' : `${q.leadTimeDays} ${t('days')}`) },
    { header: t('Condition'), cell: (q) => <NetworkBadge dictionary="condition" value={q.condition} /> },
  ]

  const wantedColumns: Column<NetworkRequest>[] = [
    { header: t('Request'), cell: (r) => r.code, code: true },
    { header: t('Member'), cell: (r) => r.memberName ?? '—' },
    { header: t('Part'), cell: (r) => r.partName },
    { header: t('Quantity'), cell: (r) => r.qty },
    { header: t('Urgency'), cell: (r) => <NetworkBadge dictionary="urgency" value={r.urgency} /> },
  ]

  const memberColumns: Column<Member>[] = [
    { header: t('Member'), cell: (m) => m.name },
    { header: t('Type'), cell: (m) => <NetworkBadge dictionary="memberKind" value={m.kind} /> },
    { header: t('City'), cell: (m) => m.city ?? '—' },
    { header: t('Rating'), cell: (m) => <MemberRating rating={m.rating} /> },
  ]

  return (
    <div className={shell}>
      {header}
      <SourceNote>
        {t('Nothing here is a listing someone typed in: offers are quotations members recorded against your requests, and wanted parts are requests members sent you. Accept an offer on the Parts Network quotations screen.')}
      </SourceNote>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        {kpis.map((k) => (
          <KpiCard key={k.label} {...k} />
        ))}
      </div>

      <section className="flex flex-col gap-2" aria-label={t('Offers on your requests')}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="m-0 text-[15px] font-semibold text-heading">{t('Offers on your requests')}</h2>
          <Link to="/parts-network/quotations" className="text-[13px] font-medium text-salis-blue">
            {t('Open quotations')}
          </Link>
        </div>
        <DataTable
          caption="Pending offers"
          columns={offerColumns}
          rows={offers.data?.rows ?? []}
          loading={offers.isLoading}
          rowKey={(q) => q._id ?? q.code}
          empty={<EmptyState icon="Tag" title={t('No pending offers')} description={t('Offers appear when a member quotes on one of your requests.')} />}
          mobileCard={(q) => (
            <>
              <MobileCardHeader title={quotedPartsLabel(q, requestById.get(q.requestId), t) ?? q.code} trailing={<Halalas value={q.totalHalalas} />} />
              <MobileCardRow label={t('Member')}>{q.memberName}</MobileCardRow>
              <MobileCardRow label={t('Available')}>{q.lines.length > 1 ? t('By line') : q.qtyAvailable}</MobileCardRow>
            </>
          )}
        />
      </section>

      <section className="flex flex-col gap-2" aria-label={t('Parts members want')}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="m-0 text-[15px] font-semibold text-heading">{t('Parts members want')}</h2>
          <Link to="/parts-network/incoming" className="text-[13px] font-medium text-salis-blue">
            {t('Open incoming requests')}
          </Link>
        </div>
        <DataTable
          caption="Parts members want"
          columns={wantedColumns}
          rows={wanted.data?.rows ?? []}
          loading={wanted.isLoading}
          rowKey={(r) => r._id ?? r.code}
          empty={<EmptyState icon="PackageSearch" title={t('No open requests from members')} />}
          mobileCard={(r) => (
            <>
              <MobileCardHeader title={r.partName} trailing={<NetworkBadge dictionary="urgency" value={r.urgency} />} />
              <MobileCardRow label={t('Member')}>{r.memberName ?? '—'}</MobileCardRow>
              <MobileCardRow label={t('Quantity')}>{r.qty}</MobileCardRow>
            </>
          )}
        />
      </section>

      <section className="flex flex-col gap-2" aria-label={t('Active members')}>
        <h2 className="m-0 text-[15px] font-semibold text-heading">{t('Active members')}</h2>
        <DataTable
          caption="Active network members"
          columns={memberColumns}
          rows={members.data?.rows ?? []}
          loading={members.isLoading}
          rowKey={(m) => m._id ?? m.code}
          empty={<EmptyState icon="Building2" title={t('No active members')} />}
          mobileCard={(m) => (
            <>
              <MobileCardHeader title={m.name} trailing={<NetworkBadge dictionary="memberKind" value={m.kind} />} />
              <MobileCardRow label={t('City')}>{m.city ?? '—'}</MobileCardRow>
            </>
          )}
        />
      </section>
    </div>
  )
}
