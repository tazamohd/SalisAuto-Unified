import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Money } from '@/components/ui/Money'
import { useToast } from '@/components/ui/Toast'
import { useModal } from '@/components/ui/Modal'
import { usePreferences } from '@/providers/PreferencesProvider'
import { toHalalas } from '@/screens/finance/money'
import { useEstimateRefusalText } from './estimate-refusals'
import { replaceEstimateLines, type EstimateLineInput, type EstimateLineRow } from './api'

/** The live line editor for a draft (or still-undecided sent) estimate.
 *
 *  The audit of 22–23 Nov (C2) found the estimate frozen the moment it was
 *  created: no add, no edit, no delete. The server never had that rule — a
 *  draft or sent estimate's lines are written through the existing full-replace
 *  `PATCH /estimates/:id` (`server/src/routes/estimates.ts`), the same call the
 *  canned-job apply already uses, and only an approved estimate is a 409.
 *  So this is frontend-only: every save sends the whole set of lines with the
 *  one change applied, and the server recomputes the totals.
 *
 *  Two server facts shape the UI:
 *
 *  - the contract requires at least one line (`estimateUpdate.lines.min(1)`),
 *    so deleting the last line is not offered rather than offered and refused;
 *  - the replace rewrites the line rows (version bump; each line's `_id` is
 *    sent so an existing line keeps its id and a released finding's
 *    `estimateLineId` link stays live), and the estimate's version bump means
 *    an approval link already in the customer's hands goes stale by design and
 *    must be reissued — the note below says so instead of letting the advisor
 *    find out from the customer.
 *
 *  Money: the typed SAR price becomes integer halalas through `toHalalas`
 *  (decimal text, never `Number(x) * 100`); no total is computed here — the
 *  totals on screen stay the server's own figures.
 *
 *  Callers gate on `can('estimates', 'e')`, a live API and a draft/sent
 *  status; this component only does the editing. */
