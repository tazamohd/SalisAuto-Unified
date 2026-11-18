import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { useCollection } from '@/data/useCollection'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The quote's customer block (QuoteNew.dc.html, "Customer · can be a
 *  prospective customer"): name, mobile, and the customer's vehicles.
 *
 *  The mobile finds an existing customer — `GET /customers?q=` searches name,
 *  phone and email over every customer — and linking one sends its id with
 *  the quote. The estimate has no phone column (`estimateCreate`), so a
 *  number typed for a prospect is not stored, and the field says so instead
 *  of implying otherwise. Once a customer is linked, their vehicles come from
 *  `GET /vehicles?filter[customerId]=`; picking one sends its id and label. */

export interface LinkedCustomer {
  id: string
  name: string
  phone: string
}

export interface QuoteCustomerValue {
  customerName: string
  phone: string
  customer: LinkedCustomer | null
  vehicleId: string
  vehicleLabel: string
  validUntil: string
}

const MIN_SEARCH = 6

const pill = (on: boolean) =>
  cn(
    'inline-flex min-h-11 flex-shrink-0 items-center rounded-pill border px-4 text-sm font-semibold whitespace-nowrap',
    on ? 'border-salis-navy bg-salis-navy text-white dark:border-salis-blue dark:bg-salis-blue' : 'border-border bg-card text-body',
  )

export function QuoteCustomerCard({
  value,
  onChange,
  invalid,
}: {
  value: QuoteCustomerValue
  onChange: (patch: Partial<QuoteCustomerValue>) => void
  invalid: (fieldId: string) => boolean
}) {
  const { t } = usePreferences()
  const phoneQuery = value.phone.trim()
  const searching = !value.customer && phoneQuery.length >= MIN_SEARCH
  const matches = useCollection('customers', { q: phoneQuery, pageSize: 5 }, { enabled: searching })
  const customerId = value.customer?.id ?? ''
  const vehicles = useCollection('vehicles', { filter: { customerId }, pageSize: 50 }, { enabled: !!customerId })

  const matchRows = matches.data ?? []
  const vehicleRows = vehicles.data ?? []

  const link = (row: { _id?: string; name: string; phone: string }) => {
    if (!row._id) return
    onChange({ customer: { id: row._id, name: row.name, phone: row.phone }, customerName: row.name, vehicleId: '', vehicleLabel: '' })
  }

  return (
    <Card padded className="flex flex-col gap-4">
      <h2 className="m-0 flex flex-wrap items-baseline gap-x-2 font-display text-xl font-bold text-heading">
        {t('Customer')}
        <span className="text-xs font-normal text-muted">{t('Can be a prospective customer')}</span>
      </h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label htmlFor="quote-customer" className="flex flex-col gap-1.5">
          <Bilingual en="Customer name" size="sm" />
          <Input
            id="quote-customer"
            value={value.customerName}
            maxLength={160}
            invalid={invalid('quote-customer')}
            onChange={(e) => onChange({ customerName: e.target.value })}
          />
        </label>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="quote-mobile">
            <Bilingual en="Mobile" size="sm" />
          </label>
          <span dir="ltr" className="flex gap-1.5">
            <span className="inline-flex min-h-11 items-center rounded-md bg-chip px-3 font-mono font-semibold text-heading">+966</span>
            <Input
              id="quote-mobile"
              dir="ltr"
              inputMode="tel"
              autoComplete="tel-national"
              className="min-w-0 flex-1 font-mono"
              maxLength={16}
              value={value.phone}
              disabled={!!value.customer}
              aria-describedby="quote-mobile-hint"
              onChange={(e) => onChange({ phone: e.target.value })}
            />
          </span>
          <span id="quote-mobile-hint" className="text-xs text-muted">
            {t('Finds an existing customer. The quote itself does not store a mobile number.')}
          </span>
        </div>
      </div>

      {value.customer ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-inset p-3">
          <span className="text-sm text-body">
            {t('Linked customer')}: <span className="font-semibold text-heading">{value.customer.name}</span>{' '}
            <span dir="ltr" className="font-mono text-muted">{value.customer.phone}</span>
          </span>
          <Button variant="ghost" size="md" onClick={() => onChange({ customer: null, vehicleId: '' })}>
            {t('Unlink')}
          </Button>
        </div>
      ) : searching ? (
        matches.isLoading ? (
          <p className="m-0 text-xs text-muted" role="status">{t('Searching customers…')}</p>
        ) : matches.isError ? (
          <p className="m-0 text-xs text-muted" role="alert">{t('The customer search could not be run.')}</p>
        ) : matchRows.length ? (
          <div role="group" aria-label={t('Customers with this number')} className="flex flex-wrap gap-2">
            {matchRows.map((row) => (
              <button key={row._id ?? row.phone} type="button" className={pill(false)} onClick={() => link(row)}>
                {row.name}
                <span dir="ltr" className="ms-2 font-mono text-xs text-muted">{row.phone}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="m-0 text-xs text-muted">{t('No customer has this number. The quote is saved under the name above.')}</p>
        )
      ) : null}

      <div className="flex flex-col gap-2">
        {value.customer ? (
          vehicles.isLoading ? (
            <p className="m-0 text-xs text-muted" role="status">{t('Loading vehicles…')}</p>
          ) : vehicles.isError ? (
            <p className="m-0 text-xs text-muted" role="alert">{t('This customer’s vehicles could not be loaded.')}</p>
          ) : vehicleRows.length ? (
            <div role="group" aria-label={t('Customer’s vehicles')} className="flex gap-2 overflow-x-auto pb-1">
              {vehicleRows.map((row) => {
                const label = `${row.make} · ${row.plate}`
                const on = value.vehicleId === row._id
                return (
                  <button
                    key={row._id ?? row.plate}
                    type="button"
                    aria-pressed={on}
                    className={pill(on)}
                    onClick={() => row._id && onChange({ vehicleId: row._id, vehicleLabel: label })}
                  >
                    {label}
                  </button>
                )
              })}
              <button
                type="button"
                aria-pressed={!value.vehicleId}
                className={pill(!value.vehicleId)}
                onClick={() => onChange({ vehicleId: '', vehicleLabel: '' })}
              >
                {t('Another vehicle')}
              </button>
            </div>
          ) : (
            <p className="m-0 text-xs text-muted">{t('This customer has no vehicle on file. Type the vehicle below.')}</p>
          )
        ) : (
          <p className="m-0 text-xs text-muted">{t('Link a customer by mobile to pick one of their vehicles.')}</p>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label htmlFor="quote-vehicle" className="flex flex-col gap-1.5">
            <Bilingual en="Vehicle" size="sm" />
            <Input
              id="quote-vehicle"
              value={value.vehicleLabel}
              maxLength={120}
              invalid={invalid('quote-vehicle')}
              onChange={(e) => onChange({ vehicleLabel: e.target.value, vehicleId: '' })}
            />
          </label>
          <label htmlFor="quote-valid" className="flex flex-col gap-1.5">
            <Bilingual en="Valid until" size="sm" />
            <Input
              id="quote-valid"
              type="date"
              dir="ltr"
              className="font-mono"
              value={value.validUntil}
              onChange={(e) => onChange({ validUntil: e.target.value })}
            />
          </label>
        </div>
      </div>
    </Card>
  )
}
