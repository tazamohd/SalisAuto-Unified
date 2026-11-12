import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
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
  workshopSupplierApi,
} from '@/data/repository'
import { MAX_PAGE_SIZE, useCollection, useRecord } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { rowId } from '../registry/writes'
import { NetworkBadge, type Quotation } from './parts-network/bits'
import { PartsStageHeader, partsFlowHrefs } from './parts-flow'

/** The pending quotation to preselect: the cheapest that covers the requested
 *  quantity, else the cheapest of all. Ties go to the shorter lead time. */
export function bestQuotation(quotations: readonly Quotation[], qty: number): Quotation | undefined {
  const pending = quotations.filter((q) => q.status === 'pending')
  const byPrice = (a: Quotation, b: Quotation) =>
    a.unitPriceHalalas - b.unitPriceHalalas || (a.leadTimeDays ?? Infinity) - (b.leadTimeDays ?? Infinity)
  const covering = pending.filter((q) => q.qtyAvailable >= qty).sort(byPrice)
  return covering[0] ?? pending.slice().sort(byPrice)[0]
}

/** 2 · عروض الموردين · Supplier quotes — `PartsQuotes.dc.html`.
 *
 *  The network quotations for one parts request side by side: supplier, unit
 *  price, lead time, condition, warranty. The user picks one and accepts it —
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
  const navigate = useNavigate()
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
  const qty = request.data?.qty ?? 1
  const best = useMemo(() => bestQuotation(rows, qty), [rows, qty])
  const [picked, setPicked] = useState<string | null>(null)
  const selectedId = picked ?? (best ? rowId(best) ?? null : null)
  const selected = rows.find((q) => rowId(q) === selectedId) ?? null
  const [accepting, setAccepting] = useState(false)

  const mayAccept = can('network', 'a')
  const pending = rows.filter((q) => q.status === 'pending')
  const lowest = pending.length ? Math.min(...pending.map((q) => q.unitPriceHalalas)) : null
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
      header: 'Unit price',
      kind: 'money',
      sortKey: 'price',
      sortValue: (q) => q.unitPriceHalalas,
      cell: (q) => (
        <span className="inline-flex flex-col items-end gap-1">
          <Money halalas={q.unitPriceHalalas} className="font-semibold text-heading" />
          {q.status === 'pending' && q.unitPriceHalalas === lowest ? (
            <StatusChip tone="progress">{t('Lowest price')}</StatusChip>
          ) : null}
        </span>
      ),
    },
    {
      header: 'Available',
      cell: (q) => (
        <span className="inline-flex items-center gap-2">
          <span dir="ltr" className="font-mono">{q.qtyAvailable}</span>
          {q.qtyAvailable < qty ? <StatusChip tone="attention">{t('Short of request')}</StatusChip> : null}
        </span>
      ),
    },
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

  const requestRow = request.data
  const partnerOffersHref =
    workshopSupplierApi && can('network', 'v')
      ? `/parts-supplier-offers?request=${encodeURIComponent(requestRow?.code ?? requestId)}`
      : null
  const header = (
    <PartsStageHeader
      stage="Supplier quotes"
      title="Supplier quotes"
      titleEn="Supplier quotes"
      back={{ to: '/parts-network/requests', label: 'Back to parts requests' }}
      hrefs={partsFlowHrefs({ requestId: requestRow?.code ?? requestId })}
      secondaryActions={
        partnerOffersHref ? (
          <Button variant="outline" size="md" onClick={() => navigate(partnerOffersHref)}>
            <Icon name="Scale" size={16} />
            <Bilingual en="Partner supplier offers" inline />
          </Button>
        ) : undefined
      }
      identity={
        requestRow ? (
          <>
            <MonoId id={requestRow.code} />
            <span className="font-semibold text-heading">{requestRow.partName}</span>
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
          context={t('Per unit, pending quotes')}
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
                    <MobileCardRow label="Unit price">
                      <Money halalas={q.unitPriceHalalas} />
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
          <SelectedQuote quotation={selected} qty={qty} primary={isMobile ? null : primary} blockedReason={blockedReason} />
        </aside>
      </div>

      {isMobile ? <BottomActionBar>{primary}</BottomActionBar> : null}
    </>
  )
}

/** «العرض المختار · Selected»: the quotation the orange action will accept,
 *  and what it costs before VAT. VAT and the order total are the server's,
 *  computed when the order is raised, so they are not previewed here. */
function SelectedQuote({
  quotation,
  qty,
  primary,
  blockedReason,
}: {
  quotation: Quotation | null
  qty: number
  primary: ReactNode
  blockedReason: string | null
}) {
  const { t } = usePreferences()
  return (
    <Card padded className="flex flex-col gap-4">
      <CardHeader icon="Check" title={<Bilingual en="Selected" inline />} />
      {quotation ? (
        <dl className="m-0 flex flex-col gap-2 text-sm">
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-muted">{t('Supplier')}</dt>
            <dd className="m-0 font-semibold text-heading">{quotation.memberName}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-muted">{t('Unit price')}</dt>
            <dd className="m-0">
              <Money halalas={quotation.unitPriceHalalas} /> <span dir="ltr" className="font-mono text-muted">× {qty}</span>
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-3 border-t border-border pt-2">
            <dt className="font-semibold text-heading">{t('Subtotal before VAT')}</dt>
            <dd className="m-0">
              <Money halalas={quotation.unitPriceHalalas * qty} className="font-semibold text-heading" />
            </dd>
          </div>
          <p className="m-0 text-xs text-muted">{t('VAT 15% is added by the server when the order is raised.')}</p>
        </dl>
      ) : (
        <p className="m-0 text-sm text-muted">{t('Choose a pending quotation to accept.')}</p>
      )}
      {blockedReason ? <ReadOnlyNotice message={blockedReason} /> : null}
      {primary}
    </Card>
  )
}