export function EstimateLinesEditor({
  estimateRef,
  lines,
  onSaved,
}: {
  estimateRef: string
  lines: readonly EstimateLineRow[]
  onSaved: () => void | Promise<unknown>
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const { confirm } = useModal()
  const refusalText = useEstimateRefusalText()
  const [busy, setBusy] = useState(false)
  /** The id of the line loaded into the form; null means the form adds. */
  const [editingId, setEditingId] = useState<string | null>(null)
  const [description, setDescription] = useState('')
  const [descriptionAr, setDescriptionAr] = useState('')
  const [kind, setKind] = useState<'part' | 'labour'>('labour')
  const [qty, setQty] = useState('1')
  const [price, setPrice] = useState('')
  const [partSku, setPartSku] = useState('')

  /* Same validation the create panel applies: qty exact to three decimals,
   * price parsed as decimal text into halalas. */
  const typedQty = /^\d+(\.\d{1,3})?$/.test(qty.trim()) ? Number(qty.trim()) : null
  const priceHalalas = toHalalas(price)
  /* Audit M7: an invalid number used to only disable the button, silently.
   * The reason now sits under the offending field — shown once the field has
   * content, so an untouched form is not a wall of complaints. */
  const qtyReason =
    qty.trim() && (typedQty === null || typedQty <= 0)
      ? 'Enter a quantity above zero — up to three decimals, with no minus sign.'
      : null
  const priceReason =
    price.trim() && (priceHalalas === null || priceHalalas < 0)
      ? 'Enter a unit price of zero or more, like 125.50.'
      : null
  const ready =
    description.trim().length > 0 && typedQty !== null && typedQty > 0 && priceHalalas !== null && priceHalalas >= 0

  function toInput(row: EstimateLineRow): EstimateLineInput {
    return {
      /* The line keeps its id across the full-replace save, so a released
       * inspection finding's `estimateLineId` link to it stays live. */
      _id: row.id,
      description: row.description,
      descriptionAr: row.descriptionAr ?? undefined,
      kind: row.kind === 'labour' ? 'labour' : 'part',
      qty: row.qty,
      unitPriceHalalas: row.unitPriceHalalas,
      partSku: row.partSku ?? undefined,
    }
  }

  function clearForm() {
    setEditingId(null)
    setDescription('')
    setDescriptionAr('')
    setKind('labour')
    setQty('1')
    setPrice('')
    setPartSku('')
  }

  function startEdit(row: EstimateLineRow) {
    setEditingId(row.id)
    setDescription(row.description)
    setDescriptionAr(row.descriptionAr ?? '')
    setKind(row.kind === 'labour' ? 'labour' : 'part')
    setQty(String(row.qty))
    setPrice((row.unitPriceHalalas / 100).toFixed(2))
    setPartSku(row.partSku ?? '')
  }

  async function replaceWith(next: EstimateLineInput[], success: string, failure: string) {
    setBusy(true)
    try {
      await replaceEstimateLines(estimateRef, next)
      await onSaved()
      toast.show({ title: t(success) })
      clearForm()
    } catch (cause) {
      /* The server's own sentence wherever it has one — it alone knows which
       * rule refused (an approved estimate's 409, the lifecycle's 422, a
       * version conflict) — with the known refusals read in Arabic too. */
      toast.show({
        title: t(failure),
        description: refusalText(cause, t('Something went wrong. Nothing was saved.')),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  async function save() {
    if (!ready) return
    const formLine: EstimateLineInput = {
      description: description.trim(),
      ...(descriptionAr.trim() ? { descriptionAr: descriptionAr.trim() } : {}),
      kind,
      qty: typedQty as number,
      unitPriceHalalas: priceHalalas as number,
      ...(kind === 'part' && partSku.trim() ? { partSku: partSku.trim() } : {}),
    }
    const next = editingId
      ? lines.map((row) => (row.id === editingId ? { ...formLine, _id: editingId } : toInput(row)))
      : [...lines.map(toInput), formLine]
    await replaceWith(next, editingId ? 'Line saved' : 'Line added', 'Could not save the line')
  }

  async function remove(row: EstimateLineRow) {
    const ok = await confirm({
      title: 'Delete this line?',
      description: row.description,
      icon: 'Trash2',
      confirmLabel: 'Delete line',
      destructive: true,
      variant: 'lifecycle',
    })
    if (!ok) return
    if (editingId === row.id) clearForm()
    await replaceWith(
      lines.filter((other) => other.id !== row.id).map(toInput),
      'Line deleted',
      'Could not delete the line',
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {lines.length > 0 ? (
        <ul className="m-0 flex list-none flex-col p-0">
          {lines.map((row) => (
            <li
              key={row.id}
              className="flex min-h-11 flex-wrap items-center gap-3 border-0 border-t border-solid border-border py-2 first:border-t-0"
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[13px] font-semibold text-body">{row.description}</span>
                <span className="text-[11px] text-muted">
                  {t(row.kind === 'labour' ? 'Labor' : 'Part')} · <span dir="ltr">{row.qty}</span> ×{' '}
                  <Money sar={row.unitPriceHalalas / 100} bare className="text-muted" />
                  {row.partSku ? <span dir="ltr"> · {row.partSku}</span> : null}
                </span>
              </span>
              <Button variant="outline" size="sm" disabled={busy} onClick={() => startEdit(row)}>
                <Icon name="Pencil" size={13} />
                {t('Edit')}
              </Button>
              {/* The contract keeps at least one line on an estimate
                  (`lines.min(1)`), so the last line offers no delete rather
                  than a delete the server would refuse. */}
              {lines.length > 1 ? (
                <Button variant="outline" size="sm" disabled={busy} onClick={() => void remove(row)}>
                  <Icon name="Trash2" size={13} />
                  {t(busy ? 'Deleting...' : 'Delete')}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="flex flex-col gap-3 border-0 border-t border-solid border-border pt-4 first:border-t-0 first:pt-0">
        <p className="m-0 text-[12px] font-semibold text-heading">
          {t(editingId ? 'Edit the line' : 'Add a line')}
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm font-semibold text-heading">
            {t('Description')}
            <Input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} disabled={busy} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold text-heading">
            {t('Description (Arabic)')}
            <Input dir="rtl" value={descriptionAr} onChange={(e) => setDescriptionAr(e.target.value)} maxLength={300} disabled={busy} />
          </label>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <label className="flex flex-col gap-1 text-sm font-semibold text-heading">
            {t('Type')}
            <Select value={kind} disabled={busy} onChange={(e) => setKind(e.target.value === 'part' ? 'part' : 'labour')}>
              <option value="labour">{t('Labor')}</option>
              <option value="part">{t('Part')}</option>
            </Select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold text-heading">
            {t('Quantity')}
            <Input
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              inputMode="decimal"
              dir="ltr"
              className="font-mono"
              disabled={busy}
              aria-invalid={qtyReason ? true : undefined}
              aria-describedby={qtyReason ? 'estimate-line-qty-reason' : undefined}
            />
            {qtyReason ? (
              <span id="estimate-line-qty-reason" className="text-[12px] font-medium text-orange-ink">
                {t(qtyReason)}
              </span>
            ) : null}
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold text-heading">
            {t('Unit price (SAR, before VAT)')}
            <Input
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              inputMode="decimal"
              dir="ltr"
              className="font-mono"
              disabled={busy}
              aria-invalid={priceReason ? true : undefined}
              aria-describedby={priceReason ? 'estimate-line-price-reason' : undefined}
            />
            {priceReason ? (
              <span id="estimate-line-price-reason" className="text-[12px] font-medium text-orange-ink">
                {t(priceReason)}
              </span>
            ) : null}
          </label>
          {kind === 'part' ? (
            <label className="flex flex-col gap-1 text-sm font-semibold text-heading">
              {t('Part SKU')}
              <Input value={partSku} onChange={(e) => setPartSku(e.target.value)} maxLength={64} dir="ltr" className="font-mono" disabled={busy} />
            </label>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {editingId ? (
            <Button variant="secondary" disabled={busy} onClick={clearForm}>
              {t('Cancel')}
            </Button>
          ) : null}
          <Button disabled={!ready || busy} onClick={() => void save()}>
            <Icon name={editingId ? 'Check' : 'Plus'} size={14} />
            {t(busy ? 'Saving...' : editingId ? 'Save line' : 'Add line')}
          </Button>
        </div>
        <p className="m-0 text-[11px] leading-relaxed text-muted">
          {t('Saving a change rewrites the estimate’s lines and totals, so an approval link already sent to the customer goes stale and must be reissued.')}
        </p>
      </div>
    </div>
  )
}
