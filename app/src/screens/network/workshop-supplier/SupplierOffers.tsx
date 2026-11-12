import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { useModal } from '@/components/ui/Modal'
import { Money } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { EmptyState, ErrorState, Loading, ReadOnlyNotice } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { useToast } from '@/components/ui/Toast'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { RepositoryError, workshopSupplierApi, type WorkshopSupplierOfferView, type WorkshopSupplierOffers } from '@/data/repository'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { PartsStageHeader, partsFlowHrefs } from '../parts-flow'
import { AccessGate, CONDITION_LABEL, OFFER_STATUS, WINDOW_LABEL, WINDOW_RANK, useFailureText, useSupplierName } from './shared'

const lowestOf = (offers: readonly WorkshopSupplierOfferView[], condition: WorkshopSupplierOfferView['condition']) => {
  const open = offers.filter((o) => o.status === 'sent' && o.condition === condition)
  return open.length ? Math.min(...open.map((o) => o.unitPriceHalalas)) : null
}

/** Partner supplier offers · عروض الموردين الشركاء.
 *
 *  The answers SALIS-partner suppliers sent to one parts request, side by side:
 *  the original and the commercial price, how many they have, how soon they can
 *  deliver and the warranty. Accepting one raises an ordinary draft purchase
 *  order priced from the stored offer (the server rejects the other offers and
 *  orders the request in one transaction); the order then follows the usual
 *  approval and is sent from the purchase-order screen.
 *
 *  Reads `GET /parts-network/requests/:id/supplier-offers`; accepting needs
 *  `network:a` and `procurement:c`. Opened as `/parts-supplier-offers?request=NRQ-0001`. */
export function WorkshopSupplierOffers() {
  const { t } = usePreferences()
  const { can } = useSession()
  const failureText = useFailureText()
  const [params] = useSearchParams()
  const requestRef = params.get('request') ?? ''
  const query = useQuery({
    queryKey: ['workshop-supplier-offers', requestRef],
    queryFn: () => workshopSupplierApi!.offers(requestRef),
    enabled: Boolean(workshopSupplierApi) && Boolean(requestRef) && can('network', 'v'),
  })

  const header = (
    <PartsStageHeader
      stage="Supplier quotes"
      title="Partner supplier offers"
      titleEn="Partner supplier offers"
      back={{ to: requestRef ? `/parts-quotes/${encodeURIComponent(requestRef)}` : '/parts-network/requests', label: 'Back to supplier quotes' }}
      hrefs={partsFlowHrefs({ requestId: requestRef || null })}
      identity={requestRef ? <MonoId id={requestRef} /> : null}
    />
  )

  if (!requestRef) {
    return (
      <>
        {header}
        <Card padded>
          <EmptyState
            icon="FileText"
            title="Choose a parts request"
            description="Open this screen from a parts request to compare the offers its partner suppliers sent."
          />
        </Card>
      </>
    )
  }

  return (
    <>
      {header}
      <AccessGate api={workshopSupplierApi} allowed={can('network', 'v')}>
        {query.isLoading ? (
          <Card>
            <Loading label={t('Loading the supplier offers…')} />
          </Card>
        ) : query.isError ? (
          <Card padded>
            <ErrorState title={t("Couldn't load the supplier offers")} description={failureText(query.error)} onRetry={() => void query.refetch()} />
          </Card>
        ) : query.data ? (
          <OffersBoard data={query.data} reload={() => void query.refetch()} />
        ) : null}
      </AccessGate>
    </>
  )
}

