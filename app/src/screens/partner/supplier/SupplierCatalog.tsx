import { useMemo, useState, type FormEvent } from 'react'
import type { SupplierCatalogFilter, SupplierCatalogItemView, SupplierPartCondition } from '@contract'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { FilterChips } from '@/components/ui/Tabs'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Money } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { StatusChip } from '@/components/ui/StatusChip'
import { useToast } from '@/components/ui/Toast'
import { PartnerField } from '@/components/partner/PartnerField'
import { PartnerEmpty, PartnerLoading } from '@/components/partner/PartnerStates'
import { supplierApi } from '@/data/repository/apis-partner'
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

/** The supplier's parts catalogue - SUPCatalog (module `partnersupplier`,
 *  screen `Partner-Supplier-Catalog`).
 *
 *  The supplier's own list of what it sells, with a price and a quantity on
 *  its shelves. It is separate from any workshop's stock: a workshop sees a
 *  price only when the supplier quotes it. Prices are typed in riyals and
 *  stored as integer halalas. Bulk import of a price file is not built: no
 *  file format has been agreed, and guessing one would invent a contract. */

const CONDITION_LABEL: Record<SupplierPartCondition, string> = {
  oem: 'Original',
  aftermarket: 'Commercial',
  used: 'Used',
}

interface Draft {
  sku: string
  name: string
  nameAr: string
  brand: string
  oemNumber: string
  condition: SupplierPartCondition
  price: string
  stock: string
  threshold: string
  leadDays: string
  warranty: string
}

const emptyDraft: Draft = { sku: '', name: '', nameAr: '', brand: '', oemNumber: '', condition: 'oem', price: '', stock: '', threshold: '10', leadDays: '', warranty: '' }

const draftOf = (item: SupplierCatalogItemView): Draft => ({
  sku: item.sku,
  name: item.name,
  nameAr: item.nameAr ?? '',
  brand: item.brand ?? '',
  oemNumber: item.oemNumber ?? '',
  condition: item.condition,
  price: inputFromHalalas(item.unitPriceHalalas),
  stock: String(item.stockQty),
  threshold: String(item.lowStockThreshold),
  leadDays: item.leadTimeDays === null ? '' : String(item.leadTimeDays),
  warranty: item.warrantyMonths === null ? '' : String(item.warrantyMonths),
})

