import { useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/Toast'
import { useCollection, queryKeys } from '@/data/useCollection'
import { fromHalalas, typedHalalas } from '@/screens/finance/money'
import { AmountError, isUnreadableAmount } from '@/screens/finance/AmountError'
import { usePreferences } from '@/providers/PreferencesProvider'
import type { PartRow } from '@/data/repository'
import { refusalText } from '@/lib/refusal-text'
import { replaceEstimateLines, type EstimateLineRow } from './api'

/** The draft estimate's live line editor (P1-1, C2).
 *
 *  Once «إنشاء عرض السعر» creates the estimate, this keeps the editor open
 *  for as long as the estimate is a **draft**: labour and parts lines can be
 *  added, edited and removed, parts lines pick from inventory (name, SKU and
 *  stock) instead of free text, and failed inspection items can be pulled in
 *  as lines wholesale. Saving is the same full-replace `PATCH /estimates/:id`
 *  the canned-job panel uses — the server re-sums the subtotal, applies the
 *  discount and computes the 15% VAT, so every figure the tables above print
 *  afterwards is the server's own.
 *
 *  The moment the estimate leaves draft — sent to the customer, approved,
 *  anything — the editor is gone and the tables are the read-only record.
 *  The server holds the same line (an approved estimate is a 409, and status
 *  moves by PATCH are whitelisted); this is the UI agreeing with it rather
 *  than trusting it.
 *
 *  A part line without an inventory SKU is allowed but labelled «Non-stock»
 *  on its face — a free-text part that looked like a stocked one is how a
 *  fitting gets billed for a part nobody ordered. */

interface DraftLine {
  key: number
  /** The stored line this row is; none until it has been saved. */
  id?: string
  /** The inspection finding this row was raised for, until it is saved. */
  findingId?: string
  kind: 'part' | 'labour'
  desc: string
  /** The line's Arabic description as the server holds it (a canned job's
   *  bilingual line). Carried through every save so a quantity-only edit does
   *  not erase it; dropped once the English description is changed, since
   *  the Arabic no longer describes the same thing. */
  descAr: string | null
  qty: string
  /** SAR as typed; halalas only at the boundary. */
  unit: string
  /** A `parts.sku` when the line picked from inventory; empty = non-stock. */
  partSku: string
}

/** An inspection finding the editor can raise a line for. */
export interface EditableFinding {
  id: string
  item: string
  itemAr?: string | null
  severity: string
}

function fromServer(rows: readonly EstimateLineRow[]): DraftLine[] {
  return rows.map((row, index) => ({
    key: index + 1,
    id: row.id,
    kind: row.kind === 'labour' ? 'labour' : 'part',
    desc: row.description ?? '',
    descAr: row.descriptionAr ?? null,
    qty: String(row.qty ?? 1),
    unit: String(fromHalalas(row.unitPriceHalalas ?? 0)),
    partSku: row.partSku ?? '',
  }))
}

function blank(key: number, kind: DraftLine['kind']): DraftLine {
  return { key, kind, desc: '', descAr: null, qty: '1', unit: '', partSku: '' }
}

export function DraftLinesEditor({
  estimateRef,
  serverRows,
  openFindings,
  onDirtyChange,
}: {
  estimateRef: string
  serverRows: readonly EstimateLineRow[]
  openFindings: readonly EditableFinding[]
  /** Told when unsaved edits appear or go. */
  onDirtyChange: (dirty: boolean) => void
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const parts = useCollection('parts')
  const partRows = (parts.data ?? []) as readonly PartRow[]

  const [rows, setRows] = useState<DraftLine[]>(() => fromServer(serverRows))
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  /** Bumped on every edit. A save clears `dirty` only when no edit landed
   *  while its request was in flight — otherwise the newer edits would be
   *  overwritten by the server rows the moment `dirty` went false. */
  const revision = useRef(0)

  function touch() {
    revision.current += 1
    setDirty(true)
  }

  /* The server's rows are the truth the editor starts from; they change
   * under it only when a save of its own comes back (or the canned-job panel
   * applies), so an unedited editor follows them and a dirty one does not —
   * reload the world under the user's typing and their edits are gone. */
  useEffect(() => {
    if (!dirty) setRows(fromServer(serverRows))
  }, [serverRows, dirty])

  useEffect(() => {
    onDirtyChange(dirty)
    return () => onDirtyChange(false)
  }, [dirty, onDirtyChange])

  const findingsPending = useMemo(() => {
    const raised = new Set(rows.map((row) => row.findingId))
    return openFindings.filter((finding) => !raised.has(finding.id))
  }, [openFindings, rows])

  function update(key: number, patch: Partial<DraftLine>) {
    touch()
    setRows((current) =>
      current.map((row) => {
        if (row.key !== key) return row
        const descChanged = patch.desc !== undefined && patch.desc !== row.desc
        return { ...row, ...patch, ...(descChanged ? { descAr: null } : {}) }
      }),
    )
  }

  function add(kind: DraftLine['kind']) {
    touch()
    setRows((current) => [...current, blank(current.length + 1, kind)])
  }

  function remove(key: number) {
    touch()
    setRows((current) => current.filter((row) => row.key !== key).map((row, index) => ({ ...row, key: index + 1 })))
  }

  /** A failed inspection item, raised as a line the editor holds: the item's
   *  own words as the description, priced by whoever is editing. Kind starts
   *  as a part (most findings name one) and is one select away from labour. */
  function addFinding(finding: EditableFinding) {
    touch()
    setRows((current) => [
      ...current,
      { ...blank(current.length + 1, 'part'), desc: finding.item, descAr: finding.itemAr ?? null, findingId: finding.id },
    ])
  }

  function addAllFindings() {
    touch()
    setRows((current) => [
      ...current,
      ...findingsPending.map((finding, index) => ({
        ...blank(current.length + 1 + index, 'part'),
        desc: finding.item,
        descAr: finding.itemAr ?? null,
        findingId: finding.id,
      })),
    ])
  }

  function pickPart(key: number, sku: string) {
    const part = partRows.find((row) => row.sku === sku)
    update(key, {
      partSku: sku,
      desc: part ? part.name : '',
      /* The catalog's price is the starting point, not the verdict — the
       * estimate may price differently, and the field stays editable. */
      unit: part?.priceHalalas != null ? String(fromHalalas(part.priceHalalas)) : '',
    })
  }

  async function save() {
    const invalid = rows.find(
      (row) =>
        !row.desc.trim() ||
        !(Number(row.qty) > 0) ||
        typedHalalas(row.unit) === null ||
        (typedHalalas(row.unit) ?? 0) < 0,
    )
    if (rows.length === 0) {
      toast.show({ title: t('Add at least one line'), description: t('An estimate with no lines cannot be priced.'), error: true })
      return
    }
    if (invalid) {
      toast.show({
        title: t('One line is not ready'),
        description: t('Every line needs a description, a quantity above zero and a unit price of zero or more.'),
        error: true,
      })
      return
    }
    setSaving(true)
    const submitted = revision.current
    try {
      await replaceEstimateLines(estimateRef, rows.map((row) => ({
        ...(row.id ? { id: row.id } : {}),
        ...(row.findingId ? { findingId: row.findingId } : {}),
        description: row.desc.trim(),
        ...(row.descAr?.trim() ? { descriptionAr: row.descAr.trim() } : {}),
        kind: row.kind,
        qty: Number(row.qty),
        unitPriceHalalas: Math.max(0, typedHalalas(row.unit) ?? 0),
        ...(row.kind === 'part' && row.partSku.trim() ? { partSku: row.partSku.trim() } : {}),
      })))
      if (revision.current === submitted) setDirty(false)
      await client.invalidateQueries({ queryKey: ['estimate-lines', estimateRef] })
      await client.invalidateQueries({ queryKey: queryKeys.all('estimates') })
      await client.invalidateQueries({ queryKey: queryKeys.all('inspectionFindings') })
      toast.show({ title: t('Lines saved'), description: t('The server re-priced the estimate.') })
    } catch (cause) {
      toast.show({
        title: t('Could not save the lines'),
        description: refusalText(cause, t, rtl),
        error: true,
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3">
        {rows.map((row) => (
          <div
            key={row.key}
            className="flex flex-wrap items-end gap-2.5 rounded-xl border border-border bg-inset p-3"
          >
            <label className="flex w-28 flex-col gap-1 text-xs text-muted">
              {t('Type')}
              <Select
                value={row.kind}
                onChange={(e) => update(row.key, { kind: e.target.value as DraftLine['kind'] })}
                aria-label={t('Type')}
              >
                <option value="part">{t('Part')}</option>
                <option value="labour">{t('Labour')}</option>
              </Select>
            </label>
            {row.kind === 'part' ? (
              <label className="flex min-w-[220px] flex-1 flex-col gap-1 text-xs text-muted">
                {t('From inventory')}
                <Select
                  value={row.partSku}
                  onChange={(e) => (e.target.value === '' ? update(row.key, { partSku: '' }) : pickPart(row.key, e.target.value))}
                  aria-label={t('From inventory')}
                >
                  <option value="">{t('Non-stock (typed by hand)')}</option>
                  {partRows.map((part) => (
                    <option key={part.sku} value={part.sku}>
                      {`${part.name} — ${part.sku} · ${t('In stock')}: ${part.stock ?? '—'}`}
                    </option>
                  ))}
                </Select>
              </label>
            ) : null}
            <label className="flex min-w-[180px] flex-1 flex-col gap-1 text-xs text-muted">
              {t('Description')}
              <Input
                value={row.desc}
                maxLength={300}
                onChange={(e) => update(row.key, { desc: e.target.value })}
                aria-label={t('Description')}
              />
            </label>
            <label className="flex w-20 flex-col gap-1 text-xs text-muted">
              {row.kind === 'labour' ? t('Hours') : t('Qty')}
              <Input
                value={row.qty}
                inputMode="decimal"
                onChange={(e) => update(row.key, { qty: e.target.value })}
                aria-label={row.kind === 'labour' ? t('Hours') : t('Qty')}
              />
            </label>
            <label className="flex w-28 flex-col gap-1 text-xs text-muted">
              {row.kind === 'labour' ? t('Rate (SAR)') : t('Unit Price')}
              <Input
                value={row.unit}
                invalid={isUnreadableAmount(row.unit)}
                aria-describedby={isUnreadableAmount(row.unit) ? `draft-line-${row.key}-price-error` : undefined}
                inputMode="decimal"
                onChange={(e) => update(row.key, { unit: e.target.value })}
                aria-label={row.kind === 'labour' ? t('Rate (SAR)') : t('Unit Price')}
              />
              <AmountError id={`draft-line-${row.key}-price-error`} text={row.unit} />
            </label>
            <Button variant="ghost" onClick={() => remove(row.key)} aria-label={`${t('Remove')}: ${row.desc || t('Description')}`}>
              <Icon name="Trash2" size={14} />
              {t('Remove')}
            </Button>
            {row.kind === 'part' && !row.partSku.trim() ? (
              <Badge background="var(--orange-tint)" color="var(--text-body)">{t('Non-stock')}</Badge>
            ) : null}
          </div>
        ))}
        {rows.length === 0 ? (
          <p className="m-0 rounded-xl border border-border bg-inset px-3.5 py-3 text-xs text-muted">
            {t('The draft has no lines yet. Add one below, or pull the inspection’s failed items in.')}
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <Button variant="outline" onClick={() => add('part')}>
          <Icon name="PackagePlus" size={14} />
          {t('Add part line')}
        </Button>
        <Button variant="outline" onClick={() => add('labour')}>
          <Icon name="Wrench" size={14} />
          {t('Add labour line')}
        </Button>
        <Button variant="outline" onClick={addAllFindings} disabled={findingsPending.length === 0}>
          <Icon name="SearchCheck" size={14} />
          {t('Add recommended from inspection')}
        </Button>
        <Button onClick={() => void save()} disabled={saving || !dirty}>
          <Icon name="Save" size={14} />
          {saving ? t('Saving...') : t('Save lines')}
        </Button>
      </div>

      {/* The findings the button above will raise, one line each — named
          here so the person pressing it knows exactly what it adds. */}
      {openFindings.length > 0 ? (
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {openFindings.map((finding) => {
            const pending = findingsPending.some((row) => row.id === finding.id)
            return (
              <li key={finding.id} className="flex min-h-9 flex-wrap items-center gap-2.5">
                <span className="min-w-[7rem] flex-1 break-words text-[13px] text-body">{(rtl && finding.itemAr) || t(finding.item)}</span>
                <span className="inline-flex h-6 items-center whitespace-nowrap rounded bg-orange-tint px-2 font-action text-xs font-semibold text-salis-orange-ink">
                  {t(finding.severity)}
                </span>
                {pending ? (
                  <Button variant="ghost" onClick={() => addFinding(finding)}>
                    <Icon name="Plus" size={14} />
                    {t('Add to estimate')}
                  </Button>
                ) : (
                  <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t('On the estimate')}</Badge>
                )}
              </li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}
