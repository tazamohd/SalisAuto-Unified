import { useMemo, useState, type FormEvent } from 'react'
import type { SupplierDeliveryWindow, SupplierOfferInput, SupplierPartCondition } from '@contract'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { FilterChips } from '@/components/ui/Tabs'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Money } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { PartnerField } from '@/components/partner/PartnerField'
import { PartnerEmpty, PartnerLoading } from '@/components/partner/PartnerStates'
import type { SupplierRequestFilter, SupplierRequestView } from '@/data/repository/apis-partner'
import { supplierApi } from '@/data/repository/apis-partner'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import {
  SupplierBoundary,
  halalasFromInput,
  inputFromHalalas,
  integerFromInput,
  useFailureText,
  useSupplierGrants,
  useSupplierQuery,
} from './shared'

/** Parts quote requests from linked workshops - SUPRequests (module
 *  `partnersupplier`, screen `Partner-Supplier-Requests`).
 *
 *  A request is a workshop's ask, aimed at this supplier. The supplier answers
 *  with one or two prices (original and commercial) or says it cannot supply.
 *  Money is typed in riyals and sent as integer halalas; nothing is priced by
 *  the browser. */

const CONDITION_LABEL: Record<SupplierPartCondition, string> = {
  oem: 'Original',
  aftermarket: 'Commercial',
  used: 'Used',
}

const WINDOW_LABEL: Record<SupplierDeliveryWindow, string> = {
  '2h': 'Within 2 hours',
  today: 'Today',
  tomorrow: 'Tomorrow',
}

const URGENCY_LABEL: Record<SupplierRequestView['urgency'], string> = {
  low: 'Low',
  normal: 'Normal',
  high: 'High',
  urgent: 'Urgent',
}

const URGENCY_TONE: Record<SupplierRequestView['urgency'], StatusTone> = {
  low: 'neutral',
  normal: 'neutral',
  high: 'progress',
  urgent: 'attention',
}

interface OfferDraft {
  condition: SupplierPartCondition
  price: string
  qty: string
  window: SupplierDeliveryWindow
  warranty: string
}

const blankDraft = (condition: SupplierPartCondition): OfferDraft => ({ condition, price: '', qty: '', window: 'today', warranty: '' })

