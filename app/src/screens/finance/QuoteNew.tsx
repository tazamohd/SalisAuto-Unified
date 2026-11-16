// Design: project/workshop-flow/QuoteNew.dc.html (desktop), project/workshop-flow/QuoteNew.Mobile.dc.html (phone)
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Money, VatLine } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { ValidationSummary, type ValidationIssue } from '@/components/ui/ValidationSummary'
import { PhoneFrame } from './finance-phone-parts'
import { isLive } from '@/data/repository'
import { useCreate, type RowOf } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { writeFailureMessage } from './api'
import { computeInvoiceTotals, toHalalas } from './money'

/** Quick quote (QuoteNew.dc.html) — a price for a customer before the car is
 *  checked in.
 *
 *  Saved as an estimate with no job card (`POST /estimates` without
 *  `jobCardId`, which the contract already allows), so the quote is approved,
 *  signed and invoiced through the estimate controls and opens on the
 *  estimate screen once saved. The totals beside the lines are a provisional
 *  preview from the same VAT rule the server applies (`money.ts`); the
 *  estimate's figures are the server's sum of these lines. */

interface DraftLine {
  key: number
  description: string
  kind: 'part' | 'labour'
  qty: string
  price: string
}

const QTY = /^\d+(\.\d{1,3})?$/

let nextKey = 1
const blankLine = (): DraftLine => ({ key: nextKey++, description: '', kind: 'labour', qty: '1', price: '' })

const fieldId = (key: number, field: string) => `quote-line-${key}-${field}`

