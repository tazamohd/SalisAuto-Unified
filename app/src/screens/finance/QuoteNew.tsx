// Design: project/workshop-flow/QuoteNew.dc.html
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
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { isLive, RepositoryError, type CannedJobRow } from '@/data/repository'
import { useCreate, type RowOf } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { endOfWorkshopDay } from '@/lib/estimate-validity'
import { refusalText } from '@/lib/refusal-text'
import { usePreferences } from '@/providers/PreferencesProvider'
import { fetchCannedJobLines } from '@/screens/workshop/canned-job-api'
import { computeInvoiceTotals, typedHalalas } from './money'
import { QuoteCustomerCard, type QuoteCustomerValue } from './QuoteCustomerCard'
import { QuotePriceList } from './QuotePriceList'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'

/** Quick quote (QuoteNew.dc.html) — a price for a customer before the car is
 *  checked in.
 *
 *  Saved as an estimate with no job card (`POST /estimates` without
 *  `jobCardId`, which the contract already allows), so the quote is approved,
 *  signed and invoiced through the estimate controls and opens on the
 *  estimate screen once saved. The totals beside the lines are a provisional
 *  preview from the same VAT rule the server applies (`money.ts`); the
 *  estimate's figures are the server's sum of these lines.
 *
 *  Board regions: the customer block (name, a +966 mobile that finds an
 *  existing customer, that customer's vehicles) is `QuoteCustomerCard`; the
 *  price list is the workshop's canned jobs (`QuotePriceList`), whose lines
 *  are copied onto the quote. Send via WhatsApp, PDF / Book and the
 *  suggestion card are shown as not available: no WhatsApp provider is
 *  configured, an unsaved quote has no document to print, no route books an
 *  appointment from a quote, and nothing generates suggestions. */

interface DraftLine {
  key: number
  description: string
  kind: 'part' | 'labour'
  qty: string
  price: string
  descriptionAr?: string
  partSku?: string
  /** The price-list package this line was copied from, so unticking the
   *  package removes exactly its lines. */
  pkg?: string
}

const QTY = /^\d+(\.\d{1,3})?$/

let nextKey = 1
const blankLine = (): DraftLine => ({ key: nextKey++, description: '', kind: 'labour', qty: '1', price: '' })

const fieldId = (key: number, field: string) => `quote-line-${key}-${field}`

/** Halalas as the SAR text the price field holds: exact, no float maths. */
const sarText = (halalas: number) => `${Math.floor(halalas / 100)}.${String(halalas % 100).padStart(2, '0')}`

const isBlank = (line: DraftLine) => !line.pkg && !line.description.trim() && !line.price.trim()

