import { useMemo, useState, type ReactNode } from 'react'
import { useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { useModal } from '@/components/ui/Modal'
import { Money } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { EmptyState, ErrorState, Loading, ReadOnlyNotice } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { useToast } from '@/components/ui/Toast'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import {
  partsNetwork,
  procurementInsights,
  RepositoryError,
  type PartsNetworkApi,
  type ProcurementInsightsApi,
} from '@/data/repository'
import { MAX_PAGE_SIZE, useCollection, useRecord } from '@/data/useCollection'
import { cn } from '@/lib/cn'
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

  const requestRow = request.data
  const header = (
    <PartsStageHeader
      stage="Supplier quotes"
      title="Supplier quotes"
      titleEn="Supplier quotes"
      back={{ to: '/parts-network/requests', label: 'Back to parts requests' }}
      hrefs={partsFlowHrefs({ requestId: requestRow?.code ?? requestId })}
      meta={
        requestRow && quotations.data ? (
          <StatusChip tone={pending.length ? 'progress' : 'neutral'}>
            {t('Quotes received')}: <span dir="ltr" className="font-mono">{rows.length}</span> · <span dir="ltr" className="font-mono">{pending.length}</span> {t('pending')}
          </StatusChip>
        ) : null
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
      <div className="flex flex-wrap gap-6">
        <section aria-label={t('Compare quotations')} className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
          {quotations.isError ? (
            <Card padded>
              <ErrorState title={t("Couldn't load the quotations")} onRetry={() => void quotations.refetch()} />
            </Card>
          ) : quotations.isLoading ? (
            <Card>
              <Loading label="Loading the quotations" />
            </Card>
          ) : rows.length === 0 ? (
            <Card padded>
              <EmptyState
                icon="FileText"
                title="No quotations yet"
                description="Quotes appear here once a member answers one of your requests."
              />
            </Card>
          ) : (
            <div
              role="radiogroup"
              aria-label={t('Supplier quotations for this request')}
              className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(240px,1fr))]"
            >
              {rows.map((q) => {
                const id = rowId(q) ?? q.code
                return (
                  <QuoteCard
                    key={id}
                    quotation={q}
                    qty={qty}
                    selected={selectedId === id}
                    lowest={q.status === 'pending' && q.unitPriceHalalas === lowest}
                    fastest={q.status === 'pending' && q.leadTimeDays !== null && q.leadTimeDays === fastest}
                    onSelect={() => setPicked(id)}
                  />
                )
              })}
            </div>
          )}
        </section>
        <aside aria-label={t('Purchase order')} className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
          <SelectedQuote
            quotation={selected}
            qty={qty}
            lastPaid={lastPaid}
            lastPaidKnown={Boolean(insights)}
            primary={isMobile ? null : primary}
            blockedReason={blockedReason}
          />
        </aside>
      </div>

      {isMobile ? <BottomActionBar>{primary}</BottomActionBar> : null}
    </>
  )
}

/** One supplier's quotation as a card (`PartsQuotes.dc.html`): name and the
 *  «الأرخص / الأسرع» marks, the unit price large, then condition, stock,
 *  lead time and warranty. The whole card is the radio's label, so a press
 *  anywhere on it chooses the quotation; only pending ones can be chosen. */