function OffersBoard({ data, reload }: { data: WorkshopSupplierOffers; reload: () => void }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const { confirm } = useModal()
  const toast = useToast()
  const isMobile = useIsMobile()
  const queryClient = useQueryClient()
  const nameOf = useSupplierName()
  const { request, offers, declined } = data

  const open = useMemo(() => offers.filter((o) => o.status === 'sent'), [offers])
  const best = useMemo(() => {
    const covering = open.filter((o) => o.qtyAvailable >= request.qty)
    const pool = covering.length ? covering : open
    return pool.slice().sort((a, b) => a.unitPriceHalalas - b.unitPriceHalalas || WINDOW_RANK[a.deliveryWindow ?? 'tomorrow'] - WINDOW_RANK[b.deliveryWindow ?? 'tomorrow'])[0]
  }, [open, request.qty])
  const [picked, setPicked] = useState<string | null>(null)
  const selected = offers.find((o) => o.id === (picked ?? best?.id)) ?? null
  const [qtyText, setQtyText] = useState('')
  const [date, setDate] = useState('')
  const [accepting, setAccepting] = useState(false)
  const [placed, setPlaced] = useState<{ code: string; total: number } | null>(null)

  const qty = qtyText.trim() === '' ? request.qty : Number(qtyText)
  const qtyValid = Number.isInteger(qty) && qty >= 1 && (!selected || qty <= selected.qtyAvailable)
  const mayAccept = can('network', 'a') && can('procurement', 'c')
  const lowestOriginal = lowestOf(offers, 'oem')
  const lowestCommercial = lowestOf(offers, 'aftermarket')

  const blockedReason = placed
    ? t('This request has been ordered.')
    : request.status !== 'open' && request.status !== 'quoted'
      ? t('This request is no longer being sourced.')
      : !mayAccept
        ? t('Placing an order against an offer needs approval authority on the network and the right to raise purchase orders.')
        : !selected || selected.status !== 'sent'
          ? t('Choose an open offer to accept.')
          : !qtyValid
            ? t('Enter a quantity from 1 up to what the supplier has.')
            : null

  async function accept() {
    if (!workshopSupplierApi || !selected) return
    const agreed = await confirm({
      title: 'Accept offer?',
      description: 'This raises a draft purchase order with this supplier and rejects every other offer on the request.',
      subject: `${nameOf(selected)} — ${t(CONDITION_LABEL[selected.condition])}`,
      confirmLabel: 'Accept & raise order',
      variant: 'lifecycle',
    })
    if (!agreed) return
    setAccepting(true)
    try {
      const result = await workshopSupplierApi.acceptOffer(selected.id, {
        qty,
        ...(date ? { expectedDate: date } : {}),
      })
      setPlaced({ code: result.purchaseOrder.code, total: result.purchaseOrder.totalHalalas })
      await queryClient.invalidateQueries({ queryKey: ['workshop-supplier-offers'] })
      reload()
      toast.show({ title: t('Purchase order raised'), description: `${result.purchaseOrder.code} — ${nameOf(selected)}` })
    } catch (cause) {
      toast.show({
        title: t('Could not accept the offer'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setAccepting(false)
    }
  }

  const primary = (
    <Button size={isMobile ? 'lg' : 'md'} className={isMobile ? 'flex-1' : undefined} loading={accepting} disabled={Boolean(blockedReason)} onClick={() => void accept()}>
      <Icon name="Check" size={16} />
      <Bilingual en="Accept & raise order" inline />
    </Button>
  )

  const chooser = (o: WorkshopSupplierOfferView) => (
    <input
      type="radio"
      name="supplier-offer-choice"
      className="h-5 w-5 accent-salis-blue"
      checked={selected?.id === o.id}
      disabled={o.status !== 'sent'}
      aria-label={`${t('Choose offer')}: ${nameOf(o)} — ${t(CONDITION_LABEL[o.condition])}`}
      onChange={() => setPicked(o.id)}
    />
  )

  const priceCell = (o: WorkshopSupplierOfferView) => {
    const lowest = o.condition === 'oem' ? lowestOriginal : o.condition === 'aftermarket' ? lowestCommercial : null
    return (
      <span className="inline-flex flex-col items-end gap-1">
        <Money halalas={o.unitPriceHalalas} className="font-semibold text-heading" />
        {o.status === 'sent' && lowest !== null && o.unitPriceHalalas === lowest ? (
          <StatusChip tone="progress">{t('Lowest price')}</StatusChip>
        ) : null}
      </span>
    )
  }

  const columns: Column<WorkshopSupplierOfferView>[] = [
    { header: 'Choose', cell: chooser },
    { header: 'Supplier', cell: (o) => <span className="font-semibold text-heading">{nameOf(o)}</span> },
    { header: 'Part type', cell: (o) => <StatusChip tone={o.condition === 'oem' ? 'progress' : 'neutral'}>{t(CONDITION_LABEL[o.condition])}</StatusChip> },
    { header: 'Unit price', kind: 'money', sortKey: 'price', sortValue: (o) => o.unitPriceHalalas, cell: priceCell },
    {
      header: 'Available',
      cell: (o) => (
        <span className="inline-flex items-center gap-2">
          <span dir="ltr" className="font-mono">{o.qtyAvailable}</span>
          {o.qtyAvailable < request.qty ? <StatusChip tone="attention">{t('Short of request')}</StatusChip> : null}
        </span>
      ),
    },
    {
      header: 'Delivery',
      sortKey: 'delivery',
      sortValue: (o) => WINDOW_RANK[o.deliveryWindow ?? 'tomorrow'],
      cell: (o) => (o.deliveryWindow ? t(WINDOW_LABEL[o.deliveryWindow]) : '—'),
    },
    { header: 'Warranty', cell: (o) => (o.warrantyMonths == null ? t('None stated') : `${o.warrantyMonths} ${t('months')}`) },
    { header: 'Status', cell: (o) => <StatusChip tone={OFFER_STATUS[o.status].tone}>{t(OFFER_STATUS[o.status].label)}</StatusChip> },
  ]

  // One row per supplier with both prices side by side: the original-versus-
  // commercial gap is the decision a parts buyer is actually making.
  const suppliers = (() => {
    const byId = new Map<string, { id: string; name: string; original?: WorkshopSupplierOfferView; commercial?: WorkshopSupplierOfferView }>()
    for (const o of offers.filter((x) => x.status === 'sent' || x.status === 'accepted')) {
      const row = byId.get(o.supplierPartnerId) ?? { id: o.supplierPartnerId, name: nameOf(o) }
      if (o.condition === 'oem') row.original = o
      if (o.condition === 'aftermarket') row.commercial = o
      byId.set(o.supplierPartnerId, row)
    }
    return [...byId.values()]
  })()

  return (
    <>
      <div className="grid grid-cols-2 gap-3 desktop:grid-cols-4">
        <KpiCard label={t('Offers received')} labelEn="Offers received" value={offers.length} context={`${open.length} ${t('open')}`} />
        <KpiCard label={t('Lowest original price')} labelEn="Lowest original price" value={lowestOriginal === null ? '—' : <Money halalas={lowestOriginal} />} context={t('Per unit, open offers')} />
        <KpiCard label={t('Lowest commercial price')} labelEn="Lowest commercial price" value={lowestCommercial === null ? '—' : <Money halalas={lowestCommercial} />} context={t('Per unit, open offers')} />
        <KpiCard label={t('Suppliers who cannot supply')} labelEn="Suppliers who cannot supply" value={declined.length} context={declined.map((d) => nameOf(d)).join(' · ') || t('None')} />
      </div>

      <div className="flex flex-wrap gap-6">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
          <Card padded className="flex flex-col gap-4">
            <CardHeader icon="Scale" title={<Bilingual en="Compare offers" inline />} />
            <DataTable
              caption="Offers from partner suppliers for this request"
              columns={columns}
              rows={offers}
              rowKey={(o) => o.id}
              minWidth={900}
              empty={
                <EmptyState
                  icon="FileText"
                  title="No offers yet"
                  description="Offers appear here once a partner supplier answers this request."
                />
              }
              mobileCard={(o) => (
                <>
                  <MobileCardHeader
                    leading={chooser(o)}
                    title={`${nameOf(o)} · ${t(CONDITION_LABEL[o.condition])}`}
                    trailing={<StatusChip tone={OFFER_STATUS[o.status].tone}>{t(OFFER_STATUS[o.status].label)}</StatusChip>}
                  />
                  <MobileCardRow label="Unit price"><Money halalas={o.unitPriceHalalas} /></MobileCardRow>
                  <MobileCardRow label="Available"><span dir="ltr" className="font-mono">{o.qtyAvailable}</span></MobileCardRow>
                  <MobileCardRow label="Delivery">{o.deliveryWindow ? t(WINDOW_LABEL[o.deliveryWindow]) : '—'}</MobileCardRow>
                  <MobileCardRow label="Warranty">{o.warrantyMonths == null ? t('None stated') : `${o.warrantyMonths} ${t('months')}`}</MobileCardRow>
                </>
              )}
            />
          </Card>

          {suppliers.length > 0 ? (
            <Card padded className="flex flex-col gap-3">
              <CardHeader icon="Scale" title={<Bilingual en="Original versus commercial" inline />} />
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {suppliers.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border pb-2 text-sm last:border-b-0 last:pb-0">
                    <span className="font-semibold text-heading">{s.name}</span>
                    <span className="flex flex-wrap items-baseline gap-4">
                      <span><span className="text-muted">{t('Original')}: </span>{s.original ? <Money halalas={s.original.unitPriceHalalas} /> : '—'}</span>
                      <span><span className="text-muted">{t('Commercial')}: </span>{s.commercial ? <Money halalas={s.commercial.unitPriceHalalas} /> : '—'}</span>
                      {s.original && s.commercial ? (
                        <span className="text-muted">{t('Commercial saves')} <Money halalas={Math.max(0, s.original.unitPriceHalalas - s.commercial.unitPriceHalalas)} /></span>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>

        <aside className="flex min-w-0 flex-[1_1_320px] flex-col">
          <Card padded className="flex flex-col gap-4">
            <CardHeader icon="Check" title={<Bilingual en="Selected" inline />} />
            <p className="m-0 text-sm text-muted">
              <span className="font-semibold text-heading">{request.partName}</span>
              {request.partNumber ? <> · <span dir="ltr" className="font-mono">{request.partNumber}</span></> : null}
              {' · '}{t('Qty')}: <span dir="ltr" className="font-mono">{request.qty}</span>
            </p>
            {selected ? (
              <dl className="m-0 flex flex-col gap-2 text-sm">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted">{t('Supplier')}</dt>
                  <dd className="m-0 font-semibold text-heading">{nameOf(selected)}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted">{t('Part type')}</dt>
                  <dd className="m-0">{t(CONDITION_LABEL[selected.condition])}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted">{t('Unit price')}</dt>
                  <dd className="m-0"><Money halalas={selected.unitPriceHalalas} /> <span dir="ltr" className="font-mono text-muted">× {qtyValid ? qty : '—'}</span></dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 border-t border-border pt-2">
                  <dt className="font-semibold text-heading">{t('Subtotal before VAT')}</dt>
                  <dd className="m-0"><Money halalas={qtyValid ? selected.unitPriceHalalas * qty : 0} className="font-semibold text-heading" /></dd>
                </div>
                <p className="m-0 text-xs text-muted">{t('VAT 15% is added by the server when the order is raised.')}</p>
              </dl>
            ) : (
              <p className="m-0 text-sm text-muted">{t('Choose an open offer to accept.')}</p>
            )}
            <label className="flex flex-col gap-1 text-sm text-body">
              {t('Quantity to order')}
              <Input inputMode="numeric" dir="ltr" className="w-28 font-mono" value={qtyText} placeholder={String(request.qty)} onChange={(e) => setQtyText(e.target.value)} invalid={!qtyValid && qtyText !== ''} />
            </label>
            <label className="flex flex-col gap-1 text-sm text-body">
              {t('Expected delivery date')}
              <Input type="date" dir="ltr" className="w-44" value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
            {placed ? (
              <p className="m-0 rounded border border-blue-tint-border bg-blue-tint px-3 py-2 text-sm text-blue-ink" role="status">
                {t('Draft purchase order')} <MonoId id={placed.code} /> — <Money halalas={placed.total} />{' '}
                <Link to="/purchase-order" className="font-semibold">{t('Open purchase orders')}</Link>
              </p>
            ) : null}
            {blockedReason ? <ReadOnlyNotice message={blockedReason} /> : null}
            {isMobile ? null : primary}
          </Card>
        </aside>
      </div>
      {isMobile ? <BottomActionBar>{primary}</BottomActionBar> : null}
    </>
  )
}
