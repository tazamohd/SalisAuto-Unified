import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Field, Form, FormErrorSummary, ServerValidationError, useZodForm } from '@/components/ui/Form'
import { Icon } from '@/components/ui/Icon'
import { Money, formatSar } from '@/components/ui/Money'
import { Select } from '@/components/ui/Select'
import { ErrorState, Loading, ReadOnlyNotice } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { useToast } from '@/components/ui/Toast'
import { useCollection } from '@/data/useCollection'
import { approvalLimit, canApprove as roleCanApprove } from '@/data/rbac'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import {
  asProcurementFormError,
  procurementApi,
  procurementUnavailableReason,
  type NewPurchaseOrderInput,
  type ProcurementApi,
  type PurchaseOrderLineDraft,
} from './Procurement'
import {
  type Part,
  type DraftLine,
  poTotals,
  defaultUnitCostHalalas,
  isLowStock,
} from './purchase-order/shared'
import { LineModal, SupplierModal } from './purchase-order/modals'
import { OrdersPanel } from './purchase-order/orders'

/* The order arithmetic, the line/supplier/receiving modals and the orders
 * panel live in `./purchase-order/`; this path keeps exporting all of them. */
export { VAT_RATE, poTotals, checkReceive } from './purchase-order/shared'
export type { DraftLine, ReceiveOutcome } from './purchase-order/shared'
export { ReceiveLineModal } from './purchase-order/modals'

/* ═══════════════════════════════════════════════════════════════ the screen */

const orderSchema = z.object({
  supplierId: z.string().trim().min(1, 'Choose a supplier from the directory.'),
  expectedDate: z.string().trim().min(1, 'Set the expected delivery date.'),
})

/** Create Purchase Order — `project/PurchaseOrder.dc.html`, mobile per its
 *  `.Mobile` variant.
 *
 *  Reads are live: the low-stock rail and the item picker come from the parts
 *  collection, and the supplier picker from `repository.suppliers` (F-022).
 *  Writes go through the procurement seam — raise (optionally from an approved
 *  requisition), approve within the ceiling, receive against the order — and a
 *  fixture build says so where the actions would be instead of pretending.
 *
 *  The design shows a fixed number (PO-2026-0087). Numbers are assigned by the
 *  server on save; showing an invented one would claim a record that does not
 *  exist, so the header says how the number arrives instead.
 *
 *  `api` is injected only by tests. */
