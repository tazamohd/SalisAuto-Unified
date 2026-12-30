import { useQuery } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { KpiCard } from '@/components/ui/KpiCard'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { PageHeader } from '@/components/ui/PageHeader'
import { usePreferences } from '@/providers/PreferencesProvider'
import { procurementInsights, type PriceCompareQuotation, type PriceCompareRequest } from '@/data/repository'
import { NetworkBadge } from '@/screens/network/parts-network/bits'
import { DateCell, Halalas, LiveOnlyNotice, SourceNote } from './insights'

/** Price Compare (BLK-013 wave 2). Was an honest gap: its supplier-by-supplier
 *  price grid was a fixture.
 *
 *  The recorded thing it should have compared is the quotations members sent
 *  against this workshop's outgoing parts-network requests — the collection
 *  `PurchaseAgentQuotations` already lists (its template: read-only, and
 *  accepting stays on the Parts Network screen that owns that transaction).
 *  `GET /procurement/reports/price-compare` groups them per request, cheapest
 *  first, and computes the lowest and highest *pending* price and the spread
 *  between them from the quotations themselves. The last purchase-order price
 *  recorded for the same SKU sits beside them as a reference — not a "saving",
 *  because nothing records what the price would otherwise have been. */
function RequestCard({ request, lastPriceIncluded }: { request: PriceCompareRequest; lastPriceIncluded: boolean }) {
  const { t } = usePreferences()
  /* The shortest lead time any member quoted — marked beside the server's own
   * `lowest` flag so the cheapest and the fastest offer both stand out. */
  const leadTimes = request.quotations.flatMap((q) => (q.leadTimeDays == null ? [] : [q.leadTimeDays]))
  const fastestDays = leadTimes.length > 0 ? Math.min(...leadTimes) : null
  const isFastest = (q: PriceCompareQuotation) => fastestDays !== null && q.leadTimeDays === fastestDays
  const lowestBadge = <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t('Lowest')}</Badge>
  const fastestBadge = <Badge background="var(--tint-bright)" color="var(--salis-bright-ink)">{t('Fastest')}</Badge>

  const columns: Column<PriceCompareQuotation>[] = [
    { header: t('Quotation'), cell: (q) => q.code, code: true },
    { header: t('Member'), cell: (q) => q.memberName },
    {
      header: t('Unit Price'),
      cell: (q) => (
        <span className="inline-flex items-center gap-2">
          <Halalas value={q.unitPriceHalalas} />
          {q.lowest ? lowestBadge : null}
        </span>
      ),
    },
    {
      header: t('Available'),
      cell: (q) => (
        <span className="inline-flex items-center gap-2">
          {q.qtyAvailable}
          {!q.coversQty ? <Badge background="var(--tint-orange)" color="var(--salis-orange)">{t('Short')}</Badge> : null}
        </span>
      ),
    },
    {
      header: t('Lead Time'),
      cell: (q) => (
        <span className="inline-flex items-center gap-2">
          {q.leadTimeDays == null ? '—' : `${q.leadTimeDays} ${t('days')}`}
          {isFastest(q) ? fastestBadge : null}
        </span>
      ),
    },
    { header: t('Condition'), cell: (q) => <NetworkBadge dictionary="condition" value={q.condition} /> },
    { header: t('Warranty'), cell: (q) => (q.warrantyMonths == null ? '—' : `${q.warrantyMonths} ${t('months')}`) },
    { header: t('Status'), cell: (q) => <NetworkBadge dictionary="quotationStatus" value={q.status} /> },
  ]

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="m-0 text-[15px] font-semibold text-heading">{request.partName}</h2>
          <p className="m-0 mt-0.5 flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
            <span dir="ltr" className="font-mono">{request.code}</span>
            {request.partSku ? <span dir="ltr" className="font-mono">{request.partSku}</span> : null}
            <span>
              {t('Quantity')}: {request.qty}
            </span>
            <NetworkBadge dictionary="requestStatus" value={request.status} />
          </p>
        </div>
        <dl className="m-0 grid grid-cols-3 gap-x-4 gap-y-1 text-[12.5px]">
          <dt className="text-muted">{t('Lowest pending')}</dt>
          <dt className="text-muted">{t('Spread')}</dt>
          <dt className="text-muted">{t('Last PO price')}</dt>
          <dd className="m-0"><Halalas value={request.lowestPendingHalalas} /></dd>
          <dd className="m-0"><Halalas value={request.spreadHalalas} /></dd>
          <dd className="m-0">
            {lastPriceIncluded ? <Halalas value={request.lastPurchasePriceHalalas} /> : <span className="text-muted">{t('Not shown')}</span>}
          </dd>
        </dl>
      </div>
      {request.neededBy ? (
        <p className="m-0 text-[12.5px] text-muted">
          {t('Needed by')} <DateCell value={request.neededBy} />
        </p>
      ) : null}
      <DataTable
        caption="Quotations compared"
        columns={columns}
        rows={request.quotations}
        rowKey={(q) => q._id}
        mobileCard={(q) => (
          <>
            <MobileCardHeader title={q.memberName} trailing={<NetworkBadge dictionary="quotationStatus" value={q.status} />} />
            {q.lowest || isFastest(q) ? (
              <div className="flex flex-wrap gap-2">
                {q.lowest ? lowestBadge : null}
                {isFastest(q) ? fastestBadge : null}
              </div>
            ) : null}
            <MobileCardRow label={t('Unit Price')}>
              <Halalas value={q.unitPriceHalalas} />
            </MobileCardRow>
            <MobileCardRow label={t('Available')}>
              <span className="inline-flex items-center gap-2">
                {q.qtyAvailable}
                {!q.coversQty ? <Badge background="var(--tint-orange)" color="var(--salis-orange)">{t('Short')}</Badge> : null}
              </span>
            </MobileCardRow>
            <MobileCardRow label={t('Lead Time')}>{q.leadTimeDays == null ? '—' : `${q.leadTimeDays} ${t('days')}`}</MobileCardRow>
            <MobileCardRow label={t('Condition')}>
              <NetworkBadge dictionary="condition" value={q.condition} />
            </MobileCardRow>
          </>
        )}
      />
    </Card>
  )
}

