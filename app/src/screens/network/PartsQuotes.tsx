import { useMemo, useState, type ReactNode } from 'react'
import { useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { KpiCard } from '@/components/ui/KpiCard'
import { useModal } from '@/components/ui/Modal'
import { Money } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { EmptyState, ErrorState, Loading, ReadOnlyNotice } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { useToast } from '@/components/ui/Toast'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import {
  partsNetwork,
  procurementInsights,
  RepositoryError,
  type PartsNetworkApi,
  type ProcurementInsightsApi,
} from '@/data/repository'
import { MAX_PAGE_SIZE, useCollection, useRecord } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { rowId } from '../registry/writes'
import { NetworkBadge, type NetworkRequest, type Quotation } from './parts-network/bits'
import { bestQuotation, coverageOf, coversRequest, type QuoteCoverage } from './parts-network/quotations-parts'
import { PartsStageHeader, partsFlowHrefs } from './parts-flow'

/** 2 · عروض الموردين · Supplier quotes — `PartsQuotes.dc.html`.
 *
 *  The network quotations for one parts request side by side: supplier, the
 *  quote total by the contract's rule (Σ min(requested, available) × price
 *  over the priced lines — what accepting orders), how many of the request's
 *  part lines it prices with a short or not-quoted tag, lead time, condition,
 *  warranty. «Selected» lists the chosen quote's price for every line. The user picks one and accepts it —
 *  the screen's one orange action — which goes to `POST
 *  /parts-network/quotations/:id/accept`: the server rejects the siblings,
 *  moves the request to `ordered` and raises the order in one transaction.
 *  Accepting commits money, so it needs `network:a`; without the live server
 *  (`partsNetwork` null on the fixtures) the screen says so instead of offering
 *  a button that cannot work.
 *
 *  The last price this workshop paid for the part comes from `GET
 *  /procurement/reports/price-compare` when the API is live — a server figure,
 *  never one derived from the quotations on screen.
 *
 *  `api` and `insights` are injected only by tests. */
export function PartsQuotes({
  api: injectedApi,
  insights: injectedInsights,
}: {
  api?: PartsNetworkApi | null
  insights?: ProcurementInsightsApi | null
} = {}) {
  const { t } = usePreferences()
  const { can } = useSession()
  const { confirm } = useModal()
  const toast = useToast()
  const isMobile = useIsMobile()
  const { requestId = '' } = useParams()
  const api = injectedApi === undefined ? partsNetwork : injectedApi
  const insights = injectedInsights === undefined ? procurementInsights : injectedInsights

  const request = useRecord('partsNetworkRequests', requestId, { naturalKey: (row) => row.code })
  const requestKey = request.data ? rowId(request.data) : undefined
  const quotations = useCollection(
    'partsNetworkQuotations',
    { filter: { requestId: requestKey ?? '' }, pageSize: MAX_PAGE_SIZE },
    { enabled: Boolean(requestKey) },
  )
  const compare = useQuery({
    queryKey: ['procurement-price-compare'],
    queryFn: () => insights!.priceCompare(),
    enabled: Boolean(insights),
  })
  const lastPaid =
    compare.data?.requests.find((row) => row._id === requestKey || row.code === request.data?.code)
      ?.lastPurchasePriceHalalas ?? null

  const rows = useMemo(
    () => (quotations.data ?? []).filter((q) => q.requestId === requestKey),
    [quotations.data, requestKey],
  )
  const requestRow = request.data
  const best = useMemo(() => bestQuotation(rows, requestRow), [rows, requestRow])
  const coverage = useMemo(() => {
    const map = new Map<Quotation, QuoteCoverage | null>()
    for (const q of rows) map.set(q, coverageOf(q, requestRow))
    return map
  }, [rows, requestRow])
  const totalOf = (q: Quotation) => coverage.get(q)?.totalHalalas ?? q.totalHalalas
  const [picked, setPicked] = useState<string | null>(null)
  const selectedId = picked ?? (best ? rowId(best) ?? null : null)
  const selected = rows.find((q) => rowId(q) === selectedId) ?? null
  const [accepting, setAccepting] = useState(false)

  const mayAccept = can('network', 'a')
  const pending = rows.filter((q) => q.status === 'pending')
  /* The lowest total among the open quotes that price every line in full: a
   * quote leaving a part out is cheaper only because it sells less. */
  const coveringTotals = pending.filter((q) => coversRequest(coverage.get(q) ?? null)).map(totalOf)
  const lowest = coveringTotals.length ? Math.min(...coveringTotals) : null
  const fastest = pending
    .map((q) => q.leadTimeDays)
    .filter((days): days is number => days !== null)
    .reduce<number | null>((min, days) => (min === null || days < min ? days : min), null)

  async function accept() {
    if (!api || !selected) return
    const id = rowId(selected)
    if (!id) return
    const agreed = await confirm({
      title: 'Accept Quotation?',
      description: 'Accepting places the order with this member and rejects every other quotation on the request.',
      subject: selected.code,
      confirmLabel: 'Accept & Order',
      variant: 'lifecycle',
    })
    if (!agreed) return
    setAccepting(true)
    try {
      const result = await api.acceptQuotation(id)
      await Promise.all([quotations.refetch(), request.refetch()])
      toast.show({ title: t('Order placed'), description: `${result.order.code} — ${selected.memberName}` })
    } catch (cause) {
      toast.show({
        title: t('Could not accept quotation'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setAccepting(false)
    }
  }

  const blockedReason = !api
    ? t('Accepting a quotation places the order and rejects the others in one server transaction, so it needs a live connection.')
    : !mayAccept
      ? t('Placing an order against a quotation needs approval authority on the network.')
      : !selected || selected.status !== 'pending'
        ? t('Choose a pending quotation to accept.')
        : null

  const primary = (
    <Button
      size={isMobile ? 'lg' : 'md'}
      className={isMobile ? 'flex-1' : undefined}
      loading={accepting}
      disabled={Boolean(blockedReason)}
      onClick={() => void accept()}
    >
      <Icon name="Check" size={16} />
      <Bilingual en="Accept & Order" inline />
    </Button>
  )

  const chooser = (q: Quotation) => {
    const id = rowId(q) ?? q.code
    return (
      <input
        type="radio"
        name="parts-quote-choice"
        className="h-5 w-5 accent-salis-blue"
        checked={selectedId === id}
        disabled={q.status !== 'pending'}
        aria-label={`${t('Choose quotation')} ${q.code} — ${q.memberName}`}
        onChange={() => setPicked(id)}
      />
    )
  }

  const columns: Column<Quotation>[] = [
    { header: 'Choose', cell: chooser },
    {
      header: 'Supplier',
      cell: (q) => (
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="font-semibold text-heading">{q.memberName}</span>
          <MonoId id={q.code} className="text-xs" />
        </div>
      ),
    },
    {
      header: 'Quote total',
      kind: 'money',
      sortKey: 'price',
      sortValue: totalOf,
      cell: (q) => (
        <span className="inline-flex flex-col items-end gap-1">
          <Money halalas={totalOf(q)} className="font-semibold text-heading" />
          {q.status === 'pending' && lowest !== null && coversRequest(coverage.get(q) ?? null) && totalOf(q) === lowest ? (
            <StatusChip tone="progress">{t('Lowest price')}</StatusChip>
          ) : null}
        </span>
      ),
    },
    { header: 'Part lines', cell: (q) => <CoverageCell coverage={coverage.get(q) ?? null} /> },
    {
      header: 'Lead time',
      sortKey: 'lead',
      sortValue: (q) => q.leadTimeDays ?? Number.MAX_SAFE_INTEGER,
      cell: (q) => (q.leadTimeDays == null ? '—' : `${q.leadTimeDays} ${t('days')}`),
    },
    { header: 'Condition', cell: (q) => <NetworkBadge dictionary="condition" value={q.condition} /> },
    {
      header: 'Warranty',
      cell: (q) => (q.warrantyMonths == null ? t('None stated') : `${q.warrantyMonths} ${t('months')}`),
    },
    { header: 'Status', cell: (q) => <NetworkBadge dictionary="quotationStatus" value={q.status} /> },
  ]

  const header = (
    <PartsStageHeader
      stage="Supplier quotes"
      title="Supplier quotes"
      titleEn="Supplier quotes"
      back={{ to: '/parts-network/requests', label: 'Back to parts requests' }}
      hrefs={partsFlowHrefs({ requestId: requestRow?.code ?? requestId })}
      identity={
        requestRow ? (
          <>
            <MonoId id={requestRow.code} />
            <span className="font-semibold text-heading">{requestRow.partName}</span>
            {requestRow.lineCount > 1 ? (
              <span className="text-muted">{t('+%n more').replace('%n', String(requestRow.lineCount - 1))}</span>
            ) : null}
            {requestRow.partSku ? (
              <MonoId id={requestRow.partSku} to={`/parts/${encodeURIComponent(requestRow.partSku)}`} />
            ) : null}
            <span className="text-muted">
              {t('Qty')}: <span dir="ltr" className="font-mono">{requestRow.qty}</span>
            </span>
            {requestRow.jobCode ? (
              <MonoId id={requestRow.jobCode} to={`/job-card-detail?id=${encodeURIComponent(requestRow.jobCode)}`} />
            ) : null}
            <NetworkBadge dictionary="requestStatus" value={requestRow.status} />
          </>
        ) : null
      }
    />
  )

  if (request.isLoading) {
    return (
      <>
        {header}
        <Card>
          <Loading label="Loading the parts request" />
        </Card>
      </>
    )
  }
  if (request.isError) {
    return (
      <>
        {header}
        <Card padded>
          <ErrorState title={t("Couldn't load the parts request")} onRetry={request.refetch} />
        </Card>
      </>
    )
  }
  if (!requestRow) {
    return (
      <>
        {header}
        <Card padded>
          <EmptyState
            icon="FileText"
            title="Parts request not found"
            description="No parts request with this number is visible to you."
          />
        </Card>
      </>
    )
  }

  return (
    <>
      {header}
      <div className="grid grid-cols-2 gap-3 desktop:grid-cols-4">
        <KpiCard label={t('Quotes received')} labelEn="Quotes received" value={rows.length} context={`${pending.length} ${t('pending')}`} />
        <KpiCard
          label={t('Lowest price')}
          labelEn="Lowest price"
          value={lowest === null ? '—' : <Money halalas={lowest} />}
          context={t('Pending quotes covering the whole request')}
        />
        <KpiCard
          label={t('Fastest lead time')}
          labelEn="Fastest lead time"
          value={fastest === null ? '—' : `${fastest} ${t('days')}`}
          context={t('Among pending quotes')}
        />
        <KpiCard
          label={t('Last price paid')}
          labelEn="Last price paid"
          value={lastPaid === null ? '—' : <Money halalas={lastPaid} />}
          context={
            insights
              ? t('From the last purchase order for this part')
              : t('Read from the live API; not available in this build')
          }
        />
      </div>

      <div className="flex flex-wrap gap-6">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col">
      <Card padded className="flex flex-col gap-4">
            <CardHeader icon="Scale" title={<Bilingual en="Compare quotations" inline />} />
            {quotations.isError ? (
              <ErrorState title={t("Couldn't load the quotations")} onRetry={() => void quotations.refetch()} />
            ) : (
              <DataTable
                caption="Supplier quotations for this request"
                columns={columns}
                rows={rows}
                rowKey={(q) => rowId(q) ?? q.code}
                loading={quotations.isLoading}
                minWidth={880}
                empty={
                  <EmptyState
                    icon="FileText"
                    title="No quotations yet"
                    description="Quotes appear here once a member answers one of your requests."
                  />
                }
                mobileCard={(q) => (
                  <>
                    <MobileCardHeader
                      leading={chooser(q)}
                      title={q.memberName}
                      trailing={<NetworkBadge dictionary="quotationStatus" value={q.status} />}
                    />
                    <MobileCardRow label="Quote total">
                      <Money halalas={totalOf(q)} />
                    </MobileCardRow>
                    <MobileCardRow label="Part lines">
                      <CoverageCell coverage={coverage.get(q) ?? null} />
                    </MobileCardRow>
                    <MobileCardRow label="Lead time">
                      {q.leadTimeDays == null ? '—' : `${q.leadTimeDays} ${t('days')}`}
                    </MobileCardRow>
                    <MobileCardRow label="Condition">
                      <NetworkBadge dictionary="condition" value={q.condition} />
                    </MobileCardRow>
                    <MobileCardRow label="Warranty">
                      {q.warrantyMonths == null ? t('None stated') : `${q.warrantyMonths} ${t('months')}`}
                    </MobileCardRow>
                  </>
                )}
              />
            )}
              </Card>
        </div>
        <aside className="flex min-w-0 flex-[1_1_320px] flex-col">
          <SelectedQuote
            quotation={selected}
            request={requestRow}
            coverage={selected ? (coverage.get(selected) ?? null) : null}
            primary={isMobile ? null : primary}
            blockedReason={blockedReason}
          />
        </aside>
      </div>

      {isMobile ? <BottomActionBar>{primary}</BottomActionBar> : null}
    </>
  )
}

/** How much of the request a quote prices: «2 of 3 lines priced», with a
 *  short or not-quoted tag when any line is. Unknown without the request. */
function CoverageCell({ coverage }: { coverage: QuoteCoverage | null }) {
  const { t } = usePreferences()
  if (!coverage) return <span className="text-muted">—</span>
  const priced = coverage.lines.length - coverage.missingLines
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span>
        {t('%q of %n lines priced').replace('%q', String(priced)).replace('%n', String(coverage.lines.length))}
      </span>
      {coverage.shortLines > 0 ? <StatusChip tone="attention">{t('Short of request')}</StatusChip> : null}
      {coverage.missingLines > 0 ? <StatusChip tone="neutral">{t('Not quoted')}</StatusChip> : null}
    </span>
  )
}

/** «العرض المختار · Selected»: the quotation the orange action will accept,
 *  priced line by line, and the order total — min(requested, available) × the
 *  unit price of every priced line, which is what accepting orders. A network
 *  order carries no VAT line, so none is previewed here. */
function SelectedQuote({
  quotation,
  request,
  coverage,
  primary,
  blockedReason,
}: {
  quotation: Quotation | null
  request: NetworkRequest | undefined
  coverage: QuoteCoverage | null
  primary: ReactNode
  blockedReason: string | null
}) {
  const { t } = usePreferences()
  const partOf = new Map((request?.lines ?? []).map((line) => [line.id, line.partName]))
  return (
    <Card padded className="flex flex-col gap-4">
      <CardHeader icon="Check" title={<Bilingual en="Selected" inline />} />
      {quotation ? (
        <dl className="m-0 flex flex-col gap-2 text-sm">
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-muted">{t('Supplier')}</dt>
            <dd className="m-0 font-semibold text-heading">{quotation.memberName}</dd>
          </div>
          {(coverage?.lines ?? []).map((line) => (
            <div key={line.requestLineId} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <dt className="text-muted">{partOf.get(line.requestLineId) ?? '—'}</dt>
              <dd className="m-0 inline-flex flex-wrap items-baseline justify-end gap-1.5">
                {line.unitPriceHalalas === null ? null : (
                  <>
                    <Money halalas={line.unitPriceHalalas} />
                    <span dir="ltr" className="font-mono text-muted">
                      × {line.orderableQty}
                    </span>
                  </>
                )}
                {line.state === 'short' ? <StatusChip tone="attention">{t('Short of request')}</StatusChip> : null}
                {line.state === 'not_quoted' ? <StatusChip tone="neutral">{t('Not quoted')}</StatusChip> : null}
              </dd>
            </div>
          ))}
          <div className="flex items-baseline justify-between gap-3 border-t border-border pt-2">
            <dt className="font-semibold text-heading">{t('Order total')}</dt>
            <dd className="m-0">
              <Money halalas={coverage?.totalHalalas ?? quotation.totalHalalas} className="font-semibold text-heading" />
            </dd>
          </div>
        </dl>
      ) : (
        <p className="m-0 text-sm text-muted">{t('Choose a pending quotation to accept.')}</p>
      )}
      {blockedReason ? <ReadOnlyNotice message={blockedReason} /> : null}
      {primary}
    </Card>
  )
}