export function QuoteNew() {
  const { t } = usePreferences()
  const navigate = useNavigate()
  const toast = useToast()
  const isMobile = useIsMobile()
  const create = useCreate('estimates')

  const [customerName, setCustomerName] = useState('')
  const [vehicleLabel, setVehicleLabel] = useState('')
  const [validUntil, setValidUntil] = useState('')
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState<DraftLine[]>(() => [blankLine()])
  const [issues, setIssues] = useState<ValidationIssue[]>([])
  const [saving, setSaving] = useState(false)

  const priced = lines.map((line) => ({
    qty: QTY.test(line.qty.trim()) ? Number(line.qty.trim()) : null,
    unitPriceHalalas: line.price.trim() === '' ? null : toHalalas(line.price),
  }))
  const preview = computeInvoiceTotals(
    priced
      .filter((line) => line.qty !== null && line.unitPriceHalalas !== null)
      .map((line) => ({ qty: line.qty as number, unitPriceHalalas: line.unitPriceHalalas as number })),
  )

  function update(key: number, patch: Partial<DraftLine>) {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)))
  }

  function validate(): ValidationIssue[] {
    const found: ValidationIssue[] = []
    if (!customerName.trim()) found.push({ fieldId: 'quote-customer', message: t('Enter the customer name.') })
    if (!vehicleLabel.trim()) found.push({ fieldId: 'quote-vehicle', message: t('Enter the vehicle.') })
    lines.forEach((line, index) => {
      const n = index + 1
      if (!line.description.trim()) {
        found.push({ fieldId: fieldId(line.key, 'description'), message: `${t('Line')} ${n}: ${t('Describe the work or part.')}` })
      }
      const qty = priced[index]?.qty
      if (qty === null || qty === undefined || qty <= 0) {
        found.push({ fieldId: fieldId(line.key, 'qty'), message: `${t('Line')} ${n}: ${t('Enter a quantity above zero.')}` })
      }
      if (priced[index]?.unitPriceHalalas === null) {
        found.push({ fieldId: fieldId(line.key, 'price'), message: `${t('Line')} ${n}: ${t('Enter the unit price, e.g. 250.00.')}` })
      }
    })
    return found
  }

  async function submit() {
    const found = validate()
    setIssues(found)
    if (found.length) return
    setSaving(true)
    try {
      const created = await create.mutateAsync({
        input: {
          customerName: customerName.trim(),
          vehicleLabel: vehicleLabel.trim(),
          lines: lines.map((line, index) => ({
            description: line.description.trim(),
            kind: line.kind,
            qty: priced[index]?.qty as number,
            unitPriceHalalas: priced[index]?.unitPriceHalalas as number,
          })),
          ...(validUntil ? { validUntil: new Date(`${validUntil}T23:59:59`).toISOString() } : {}),
          ...(notes.trim() ? { notes: notes.trim() } : {}),
        } as unknown as Partial<RowOf<'estimates'>>,
      })
      const ref = (created as { _id?: string; id?: string }) ?? {}
      toast.show({ title: t('Quote saved'), description: ref.id })
      navigate(ref._id || ref.id ? `/estimate-detail?id=${encodeURIComponent((ref._id ?? ref.id) as string)}` : '/quotes')
    } catch (error) {
      setIssues([{ fieldId: 'quote-customer', message: writeFailureMessage(error, t('The quote could not be saved.')) }])
    } finally {
      setSaving(false)
    }
  }

  const save = (
    <Button variant="primary" size="lg" loading={saving} onClick={() => void submit()} className={isMobile ? 'w-full' : undefined}>
      {t('Save quote')}
    </Button>
  )
  /* The board's blocked-send reason, shown before the press: the first thing
   * a save would refuse, in the words the validation already uses. */
  const hint = !customerName.trim()
    ? t('Enter the customer name.')
    : preview.totalHalalas === 0
      ? t('Enter the unit price, e.g. 250.00.')
      : null
  const invalid = (id: string) => issues.some((issue) => issue.fieldId === id)

  const body = (
    <>
      <ValidationSummary issues={issues} />

      <div className={isMobile ? 'flex flex-col gap-4' : 'flex flex-wrap gap-6'}>
        <div className={isMobile ? 'flex min-w-0 flex-col gap-4' : 'flex min-w-0 flex-[999_1_560px] flex-col gap-6'}>
          <Card padded className="flex flex-col gap-4">
            <Bilingual en="Customer" as="h2" className="font-display text-xl font-bold text-heading" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label htmlFor="quote-customer" className="flex flex-col gap-1.5">
                <Bilingual en="Customer name" size="sm" />
                <Input id="quote-customer" value={customerName} maxLength={160} invalid={invalid('quote-customer')} onChange={(e) => setCustomerName(e.target.value)} />
              </label>
              <label htmlFor="quote-vehicle" className="flex flex-col gap-1.5">
                <Bilingual en="Vehicle" size="sm" />
                <Input id="quote-vehicle" value={vehicleLabel} maxLength={120} invalid={invalid('quote-vehicle')} onChange={(e) => setVehicleLabel(e.target.value)} />
              </label>
              <label htmlFor="quote-valid" className="flex flex-col gap-1.5">
                <Bilingual en="Valid until" size="sm" />
                <Input id="quote-valid" type="date" dir="ltr" className="font-mono" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
              </label>
            </div>
          </Card>

          <Card padded className="flex flex-col gap-4">
            <Bilingual en="Items" as="h2" className="font-display text-xl font-bold text-heading" />
            {lines.map((line, index) => (
              <fieldset key={line.key} className="m-0 grid grid-cols-1 gap-3 rounded-lg border border-border p-4 sm:grid-cols-[minmax(0,1fr)_140px_100px_140px_auto]">
                <legend className="px-1 text-xs text-muted">
                  {t('Line')} <span dir="ltr" className="font-mono">{index + 1}</span>
                </legend>
                <label htmlFor={fieldId(line.key, 'description')} className="flex flex-col gap-1.5">
                  <Bilingual en="Description" size="sm" />
                  <Input id={fieldId(line.key, 'description')} value={line.description} maxLength={300} invalid={invalid(fieldId(line.key, 'description'))} onChange={(e) => update(line.key, { description: e.target.value })} />
                </label>
                <label htmlFor={fieldId(line.key, 'kind')} className="flex flex-col gap-1.5">
                  <Bilingual en="Type" size="sm" />
                  <Select id={fieldId(line.key, 'kind')} value={line.kind} onChange={(e) => update(line.key, { kind: e.target.value as DraftLine['kind'] })}>
                    <option value="labour">{t('Labour')}</option>
                    <option value="part">{t('Part')}</option>
                  </Select>
                </label>
                <label htmlFor={fieldId(line.key, 'qty')} className="flex flex-col gap-1.5">
                  <Bilingual en="Qty" size="sm" />
                  <Input id={fieldId(line.key, 'qty')} inputMode="decimal" dir="ltr" className="font-mono" value={line.qty} invalid={invalid(fieldId(line.key, 'qty'))} onChange={(e) => update(line.key, { qty: e.target.value })} />
                </label>
                <label htmlFor={fieldId(line.key, 'price')} className="flex flex-col gap-1.5">
                  <Bilingual en="Unit price (SAR)" size="sm" />
                  <Input id={fieldId(line.key, 'price')} inputMode="decimal" dir="ltr" className="font-mono" placeholder="0.00" value={line.price} invalid={invalid(fieldId(line.key, 'price'))} onChange={(e) => update(line.key, { price: e.target.value })} />
                </label>
                <div className="flex items-end">
                  <Button
                    variant="ghost"
                    size="md"
                    disabled={lines.length === 1}
                    aria-label={`${t('Remove line')} ${index + 1}`}
                    onClick={() => setLines((current) => current.filter((item) => item.key !== line.key))}
                  >
                    <Icon name="Trash2" size={16} />
                  </Button>
                </div>
              </fieldset>
            ))}
            <div>
              <Button variant="secondary" size="md" onClick={() => setLines((current) => [...current, blankLine()])} disabled={lines.length >= 200}>
                <Icon name="Plus" size={16} />
                {t('Add line')}
              </Button>
            </div>
          </Card>

          <Card padded className="flex flex-col gap-1.5">
            <label htmlFor="quote-notes">
              <Bilingual en="Notes for the customer" size="sm" />
            </label>
            <Textarea id="quote-notes" rows={3} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Card>
        </div>

        <aside className={isMobile ? 'flex min-w-0 flex-col gap-4' : 'flex min-w-0 flex-[1_1_320px] flex-col gap-4'}>
          <Card padded className="flex flex-col gap-3" aria-label={t('Quote total')}>
            <div className="flex items-center justify-between gap-2">
              <Bilingual en="Quote total" as="h2" className="font-display text-xl font-bold text-heading" />
              <span className="text-xs text-muted">{t('Provisional')}</span>
            </div>
            <div className="flex items-baseline justify-between gap-3 text-sm text-body">
              <span>{t('Before VAT')}</span>
              <Money halalas={preview.subtotalHalalas} className="font-semibold text-heading" />
            </div>
            <VatLine vatHalalas={preview.taxHalalas} />
            <div className="flex items-baseline justify-between gap-3 border-t border-border pt-3">
              <span className="font-semibold text-heading">{t('Total')}</span>
              <Money halalas={preview.totalHalalas} className="text-xl font-bold text-heading" />
            </div>
            {validUntil ? (
              <p className="m-0 text-xs text-muted">
                {t('Valid until')} <span dir="ltr" className="font-mono">{validUntil}</span>
              </p>
            ) : null}
            {hint ? <p className="m-0 text-xs font-semibold text-orange-ink">{hint}</p> : null}
            <p className="m-0 text-xs text-muted">{t('A preview. The server prices the quote when it is saved.')}</p>
            {!isLive ? (
              <p className="m-0 text-xs text-muted">{t('Writes need the API. Set VITE_API_URL to save a real quote.')}</p>
            ) : null}
          </Card>
          {!isMobile ? <div className="flex justify-end">{save}</div> : null}
        </aside>
      </div>

    </>
  )

  /* Phone: the board's sub-header over one scroller over the action bar. */
  if (isMobile) {
    return (
      <PhoneFrame backTo="/quotes" title="Quick quote" action={save}>
        {body}
      </PhoneFrame>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-6">
      <PageHeader
        title="Quick quote"
        titleEn="Quick quote"
        subtitle="A price for the customer before the car is checked in"
        breadcrumb={[{ label: t('Quotations'), to: '/quotes' }, { label: t('Quick quote') }]}
      />
      {body}
    </div>
  )
}