export function PurchaseAgentPriceCompare() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const compare = useQuery({
    queryKey: ['procurement', 'price-compare'],
    queryFn: () => procurementInsights!.priceCompare(),
    enabled: procurementInsights !== null,
  })

  const header = isMobile ? (
    <MobilePageHeader icon="Scale" title="Price Compare" subtitle="Quotations side by side, per request" />
  ) : (
    <PageHeader icon="Scale" title={t('Price Compare')} subtitle={t('Quotations side by side, per request')} />
  )

  if (procurementInsights === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <LiveOnlyNotice endpoint="procurement/reports/price-compare" />
      </div>
    )
  }
  if (compare.isError) {
    return <ErrorState description={compare.error?.message} onRetry={() => void compare.refetch()} />
  }

  const data = compare.data
  const requests = data?.requests ?? []
  const kpis = [
    { label: t('Requests compared'), value: String(data?.totals.requests ?? 0), icon: 'Scale', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
    { label: t('Quotations'), value: String(data?.totals.quotations ?? 0), icon: 'FileText', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
    { label: t('Pending'), value: String(data?.totals.pending ?? 0), icon: 'Clock', bg: 'var(--tint-orange)', fg: 'var(--salis-orange)' },
  ]

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      <SourceNote>
        {t('Prices are the quotations members recorded against your network requests. The last purchase-order price is shown for reference only — no saving is claimed. Accept a quotation on the Parts Network quotations screen.')}
      </SourceNote>

      {compare.isLoading || !data ? (
        <Loading label={t('Loading quotations...')} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
            {kpis.map((k) => (
              <KpiCard key={k.label} {...k} />
            ))}
          </div>
          {requests.length === 0 ? (
            <Card className="p-6">
              <EmptyState icon="Scale" title={t('Nothing to compare yet')} description={t('Requests appear here once a member has quoted on them.')} />
            </Card>
          ) : (
            requests.map((request) => (
              <RequestCard key={request._id} request={request} lastPriceIncluded={data.lastPurchasePriceIncluded} />
            ))
          )}
          {data.truncated ? (
            <p className="m-0 text-[12.5px] text-muted">{t('Showing the 100 most recent requests with quotations.')}</p>
          ) : null}
        </>
      )}
    </div>
  )
}