export function SupplierRequests() {
  const { t, language } = usePreferences()
  const toast = useToast()
  const failureText = useFailureText()
  const { can, isDriver } = useSupplierGrants()
  const [filter, setFilter] = useState<SupplierRequestFilter>('open')
  const query = useSupplierQuery((api) => api.requests(filter), filter)
  const [quoting, setQuoting] = useState<SupplierRequestView | null>(null)
  const [declining, setDeclining] = useState<SupplierRequestView | null>(null)

  const counts = query.state.status === 'ready' ? query.state.data.counts : null
  const options = useMemo(
    () => [
      { id: 'open', label: 'Open', count: counts?.open },
      { id: 'urgent', label: 'Urgent', count: counts?.urgent },
      { id: 'answered', label: 'Answered', count: counts?.answered },
      { id: 'all', label: 'All', count: counts?.all },
    ],
    [counts],
  )

  const maySend = can('e') && !isDriver

  const offerSummary = (row: SupplierRequestView) => {
    if (row.declined) return <StatusChip tone="neutral">{t('Cannot supply')}</StatusChip>
    if (row.offers.length === 0) return <span className="text-muted">{t('Not answered')}</span>
    return (
      <span className="flex flex-col gap-1">
        {row.offers.map((offer) => (
          <span key={offer.id} className="flex flex-wrap items-center gap-2">
            <span>{offer.condition ? t(CONDITION_LABEL[offer.condition]) : ''}</span>
            {offer.unitPriceHalalas !== null ? <Money halalas={offer.unitPriceHalalas} /> : null}
            {offer.status === 'accepted' ? <StatusChip tone="done">{t('Accepted')}</StatusChip> : null}
            {offer.status === 'rejected' ? <StatusChip tone="neutral">{t('Not chosen')}</StatusChip> : null}
          </span>
        ))}
      </span>
    )
  }

  const actions = (row: SupplierRequestView) => {
    const open = row.status === 'open' || row.status === 'quoted'
    if (!maySend || !open) return null
    return (
      <span className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => setQuoting(row)}>
          {row.offers.length > 0 ? t('Revise price') : t('Send price')}
        </Button>
        {row.offers.length === 0 && !row.declined ? (
          <Button size="sm" variant="outline" onClick={() => setDeclining(row)}>
            {t('Cannot supply')}
          </Button>
        ) : null}
      </span>
    )
  }

  const columns: Column<SupplierRequestView>[] = [
    {
      header: 'Request',
      cell: (row) => (
        <span className="flex flex-col">
          <span className="font-semibold text-heading">{row.partName}</span>
          <span className="text-xs text-muted">
            {row.workshopName} · {row.code}
          </span>
        </span>
      ),
    },
    {
      header: 'Details',
      cell: (row) => (
        <span className="flex flex-col text-sm">
          <span>
            {t('Quantity')} {row.qty}
            {row.partNumber ? <span dir="ltr"> · {row.partNumber}</span> : null}
          </span>
          {row.vehicleInfo ? <span className="text-muted">{row.vehicleInfo}</span> : null}
          {row.neededBy ? (
            <span className="text-muted">
              {t('Needed by')} {formatDate(row.neededBy, language)}
            </span>
          ) : null}
        </span>
      ),
    },
    { header: 'Urgency', cell: (row) => <StatusChip tone={URGENCY_TONE[row.urgency]}>{t(URGENCY_LABEL[row.urgency])}</StatusChip> },
    { header: 'Your answer', cell: offerSummary },
    { header: 'Action', cell: actions },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t('Parts requests')}
        titleEn="Parts requests"
        subtitle={t('Workshops ask by part and you price it. The quickest, best-fitting answer wins.')}
      />

      <FilterChips label="Filter requests" options={options} value={filter} onChange={(id) => setFilter(id as SupplierRequestFilter)} />

      <Card padded className="flex flex-col gap-4">
        <SupplierBoundary query={query} loading={<PartnerLoading />}>
          {({ requests }) =>
            requests.length === 0 ? (
              <PartnerEmpty
                icon="Package"
                title={filter === 'open' ? t('No requests waiting for a price') : t('No requests here')}
                description={t('When a linked workshop asks you for a part, it appears here.')}
              />
            ) : (
              <DataTable
                caption="Parts requests"
                columns={columns}
                rows={requests}
                rowKey={(row) => row.id}
                mobileCard={(row) => (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="flex flex-col">
                        <span className="font-semibold text-heading">{row.partName}</span>
                        <span className="text-xs text-muted">{row.workshopName}</span>
                      </span>
                      <StatusChip tone={URGENCY_TONE[row.urgency]}>{t(URGENCY_LABEL[row.urgency])}</StatusChip>
                    </div>
                    <span className="text-sm">
                      {t('Quantity')} {row.qty}
                    </span>
                    {offerSummary(row)}
                    {actions(row)}
                  </div>
                )}
              />
            )
          }
        </SupplierBoundary>
      </Card>

      {quoting ? (
        <QuoteModal
          request={quoting}
          onClose={() => setQuoting(null)}
          onSaved={async () => {
            setQuoting(null)
            toast.show({ title: t('Price sent to the workshop') })
            await query.reload()
          }}
          failureText={failureText}
        />
      ) : null}

      {declining ? (
        <Modal
          open
          onClose={() => setDeclining(null)}
          title="Cannot supply this part"
          variant="status"
          description={t('The workshop is told you cannot supply it, so it can ask someone else.')}
          footer={
            <>
              <Button variant="outline" onClick={() => setDeclining(null)}>
                {t('Cancel')}
              </Button>
              <Button
                onClick={async () => {
                  try {
                    await supplierApi?.declineRequest(declining.id)
                    setDeclining(null)
                    toast.show({ title: t('The workshop has been told') })
                    await query.reload()
                  } catch (cause) {
                    toast.show({ title: t('Error'), description: failureText(cause), error: true })
                  }
                }}
              >
                {t('Confirm')}
              </Button>
            </>
          }
        />
      ) : null}
    </div>
  )
}