function QuoteCard({
  quotation: q,
  qty,
  selected,
  lowest,
  fastest,
  onSelect,
}: {
  quotation: Quotation
  qty: number
  selected: boolean
  lowest: boolean
  fastest: boolean
  onSelect: () => void
}) {
  const { t } = usePreferences()
  const choosable = q.status === 'pending'
  return (
    <label
      className={cn(
        'flex min-w-0 flex-col gap-4 rounded-lg border bg-card p-5 transition-colors',
        selected ? 'border-salis-blue ring-2 ring-salis-blue' : 'border-border',
        choosable ? 'cursor-pointer hover:bg-row-hover' : 'cursor-not-allowed',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="font-semibold text-heading">{q.memberName}</span>
          <MonoId id={q.code} className="text-xs" />
        </span>
        <span className="flex flex-wrap gap-1.5">
          {lowest ? <StatusChip tone="progress">{t('Lowest price')}</StatusChip> : null}
          {fastest ? <StatusChip tone="progress">{t('Fastest lead time')}</StatusChip> : null}
          {choosable ? null : <NetworkBadge dictionary="quotationStatus" value={q.status} />}
        </span>
      </div>
      <Money halalas={q.unitPriceHalalas} className="text-[26px] font-semibold leading-8 text-heading" />
      <dl className="m-0 flex flex-col gap-2 text-sm">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-muted">{t('Condition')}</dt>
          <dd className="m-0">
            <NetworkBadge dictionary="condition" value={q.condition} />
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-muted">{t('Available')}</dt>
          <dd className="m-0 inline-flex items-center gap-2">
            <span dir="ltr" className="font-mono">{q.qtyAvailable}</span>
            {q.qtyAvailable < qty ? <StatusChip tone="attention">{t('Short of request')}</StatusChip> : null}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-muted">{t('Lead time')}</dt>
          <dd className="m-0">{q.leadTimeDays == null ? '—' : `${q.leadTimeDays} ${t('days')}`}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-muted">{t('Warranty')}</dt>
          <dd className="m-0">{q.warrantyMonths == null ? t('None stated') : `${q.warrantyMonths} ${t('months')}`}</dd>
        </div>
      </dl>
      <span
        className={cn(
          'mt-auto inline-flex min-h-11 items-center justify-center gap-2 rounded-md border px-4 text-sm font-semibold',
          selected ? 'border-salis-blue bg-salis-blue text-white' : 'border-border bg-card text-heading',
        )}
      >
        <input
          type="radio"
          name="parts-quote-choice"
          className="h-5 w-5 accent-salis-blue"
          checked={selected}
          disabled={!choosable}
          aria-label={`${t('Choose quotation')} ${q.code} — ${q.memberName}`}
          onChange={onSelect}
        />
        {selected ? t('Selected') : t('Choose quotation')}
      </span>
    </label>
  )
}

/** «أمر الشراء · Purchase order»: the quotation the orange action will accept,
 *  what it costs before VAT, and the last price this workshop paid for the
 *  part. VAT and the order total are the server's, computed when the order is
 *  raised, so they are not previewed here. */
function SelectedQuote({
  quotation,
  qty,
  lastPaid,
  lastPaidKnown,
  primary,
  blockedReason,
}: {
  quotation: Quotation | null
  qty: number
  lastPaid: number | null
  lastPaidKnown: boolean
  primary: ReactNode
  blockedReason: string | null
}) {
  const { t } = usePreferences()
  return (
    <Card padded className="flex flex-col gap-4">
      <CardHeader icon="ShoppingCart" title={<Bilingual en="Purchase order" inline />} />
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
              <Money halalas={quotation.unitPriceHalalas * qty} className="text-lg font-semibold text-heading" />
            </dd>
          </div>
          <p className="m-0 text-xs text-muted">{t('VAT 15% is added by the server when the order is raised.')}</p>
        </dl>
      ) : (
        <p className="m-0 text-sm text-muted">{t('Choose a pending quotation to accept.')}</p>
      )}
      <div className="flex items-baseline justify-between gap-3 rounded-md bg-chip px-3 py-2 text-sm">
        <span className="text-muted">{t('Last price paid')}</span>
        <span className="flex flex-col items-end">
          {lastPaid === null ? '—' : <Money halalas={lastPaid} className="font-semibold text-heading" />}
          <span className="text-xs text-muted">
            {lastPaidKnown
              ? t('From the last purchase order for this part')
              : t('Read from the live API; not available in this build')}
          </span>
        </span>
      </div>
      {blockedReason ? <ReadOnlyNotice message={blockedReason} /> : null}
      {primary}
    </Card>
  )
}