export function SupplierCatalog() {
  const { t } = usePreferences()
  const toast = useToast()
  const failureText = useFailureText()
  const { can, isDriver } = useSupplierGrants()
  const [filter, setFilter] = useState<SupplierCatalogFilter>('all')
  const [search, setSearch] = useState('')
  const [applied, setApplied] = useState('')
  const query = useSupplierQuery((api) => api.catalog(filter, applied), `${filter}|${applied}`)
  const [editing, setEditing] = useState<SupplierCatalogItemView | 'new' | null>(null)
  const [removing, setRemoving] = useState<SupplierCatalogItemView | null>(null)

  const counts = query.state.status === 'ready' ? query.state.data.counts : null
  const options = useMemo(
    () => [
      { id: 'all', label: 'Items', count: counts?.all },
      { id: 'low', label: 'Low stock', count: counts?.low },
      { id: 'out', label: 'Out of stock', count: counts?.out },
    ],
    [counts],
  )
  const mayEdit = can('e') && !isDriver
  const mayRemove = can('d') && !isDriver

  const stockChip = (item: SupplierCatalogItemView) => {
    if (item.stockQty === 0) return <StatusChip tone="attention">{t('Out of stock')}</StatusChip>
    if (item.stockQty <= item.lowStockThreshold) return <StatusChip tone="attention">{t('Low stock')}</StatusChip>
    return null
  }

  const columns: Column<SupplierCatalogItemView>[] = [
    {
      header: 'Item',
      cell: (row) => (
        <span className="flex flex-col">
          <span className="font-semibold text-heading">{row.name}</span>
          <span className="text-xs text-muted" dir="ltr">
            {row.sku}
            {row.oemNumber ? ` · ${row.oemNumber}` : ''}
          </span>
        </span>
      ),
    },
    { header: 'Type', cell: (row) => t(CONDITION_LABEL[row.condition]) },
    { header: 'Price', cell: (row) => <Money halalas={row.unitPriceHalalas} />, align: 'end' },
    {
      header: 'Stock',
      cell: (row) => (
        <span className="flex items-center gap-2">
          <span dir="ltr" className="font-mono">
            {row.stockQty}
          </span>
          {stockChip(row)}
        </span>
      ),
    },
    {
      header: 'Action',
      cell: (row) => (
        <span className="flex flex-wrap gap-2">
          {mayEdit ? (
            <Button size="sm" variant="outline" onClick={() => setEditing(row)}>
              {t('Edit')}
            </Button>
          ) : null}
          {mayRemove ? (
            <Button size="sm" variant="ghost" onClick={() => setRemoving(row)}>
              {t('Remove')}
            </Button>
          ) : null}
        </span>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t('Catalogue and prices')}
        titleEn="Catalogue and prices"
        subtitle={t('What you sell, at what price, and how many you have.')}
        primaryAction={
          mayEdit ? (
            <Button onClick={() => setEditing('new')}>{t('Add an item')}</Button>
          ) : undefined
        }
      />

      <form
        className="flex flex-col gap-3 sm:flex-row sm:items-center"
        role="search"
        onSubmit={(event) => {
          event.preventDefault()
          setApplied(search.trim())
        }}
      >
        <div className="flex-1">
          <Input aria-label={t('Search the catalogue')} value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('Name, SKU or part number')} />
        </div>
        <Button type="submit" variant="outline">
          {t('Search')}
        </Button>
      </form>

      <FilterChips label="Filter the catalogue" options={options} value={filter} onChange={(id) => setFilter(id as SupplierCatalogFilter)} />

      <Card padded className="flex flex-col gap-4">
        <SupplierBoundary query={query} loading={<PartnerLoading />}>
          {({ items }) =>
            items.length === 0 ? (
              <PartnerEmpty
                icon="Store"
                title={applied || filter !== 'all' ? t('No items match') : t('Your catalogue is empty')}
                description={
                  applied || filter !== 'all'
                    ? t('Change the filter or the search.')
                    : mayEdit
                      ? t('Add the parts you sell so you can price requests from them.')
                      : t('Your account owner can add the parts you sell.')
                }
                action={mayEdit && !applied && filter === 'all' ? { label: t('Add an item'), onClick: () => setEditing('new') } : undefined}
              />
            ) : (
              <DataTable
                caption="Catalogue"
                columns={columns}
                rows={items}
                rowKey={(row) => row.id}
                mobileCard={(row) => (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="flex flex-col">
                        <span className="font-semibold text-heading">{row.name}</span>
                        <span className="text-xs text-muted" dir="ltr">
                          {row.sku}
                        </span>
                      </span>
                      <Money halalas={row.unitPriceHalalas} />
                    </div>
                    <span className="flex items-center gap-2 text-sm">
                      {t('Stock')}
                      <span dir="ltr" className="font-mono">
                        {row.stockQty}
                      </span>
                      {stockChip(row)}
                    </span>
                    <span className="flex gap-2">
                      {mayEdit ? (
                        <Button size="sm" variant="outline" onClick={() => setEditing(row)}>
                          {t('Edit')}
                        </Button>
                      ) : null}
                      {mayRemove ? (
                        <Button size="sm" variant="ghost" onClick={() => setRemoving(row)}>
                          {t('Remove')}
                        </Button>
                      ) : null}
                    </span>
                  </div>
                )}
              />
            )
          }
        </SupplierBoundary>
      </Card>

      {editing ? (
        <ItemModal
          item={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={async (title) => {
            setEditing(null)
            toast.show({ title })
            await query.reload()
          }}
          failureText={failureText}
        />
      ) : null}

      {removing ? (
        <Modal
          open
          onClose={() => setRemoving(null)}
          title="Remove this item"
          variant="status"
          destructive
          description={`${removing.name} · ${removing.sku}`}
          footer={
            <>
              <Button variant="outline" onClick={() => setRemoving(null)}>
                {t('Cancel')}
              </Button>
              <Button
                variant="destructive"
                onClick={async () => {
                  try {
                    await supplierApi?.deleteItem(removing.id)
                    setRemoving(null)
                    toast.show({ title: t('Item removed') })
                    await query.reload()
                  } catch (cause) {
                    toast.show({ title: t('Error'), description: failureText(cause), error: true })
                  }
                }}
              >
                {t('Remove')}
              </Button>
            </>
          }
        />
      ) : null}
    </div>
  )
}

function ItemModal({
  item,
  onClose,
  onSaved,
  failureText,
}: {
  item: SupplierCatalogItemView | null
  onClose: () => void
  onSaved: (title: string) => Promise<void>
  failureText: (cause: unknown) => string
}) {
  const { t } = usePreferences()
  const [draft, setDraft] = useState<Draft>(item ? draftOf(item) : emptyDraft)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const set = (change: Partial<Draft>) => setDraft((d) => ({ ...d, ...change }))

  async function submit(event: FormEvent) {
    event.preventDefault()
    const price = halalasFromInput(draft.price)
    const stock = integerFromInput(draft.stock)
    const threshold = integerFromInput(draft.threshold)
    const lead = draft.leadDays.trim() === '' ? null : integerFromInput(draft.leadDays)
    const warranty = draft.warranty.trim() === '' ? null : integerFromInput(draft.warranty)
    if (!draft.name.trim() || (!item && !draft.sku.trim())) {
      setError(t('Enter a name and a SKU.'))
      return
    }
    if (price === null || stock === null || threshold === null || (draft.leadDays.trim() !== '' && lead === null) || (draft.warranty.trim() !== '' && warranty === null)) {
      setError(t('Check the price in riyals and the whole numbers.'))
      return
    }
    setError(null)
    setBusy(true)
    try {
      if (item) {
        await supplierApi?.updateItem(item.id, {
          name: draft.name.trim(),
          nameAr: draft.nameAr.trim() || null,
          brand: draft.brand.trim() || null,
          oemNumber: draft.oemNumber.trim() || null,
          unitPriceHalalas: price,
          stockQty: stock,
          lowStockThreshold: threshold,
          leadTimeDays: lead,
          warrantyMonths: warranty,
        })
        await onSaved(t('Item saved'))
      } else {
        await supplierApi?.createItem({
          sku: draft.sku.trim(),
          name: draft.name.trim(),
          ...(draft.nameAr.trim() ? { nameAr: draft.nameAr.trim() } : {}),
          ...(draft.brand.trim() ? { brand: draft.brand.trim() } : {}),
          ...(draft.oemNumber.trim() ? { oemNumber: draft.oemNumber.trim() } : {}),
          condition: draft.condition,
          unitPriceHalalas: price,
          stockQty: stock,
          lowStockThreshold: threshold,
          ...(lead === null ? {} : { leadTimeDays: lead }),
          ...(warranty === null ? {} : { warrantyMonths: warranty }),
        })
        await onSaved(t('Item added'))
      }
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
      title={item ? 'Edit item' : 'Add an item'}
      subject={item?.sku}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="submit" form="supplier-item-form" loading={busy}>
            {t('Save')}
          </Button>
        </>
      }
    >
      <form id="supplier-item-form" onSubmit={submit} className="grid grid-cols-2 gap-3" noValidate>
        {item ? null : (
          <>
            <PartnerField label={t('SKU')}>{(props) => <Input {...props} dir="ltr" value={draft.sku} maxLength={64} onChange={(e) => set({ sku: e.target.value })} />}</PartnerField>
            <PartnerField label={t('Type')}>
              {(props) => (
                <Select {...props} value={draft.condition} onChange={(e) => set({ condition: e.target.value as SupplierPartCondition })}>
                  {(Object.keys(CONDITION_LABEL) as SupplierPartCondition[]).map((c) => (
                    <option key={c} value={c}>
                      {t(CONDITION_LABEL[c])}
                    </option>
                  ))}
                </Select>
              )}
            </PartnerField>
          </>
        )}
        <div className="col-span-2">
          <PartnerField label={t('Name')}>{(props) => <Input {...props} value={draft.name} maxLength={200} onChange={(e) => set({ name: e.target.value })} />}</PartnerField>
        </div>
        <div className="col-span-2">
          <PartnerField label={t('Name in Arabic')}>{(props) => <Input {...props} dir="rtl" value={draft.nameAr} maxLength={200} onChange={(e) => set({ nameAr: e.target.value })} />}</PartnerField>
        </div>
        <PartnerField label={t('Brand')}>{(props) => <Input {...props} value={draft.brand} maxLength={80} onChange={(e) => set({ brand: e.target.value })} />}</PartnerField>
        <PartnerField label={t('Part number')}>{(props) => <Input {...props} dir="ltr" value={draft.oemNumber} maxLength={64} onChange={(e) => set({ oemNumber: e.target.value })} />}</PartnerField>
        <PartnerField label={t('Price (SAR)')}>{(props) => <Input {...props} dir="ltr" inputMode="decimal" value={draft.price} onChange={(e) => set({ price: e.target.value })} />}</PartnerField>
        <PartnerField label={t('In stock')}>{(props) => <Input {...props} dir="ltr" inputMode="numeric" value={draft.stock} onChange={(e) => set({ stock: e.target.value })} />}</PartnerField>
        <PartnerField label={t('Low-stock level')}>{(props) => <Input {...props} dir="ltr" inputMode="numeric" value={draft.threshold} onChange={(e) => set({ threshold: e.target.value })} />}</PartnerField>
        <PartnerField label={t('Lead time (days)')}>{(props) => <Input {...props} dir="ltr" inputMode="numeric" value={draft.leadDays} onChange={(e) => set({ leadDays: e.target.value })} />}</PartnerField>
        <PartnerField label={t('Warranty (months)')}>{(props) => <Input {...props} dir="ltr" inputMode="numeric" value={draft.warranty} onChange={(e) => set({ warranty: e.target.value })} />}</PartnerField>
        {error ? (
          <div className="col-span-2">
            <Alert variant="warning" title={error}>
              {null}
            </Alert>
          </div>
        ) : null}
      </form>
    </Modal>
  )
}