export function QuoteNew() {
  const { t, rtl } = usePreferences()
  /* On a phone the shell's navy app bar is the only header, and it names
   * the page as the board's mobile canvas does; without this it fell back
   * to the wordmark or the nav section's label. */
  useMobileAppBar({ title: t('Quick quote') })
  const navigate = useNavigate()
  const toast = useToast()
  const isMobile = useIsMobile()
  const create = useCreate('estimates')

  const [who, setWho] = useState<QuoteCustomerValue>({
    customerName: '',
    phone: '',
    customer: null,
    vehicleId: '',
    vehicleLabel: '',
    validUntil: '',
  })
  const [packages, setPackages] = useState<ReadonlySet<string>>(() => new Set())
  const [busyPackage, setBusyPackage] = useState<string | null>(null)
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState<DraftLine[]>(() => [blankLine()])
  const [issues, setIssues] = useState<ValidationIssue[]>([])
  const [saving, setSaving] = useState(false)

  const priced = lines.map((line) => ({
    qty: QTY.test(line.qty.trim()) ? Number(line.qty.trim()) : null,
    unitPriceHalalas: line.price.trim() === '' ? null : typedHalalas(line.price),
  }))
  const preview = computeInvoiceTotals(
    priced
      .filter((line) => line.qty !== null && line.unitPriceHalalas !== null)
      .map((line) => ({ qty: line.qty as number, unitPriceHalalas: line.unitPriceHalalas as number })),
  )

  function update(key: number, patch: Partial<DraftLine>) {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)))
  }

  async function togglePackage(pkg: CannedJobRow, on: boolean) {
    const id = pkg._id ?? pkg.name
    if (!on) {
      setLines((current) => {
        const kept = current.filter((line) => line.pkg !== id)
        return kept.length ? kept : [blankLine()]
      })
      setPackages((current) => new Set([...current].filter((item) => item !== id)))
      return
    }
    if (!pkg._id) return
    setBusyPackage(id)
    try {
      const { rows } = await fetchCannedJobLines(pkg._id)
      const copied: DraftLine[] = rows.map((row) => ({
        key: nextKey++,
        description: row.description,
        kind: row.kind === 'part' ? 'part' : 'labour',
        qty: String(row.qty),
        price: row.unitPriceHalalas === null ? '' : sarText(row.unitPriceHalalas),
        ...(row.descriptionAr ? { descriptionAr: row.descriptionAr } : {}),
        ...(row.partSku ? { partSku: row.partSku } : {}),
        pkg: id,
      }))
      setLines((current) => [...current.filter((line) => !isBlank(line)), ...copied])
      setPackages((current) => new Set([...current, id]))
    } catch {
      toast.show({ title: t('The package lines could not be loaded. Nothing was added.'), error: true })
    } finally {
      setBusyPackage(null)
    }
  }

  function validate(): ValidationIssue[] {
    const { customerName, vehicleLabel } = who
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
    const validUntilAt = endOfWorkshopDay(who.validUntil)
    setSaving(true)
    try {
      const created = await create.mutateAsync({
        input: {
          customerName: who.customerName.trim(),
          vehicleLabel: who.vehicleLabel.trim(),
          ...(who.customer ? { customerId: who.customer.id } : {}),
          ...(who.vehicleId ? { vehicleId: who.vehicleId } : {}),
          lines: lines.map((line, index) => ({
            description: line.description.trim(),
            ...(line.descriptionAr ? { descriptionAr: line.descriptionAr } : {}),
            kind: line.kind,
            qty: priced[index]?.qty as number,
            unitPriceHalalas: priced[index]?.unitPriceHalalas as number,
            ...(line.partSku ? { partSku: line.partSku } : {}),
          })),
          /* The end of the chosen day in Riyadh, not in the browser's zone
           * (FIX-010): a laptop set to London stored 02:59 the next day. */
          ...(validUntilAt ? { validUntil: validUntilAt } : {}),
          ...(notes.trim() ? { notes: notes.trim() } : {}),
        } as unknown as Partial<RowOf<'estimates'>>,
      })
      const ref = (created as { _id?: string; id?: string }) ?? {}
      toast.show({ title: t('Quote saved'), description: ref.id })
      navigate(ref._id || ref.id ? `/estimate-detail?id=${encodeURIComponent((ref._id ?? ref.id) as string)}` : '/quotes')
    } catch (error) {
      /* The fixture build's refusal names a build variable; a user is told
       * the plain fact instead. A server refusal is said in the reader's
       * language, never as the server's English sentence. */
      const message = !(error instanceof RepositoryError)
        ? t('The quote could not be saved.')
        : error.code === 'unsupported'
          ? t('Saving needs the live server. This build is not connected to it, so the quote cannot be saved here.')
          : refusalText(error, t, rtl)
      setIssues([{ fieldId: 'quote-customer', message }])
    } finally {
      setSaving(false)
    }
  }

  const save = (
    <Button variant="primary" size="lg" loading={saving} onClick={() => void submit()} className={isMobile ? 'flex-1' : undefined}>
      {t('Save quote')}
    </Button>
  )
  const invalid = (id: string) => issues.some((issue) => issue.fieldId === id)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Quick quote"
        titleEn="Quick quote"
        subtitle="Phone enquiry"
        breadcrumb={[{ label: t('Quotations before check-in'), to: '/quotes' }, { label: t('Quick quote') }]}
      />
      {issues.length ? <ValidationSummary issues={issues} /> : null}

      <div className="flex flex-wrap gap-6">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
          <QuoteCustomerCard value={who} onChange={(patch) => setWho((current) => ({ ...current, ...patch }))} invalid={invalid} />

          <Card padded className="flex flex-col gap-4">
            <h2 className="m-0 flex flex-wrap items-baseline gap-x-2 font-display text-xl font-bold text-heading">
              {t('Items')}
              <span className="text-xs font-normal text-muted">{t('From the price list')}</span>
            </h2>
            <QuotePriceList selected={packages} busyId={busyPackage} onToggle={(pkg, on) => void togglePackage(pkg, on)} />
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

        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
          <Card padded className="flex flex-col gap-3" aria-label={t('Quote total')}>
            <div className="flex items-center justify-between gap-2">
              <Bilingual en="Total" as="h2" className="font-display text-xl font-bold text-heading" />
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
            <p className="m-0 text-xs text-muted">{t('A preview. The server prices the quote when it is saved.')}</p>
            {!isLive ? (
              <p role="note" className="m-0 text-xs font-semibold text-muted">{t('Saving needs the live server. This build is not connected to it, so the quote cannot be saved here.')}</p>
            ) : null}
          </Card>
          {!isMobile ? <div className="flex justify-end">{save}</div> : null}
          <NotAvailable
            title="Send via WhatsApp"
            reason="No WhatsApp provider is configured, so a quote cannot be sent from here."
          />
          <NotAvailable
            title="PDF and booking"
            reason="An unsaved quote has no document to print, and no route books an appointment from a quote."
          />
          <NotAvailable title="Suggestion only" reason="Nothing generates suggestions from past quotes yet." />
        </aside>
      </div>

      {isMobile ? (
        <BottomActionBar secondary={{ label: t('Add line'), icon: 'Plus', onClick: () => setLines((current) => [...current, blankLine()]) }}>
          {save}
        </BottomActionBar>
      ) : null}
    </div>
  )
}