function QuoteModal({
  request,
  onClose,
  onSaved,
  failureText,
}: {
  request: SupplierRequestView
  onClose: () => void
  onSaved: () => Promise<void>
  failureText: (cause: unknown) => string
}) {
  const { t } = usePreferences()
  const [drafts, setDrafts] = useState<OfferDraft[]>(() =>
    (['oem', 'aftermarket'] as const).map((condition) => {
      const existing = request.offers.find((o) => o.condition === condition)
      if (!existing || existing.unitPriceHalalas === null) return blankDraft(condition)
      return {
        condition,
        price: inputFromHalalas(existing.unitPriceHalalas),
        qty: String(existing.qtyAvailable ?? ''),
        window: existing.deliveryWindow ?? 'today',
        warranty: existing.warrantyMonths === null ? '' : String(existing.warrantyMonths),
      }
    }),
  )
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const patch = (index: number, change: Partial<OfferDraft>) =>
    setDrafts((list) => list.map((d, i) => (i === index ? { ...d, ...change } : d)))

  async function submit(event: FormEvent) {
    event.preventDefault()
    const offers: SupplierOfferInput[] = []
    for (const d of drafts) {
      if (d.price.trim() === '' && d.qty.trim() === '') continue
      const price = halalasFromInput(d.price)
      const qty = integerFromInput(d.qty)
      if (price === null || qty === null) {
        setError(t('Enter a price in riyals and a quantity for each price you send.'))
        return
      }
      const warranty = d.warranty.trim() === '' ? undefined : integerFromInput(d.warranty)
      if (warranty === null) {
        setError(t('Warranty is a whole number of months.'))
        return
      }
      offers.push({
        condition: d.condition,
        unitPriceHalalas: price,
        qtyAvailable: qty,
        deliveryWindow: d.window,
        ...(warranty === undefined ? {} : { warrantyMonths: warranty }),
      })
    }
    if (offers.length === 0) {
      setError(t('Enter at least one price.'))
      return
    }
    setError(null)
    setBusy(true)
    try {
      await supplierApi?.quote(request.id, { offers, ...(note.trim() ? { note: note.trim() } : {}) })
      await onSaved()
    } catch (cause) {
      setError(failureText(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Send a price"
      subject={request.code}
      description={`${request.partName} · ${request.workshopName}`}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="submit" form="supplier-quote-form" loading={busy}>
            {t('Send price')}
          </Button>
        </>
      }
    >
      <form id="supplier-quote-form" onSubmit={submit} className="flex flex-col gap-5" noValidate>
        {drafts.map((d, index) => (
          <fieldset key={d.condition} className="flex flex-col gap-3 rounded-md border border-border p-3">
            <legend className="px-1 text-sm font-semibold text-heading">{t(CONDITION_LABEL[d.condition])}</legend>
            <div className="grid grid-cols-2 gap-3">
              <PartnerField label={t('Price (SAR)')}>
                {(props) => <Input {...props} dir="ltr" inputMode="decimal" value={d.price} onChange={(e) => patch(index, { price: e.target.value })} />}
              </PartnerField>
              <PartnerField label={t('Quantity available')}>
                {(props) => <Input {...props} dir="ltr" inputMode="numeric" value={d.qty} onChange={(e) => patch(index, { qty: e.target.value })} />}
              </PartnerField>
              <PartnerField label={t('Delivery')}>
                {(props) => (
                  <Select {...props} value={d.window} onChange={(e) => patch(index, { window: e.target.value as SupplierDeliveryWindow })}>
                    {(Object.keys(WINDOW_LABEL) as SupplierDeliveryWindow[]).map((w) => (
                      <option key={w} value={w}>
                        {t(WINDOW_LABEL[w])}
                      </option>
                    ))}
                  </Select>
                )}
              </PartnerField>
              <PartnerField label={t('Warranty (months)')}>
                {(props) => <Input {...props} dir="ltr" inputMode="numeric" value={d.warranty} onChange={(e) => patch(index, { warranty: e.target.value })} />}
              </PartnerField>
            </div>
          </fieldset>
        ))}
        <PartnerField label={t('Note to the workshop')} error={error}>
          {(props) => <Textarea {...props} rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />}
        </PartnerField>
      </form>
    </Modal>
  )
}