export function PurchaseOrder({ api: injected }: { api?: ProcurementApi | null } = {}) {
  const { t } = usePreferences()
  const { role, can, fieldHidden } = useSession()
  const isMobile = useIsMobile()
  const toast = useToast()
  const client = useQueryClient()

  const api = injected === undefined ? procurementApi() : injected
  const unavailable = api ? null : procurementUnavailableReason()

  const { data: parts = [], isLoading, isError, refetch } = useCollection('parts')
  const lowStock = useMemo(() => parts.filter(isLowStock), [parts])
  const costHidden = fieldHidden('Part cost / margin')

  const mayCreate = can('procurement', 'c')

  const suppliersQuery = useQuery({
    queryKey: ['procurement-suppliers'],
    queryFn: () => api!.listSuppliers(),
    enabled: !!api,
  })
  const suppliers = suppliersQuery.data ?? []

  const [lines, setLines] = useState<readonly DraftLine[]>([])
  const [editingLine, setEditingLine] = useState<number | 'new' | null>(null)
  const [addingSupplier, setAddingSupplier] = useState(false)
  const intent = useRef<boolean>(true)

  const totals = poTotals(lines)
  const totalSar = totals.totalHalalas / 100
  const ceiling = approvalLimit(role)
  const withinCeiling = roleCanApprove(role, totalSar, 'procurement')

  const today = new Date().toISOString().slice(0, 10)

  const form = useZodForm({
    schema: orderSchema,
    initial: { supplierId: '', expectedDate: '' },
    async onSubmit(values) {
      if (!api) return
      if (!lines.length) {
        throw new ServerValidationError({}, 'Add at least one item before saving the order.')
      }
      const supplier = suppliers.find((s) => ((s as { _id?: string })._id ?? s.id) === values.supplierId)
      const input: NewPurchaseOrderInput = {
        supplierId: values.supplierId,
        supplierName: supplier?.name ?? values.supplierId,
        expectedDate: values.expectedDate,
        place: intent.current,
        lines: lines.map<PurchaseOrderLineDraft>((line) => ({
          partSku: line.sku,
          description: line.description,
          qty: line.qty,
          unitPriceHalalas: line.unitPriceHalalas,
        })),
      }
      let saved
      try {
        saved = await api.raisePurchaseOrder(input)
      } catch (error) {
        throw asProcurementFormError(error)
      }
      toast.show({
        title: t(intent.current ? 'Order raised' : 'Draft saved'),
        description: `${saved.code} · ${formatSar(saved.totalHalalas / 100)}`,
      })
      setLines([])
      form.reset({ supplierId: '', expectedDate: '' })
      void client.invalidateQueries({ queryKey: ['procurement-purchase-orders'] })
    },
  })

  const submitAs = (place: boolean) => {
    intent.current = place
    form.submit()
  }

  const addFromAlert = (part: Part) => {
    const already = lines.findIndex((line) => line.sku === part.sku)
    if (already >= 0) {
      setEditingLine(already)
      return
    }
    setLines((current) => [
      ...current,
      {
        sku: part.sku,
        description: part.name,
        stock: part.stock,
        reorder: part.reorder,
        qty: Math.max(part.reorder - part.stock, 1),
        unitPriceHalalas: defaultUnitCostHalalas(part, costHidden),
      },
    ])
  }

  const removeLine = (index: number) =>
    setLines((current) => current.filter((_, at) => at !== index))

  const columns: Column<DraftLine & { index: number }>[] = [
    { header: 'Part Name', cell: (line) => <span className="text-[13px] font-medium text-body">{line.description}</span> },
    { header: 'SKU', cell: (line) => line.sku ?? '—', code: true },
    {
      header: 'Current',
      cell: (line) =>
        line.stock === null ? (
          <span className="text-muted">—</span>
        ) : (
          <Badge
            background={
              line.reorder !== null && line.stock <= line.reorder
                ? 'rgba(249,115,22,.12)'
                : 'var(--tint-blue)'
            }
            color={
              line.reorder !== null && line.stock <= line.reorder
                ? 'var(--salis-orange)'
                : 'var(--salis-blue)'
            }
          >
            <span dir="ltr" className="font-mono">
              {line.stock}
            </span>
          </Badge>
        ),
      className: 'text-center',
    },
    {
      header: 'Order Qty',
      cell: (line) => (
        <span dir="ltr" className="font-mono text-[13px] font-semibold text-salis-blue">
          {line.qty}
        </span>
      ),
      className: 'text-center',
    },
    {
      header: 'Unit Cost',
      cell: (line) => <Money sar={line.unitPriceHalalas / 100} />,
      className: 'text-end',
    },
    {
      header: 'Total',
      cell: (line) => (
        <Money sar={(line.qty * line.unitPriceHalalas) / 100} className="font-semibold" />
      ),
      className: 'text-end',
    },
    {
      header: 'Actions',
      cell: (line) => (
        <span className="flex justify-end gap-1.5">
          <Button variant="outline" size="sm" onClick={() => setEditingLine(line.index)}>
            <Icon name="Pencil" size={13} />
            {t('Edit')}
          </Button>
          <Button variant="outline" size="sm" onClick={() => removeLine(line.index)}>
            <Icon name="X" size={13} />
            {t('Remove')}
          </Button>
        </span>
      ),
      className: 'text-end',
    },
  ]

  const indexedLines = lines.map((line, index) => ({ ...line, index }))

  return (
    <>
      <div>
        <Link
          to="/inventory"
          className="inline-flex items-center gap-1.5 font-action text-[13px] text-muted transition-colors duration-150 hover:text-salis-blue"
        >
          <Icon name="ChevronLeft" size={14} className="rtl:rotate-180" />
          {t('Back to Inventory')}
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="flex flex-shrink-0 rounded-2xl bg-salis-gradient p-3 text-white shadow-[0_20px_25px_-5px_rgba(10,94,215,.25)]">
            <Icon name="ShoppingCart" size={isMobile ? 20 : 28} />
          </div>
          <div>
            <h1 className={isMobile ? 'font-display text-xl font-black text-heading' : 'font-display text-[26px] font-black text-heading'}>
              {t('Create Purchase Order')}
            </h1>
            <p className="mt-0.5 text-sm text-muted">
              {t('The order number is assigned by the server when the order is saved.')}
            </p>
          </div>
        </div>
        <span className="flex-1" />
        {lowStock.length ? (
          <div className="flex items-center gap-2 rounded-lg border border-salis-orange/20 bg-salis-orange/[.08] px-3.5 py-2">
            <Icon name="AlertTriangle" size={14} className="text-salis-orange-ink" />
            <span className="font-action text-xs font-semibold text-salis-orange-ink">
              <span dir="ltr" className="font-mono">
                {lowStock.length}
              </span>{' '}
              {t('items below reorder level')}
            </span>
          </div>
        ) : null}
      </div>

      {!mayCreate ? (
        <ReadOnlyNotice message={t('Your role can view purchase orders but not raise them.')} />
      ) : unavailable ? (
        <ReadOnlyNotice message={t(unavailable)} />
      ) : null}

      {isLoading ? (
        <Loading label="Loading inventory..." />
      ) : isError ? (
        <ErrorState title={t("Couldn't load inventory")} onRetry={() => void refetch()} />
      ) : (
        <>
          {mayCreate ? (
            <Form form={form}>
              <div className={isMobile ? 'flex flex-col gap-5' : 'grid grid-cols-1 gap-6 md:grid-cols-2'}>
                <Card className="flex flex-col gap-3.5 rounded-xl p-5">
                  <div className="flex items-center gap-2">
                    <Icon name="Building2" size={16} className="text-salis-blue" />
                    <h2 className="text-sm font-bold text-heading">{t('Supplier')}</h2>
                  </div>
                  <FormErrorSummary />
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor={`${form.id}-supplierId`}
                        className="font-action text-xs font-medium text-heading"
                      >
                        {t('Supplier')}
                        <span className="text-salis-orange-ink"> *</span>
                      </label>
                      {api ? (
                        <Button variant="outline" size="sm" onClick={() => setAddingSupplier(true)}>
                          <Icon name="Plus" size={12} />
                          {t('Add')}
                        </Button>
                      ) : null}
                    </div>
                    <Select
                      id={`${form.id}-supplierId`}
                      value={typeof form.values.supplierId === 'string' ? form.values.supplierId : ''}
                      onChange={(event) => form.setValue('supplierId', event.target.value)}
                      disabled={!api}
                      aria-label={t('Supplier')}
                      className="h-12 w-full bg-inset font-action text-sm transition-all duration-200 focus:bg-card disabled:opacity-60"
                    >
                      <option value="">{t('Choose a supplier...')}</option>
                      {suppliers.map((supplier) => {
                        const value = (supplier as { _id?: string })._id ?? supplier.id
                        return (
                          <option key={value} value={value}>
                            {supplier.name}
                          </option>
                        )
                      })}
                    </Select>
                    {api && !suppliers.length && !suppliersQuery.isLoading ? (
                      <span className="text-[11px] text-muted">
                        {t('No suppliers yet — add one to reference it on the order.')}
                      </span>
                    ) : null}
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-1">
                      <span className="font-action text-xs font-medium text-heading">
                        {t('Order Date')}
                      </span>
                      <span
                        dir="ltr"
                        className="flex h-12 items-center rounded border border-border bg-inset px-3 font-mono text-sm text-body"
                      >
                        {today}
                      </span>
                    </div>
                    <Field name="expectedDate" label="Expected Delivery" kind="date" required />
                  </div>
                </Card>

                <Card className="flex flex-col gap-3.5 rounded-xl p-5">
                  <div className="flex items-center gap-2">
                    <Icon name="AlertTriangle" size={16} className="text-salis-orange-ink" />
                    <h2 className="text-sm font-bold text-heading">{t('Stock Alert')}</h2>
                  </div>
                  {lowStock.length ? (
                    <ul className="flex flex-col">
                      {lowStock.map((part) => (
                        <li
                          key={part.sku}
                          className="flex items-center gap-2.5 border-b border-border py-2 last:border-b-0"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] font-medium text-body">{part.name}</p>
                            <p dir="ltr" className="mt-0.5 font-mono text-[11px] text-muted">
                              {part.sku}
                            </p>
                          </div>
                          <span className="text-end">
                            <span dir="ltr" className="font-mono text-[13px] font-bold text-salis-orange-ink">
                              {part.stock}
                            </span>
                            <span className="text-[11px] text-muted"> / {part.reorder}</span>
                          </span>
                          <Button variant="outline" size="sm" onClick={() => addFromAlert(part)}>
                            <Icon name="Plus" size={13} />
                            {t('Order')}
                          </Button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <EmptyState
                      icon="PackageCheck"
                      title={t('Nothing below reorder level')}
                      description={t('Every part is at or above its reorder point.')}
                    />
                  )}
                </Card>
              </div>

              <Card className="overflow-hidden rounded-xl">
                <div className="flex items-center justify-between border-b border-border px-5 py-4">
                  <div className="flex items-center gap-2">
                    <Icon name="Package" size={16} className="text-salis-blue" />
                    <h2 className="text-sm font-bold text-heading">{t('Order Items')}</h2>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setEditingLine('new')}>
                    <Icon name="Plus" size={13} />
                    {t('Add Item')}
                  </Button>
                </div>
                <DataTable
                  caption="Purchase order line items"
                  columns={columns}
                  rows={indexedLines}
                  rowKey={(line) => `${line.index}`}
                  className="rounded-none border-0 shadow-none"
                  mobileCard={(line) => (
                    <>
                      <MobileCardHeader
                        title={line.description}
                        trailing={
                          <Money
                            sar={(line.qty * line.unitPriceHalalas) / 100}
                            className="font-bold text-heading"
                          />
                        }
                      />
                      <MobileCardRow label={t('SKU')}>
                        <span dir="ltr" className="font-mono">
                          {line.sku ?? '—'}
                        </span>
                      </MobileCardRow>
                      <MobileCardRow label={t('Qty')}>
                        <span dir="ltr" className="font-mono font-semibold text-salis-blue">
                          {line.qty}
                        </span>
                      </MobileCardRow>
                      <MobileCardRow>
                        <span className="flex gap-1.5 pt-1">
                          <Button variant="outline" size="sm" onClick={() => setEditingLine(line.index)}>
                            {t('Edit')}
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => removeLine(line.index)}>
                            {t('Remove')}
                          </Button>
                        </span>
                      </MobileCardRow>
                    </>
                  )}
                  empty={
                    <EmptyState
                      icon="Package"
                      title={t('No items on this order')}
                      description={t('Add items from the catalogue or order directly from the stock alert list.')}
                    />
                  }
                />
              </Card>

              <div className="flex flex-wrap justify-end gap-6">
                <Card className="flex w-full flex-col gap-2.5 rounded-xl p-5 sm:w-[340px]">
                  <div className="flex justify-between text-sm text-body">
                    <span>{t('Subtotal')}</span>
                    <Money sar={totals.subtotalHalalas / 100} className="font-semibold" />
                  </div>
                  <div className="flex justify-between text-sm text-body">
                    <span>{t('VAT (15%)')}</span>
                    <Money sar={totals.vatHalalas / 100} className="font-semibold" />
                  </div>
                  <div className="h-px bg-border" />
                  <div className="flex justify-between text-lg font-extrabold text-heading">
                    <span>{t('Total')}</span>
                    <Money sar={totalSar} />
                  </div>
                  <p className="text-[11px] text-muted">
                    {t('A preview — the server computes the order total and re-checks it against the ceiling.')}
                  </p>

                  {lines.length && !withinCeiling ? (
                    <p
                      role="note"
                      className="flex items-start gap-2 rounded-lg border border-salis-orange/30 bg-salis-orange/[.06] px-3 py-2.5 text-[12px] text-body"
                    >
                      <Icon
                        name="AlertTriangle"
                        size={14}
                        className="mt-0.5 flex-shrink-0 text-salis-orange-ink"
                      />
                      <span>
                        {t('This total is above your approval ceiling')}
                        {' ('}
                        <span dir="ltr" className="font-mono">
                          {ceiling === null ? '∞' : formatSar(ceiling)}
                        </span>
                        {'). '}
                        {t('The order can still be raised; approval escalates to a role with a higher ceiling, and the server re-checks the same limit.')}
                      </span>
                    </p>
                  ) : null}

                  <p className="flex items-start gap-2 text-[11px] text-muted">
                    <Icon name="ShieldCheck" size={13} className="mt-0.5 flex-shrink-0" />
                    {t('Raising and approving are a segregation-of-duties pair — whoever raises this order cannot also approve it. The server enforces both.')}
                  </p>

                  <div className="mt-1 flex gap-2.5">
                    <Button
                      variant="outline"
                      size="lg"
                      className="flex-1"
                      disabled={form.pending || !api}
                      onClick={() => submitAs(false)}
                    >
                      <Icon name="Save" size={14} />
                      {t('Save Draft')}
                    </Button>
                    <Button
                      size="lg"
                      className="flex-1"
                      disabled={form.pending || !api}
                      onClick={() => submitAs(true)}
                    >
                      <Icon name="Send" size={14} />
                      {form.pending ? t('Saving...') : t('Raise Order')}
                    </Button>
                  </div>
                  {!api ? (
                    <p className="text-[11px] text-muted">
                      {t('Saving is disabled: this build has no API to carry the order.')}
                    </p>
                  ) : null}
                </Card>
              </div>
            </Form>
          ) : null}

          <Card className="flex flex-col gap-4 rounded-xl p-5">
            <div className="flex items-center gap-2">
              <Icon name="PackageCheck" size={16} className="text-salis-blue" />
              <h2 className="text-sm font-bold text-heading">{t('Approval & Receiving')}</h2>
            </div>
            {api ? (
              <OrdersPanel api={api} />
            ) : (
              <ReadOnlyNotice
                message={t('Approving and receiving need purchase orders on the server. This build is reading design fixtures, which hold none — so there is nothing to approve or receive against here.')}
              />
            )}
          </Card>
        </>
      )}

      {editingLine !== null ? (
        <LineModal
          parts={parts}
          initial={editingLine === 'new' ? undefined : lines[editingLine]}
          costHidden={costHidden}
          onClose={() => setEditingLine(null)}
          onSave={(line) => {
            setLines((current) =>
              editingLine === 'new'
                ? [...current, line]
                : current.map((existing, at) => (at === editingLine ? line : existing))
            )
            setEditingLine(null)
          }}
        />
      ) : null}

      {addingSupplier && api ? (
        <SupplierModal
          api={api}
          onClose={() => setAddingSupplier(false)}
          onCreated={(supplierId) => {
            setAddingSupplier(false)
            form.setValue('supplierId', supplierId)
            void client.invalidateQueries({ queryKey: ['procurement-suppliers'] })
          }}
        />
      ) : null}
    </>
  )
}
