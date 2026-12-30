// Design: project/workshop-flow/PurchaseOrder.dc.html (and .Mobile)
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { Button } from '@/components/ui/Button'
import { Field, Form, FormErrorSummary, ServerValidationError, useZodForm } from '@/components/ui/Form'
import { Icon } from '@/components/ui/Icon'
import { formatSar } from '@/components/ui/Money'
import { Select } from '@/components/ui/Select'
import { StageProgressBar } from '@/components/ui/StageProgressBar'
import { StatusChip } from '@/components/ui/StatusChip'
import { EmptyState, ErrorState, Loading, ReadOnlyNotice } from '@/components/ui/States'
import { PARTS_STAGES, WorkflowStepper } from '@/components/ui/WorkflowStepper'
import { PhoneBoard } from '@/components/shell/BoardPage'
import { useIsMobile } from '@/lib/useMediaQuery'
import { useToast } from '@/components/ui/Toast'
import { useCollection } from '@/data/useCollection'
import { approvalLimit, canApprove as roleCanApprove } from '@/data/rbac'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { SupplierFacts } from '@/screens/parts/supplier-facts'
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
import { BelowReorder, BoardSection, CeilingNote, LineRows, LinesTable, SummaryRows } from './purchase-order/board'
import { partsFlowHrefs } from './parts-flow'
import { checkPurchaseOrderExpectedDate } from '@contract/rules/procurement'
import { todayIso } from '@/lib/formatDate'
import { useWorkshopTimeZone } from '@/lib/workshopTimeZone'

/* The order arithmetic, the line/supplier/receiving modals and the orders
 * panel live in `./purchase-order/`; this path keeps exporting all of them. */
export { VAT_RATE, poTotals, checkReceive } from './purchase-order/shared'
export type { DraftLine, ReceiveOutcome } from './purchase-order/shared'
export { ReceiveLineModal } from './purchase-order/modals'

/* ═══════════════════════════════════════════════════════════════ the screen */

const orderSchema = (orderedOn: string) =>
  z
    .object({
      supplierId: z.string().trim().min(1, 'Choose a supplier from the directory.'),
      expectedDate: z.string().trim().min(1, 'Set the expected delivery date.'),
    })
    .superRefine((values, ctx) => {
      /* The order is raised today, so it cannot be expected to arrive before
       * today. The rule is the contract's: the server enforces it too, and the
       * two cannot disagree about what an expected date may be. */
      const failure = checkPurchaseOrderExpectedDate({
        expectedDate: values.expectedDate,
        orderedOn,
      })
      if (failure) {
        ctx.addIssue({ code: 'custom', path: ['expectedDate'], message: failure.message })
      }
    })

const STAGE = 'Purchase order'
const BACK_TO = '/inventory'

/** Purchase order (`PurchaseOrder`, `/purchase-order`) — the workshop-flow
 *  board `PurchaseOrder{,.Mobile}.dc.html`, stage three of the parts flow
 *  (request → supplier quotes → purchase order → receive & issue).
 *
 *  Reads are live: the stock alert and the item picker come from the parts
 *  collection, the supplier picker from `repository.suppliers` (F-022), and
 *  the chosen supplier's VAT number, address and payment terms from its
 *  partner (`SupplierFacts`). Writes go through the procurement seam — raise
 *  (optionally from an approved requisition), approve within the ceiling,
 *  receive against the order — and a fixture build says so where the actions
 *  would be instead of pretending. `?supplier=<id>` preselects a supplier; the
 *  Suppliers screen's «New PO» links here that way.
 *
 *  The board draws one saved draft (PO-26-00112, from RFQ-…, for JC-…). This
 *  screen builds a new order: numbers are assigned by the server on save, and
 *  the order records no quotation or job card, so the header says how the
 *  number arrives instead of showing one. Left out because nothing can serve
 *  them, recorded in WAVE-0: «Deliver to» (an order is raised into the
 *  caller's branch, with no choice), Print (nothing exists to print before
 *  the save), the per-line «for JC-…» chip and the suggestion text. The
 *  «needs approval» note is the raiser's own approval ceiling, which is the
 *  threshold the server enforces.
 *
 *  Phone: the shell's app bar titled «Purchase order» with the stage as its
 *  caption, `PhoneBoard`'s `h1`, the four-segment stage bar and the form, and
 *  Raise Order and Save Draft in a `BottomActionBar`.
 *
 *  `api` is injected only by tests. */
export function PurchaseOrder({ api: injected }: { api?: ProcurementApi | null } = {}) {
  const { t } = usePreferences()
  const { role, can, fieldHidden } = useSession()
  const isMobile = useIsMobile()
  const toast = useToast()
  const client = useQueryClient()
  const [params] = useSearchParams()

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
  const listed = suppliersQuery.data ?? []
  /* `?supplier=` may name a supplier past the list's first page; it is read on
     its own so the picker can show it and the order can carry its name. */
  const linkedId = params.get('supplier') ?? ''
  const linkedListed = listed.some((s) => supplierKey(s) === linkedId)
  const linkedQuery = useQuery({
    queryKey: ['procurement-supplier', linkedId],
    queryFn: () => api!.getSupplier(linkedId),
    enabled: !!api && !!linkedId && suppliersQuery.isSuccess && !linkedListed,
  })
  const linked = linkedQuery.data
  const suppliers = useMemo(
    () => (linked && !listed.some((s) => supplierKey(s) === supplierKey(linked)) ? [...listed, linked] : listed),
    [listed, linked]
  )

  const [lines, setLines] = useState<readonly DraftLine[]>([])
  const [editingLine, setEditingLine] = useState<number | 'new' | null>(null)
  const [addingSupplier, setAddingSupplier] = useState(false)
  const intent = useRef<boolean>(true)

  const totals = poTotals(lines)
  const totalSar = totals.totalHalalas / 100
  const ceiling = approvalLimit(role)
  const withinCeiling = roleCanApprove(role, totalSar, 'procurement')

  /* The order date this screen shows and the date the expected-date rule
   * compares against are the same day: the workshop's own. */
  const timeZone = useWorkshopTimeZone()
  const today = todayIso(new Date(), timeZone)
  const schema = useMemo(() => orderSchema(today), [today])

  const form = useZodForm({
    schema,
    initial: { supplierId: linkedId, expectedDate: '' },
    async onSubmit(values) {
      if (!api) return
      if (!lines.length) {
        throw new ServerValidationError({}, 'Add at least one item before saving the order.')
      }
      const supplier = suppliers.find((s) => supplierKey(s) === values.supplierId)
      /* An id with no loaded directory row has no name to put on the order;
         refuse it rather than save the id as the supplier's name. */
      if (!supplier) throw new ServerValidationError({}, 'Choose a supplier from the directory.')
      const input: NewPurchaseOrderInput = {
        supplierId: values.supplierId,
        supplierName: supplier.name,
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
        /* No role that may raise an order has the sell price withheld, so the
         * zero is only for a part without a price on file. */
        unitPriceHalalas: defaultUnitCostHalalas(part, costHidden) ?? 0,
      },
    ])
  }

  const removeLine = (index: number) => setLines((current) => current.filter((_, at) => at !== index))
  const setQty = (index: number, qty: number) =>
    setLines((current) => current.map((line, at) => (at === index ? { ...line, qty } : line)))

  const supplierId = typeof form.values.supplierId === 'string' ? form.values.supplierId : ''
  const chosen = suppliers.find((s) => supplierKey(s) === supplierId)
  const overCeiling = lines.length > 0 && !withinCeiling

  /* ── the pieces both compositions arrange ─────────────────────────────── */

  const supplierPicker = (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={`${form.id}-supplierId`} className="text-sm font-semibold text-heading">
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
        value={supplierId}
        onChange={(event) => form.setValue('supplierId', event.target.value)}
        disabled={!api}
        aria-label={t('Supplier')}
        className="h-11 w-full bg-card text-sm disabled:opacity-60"
      >
        <option value="">{t('Choose a supplier...')}</option>
        {suppliers.map((supplier) => {
          const value = supplierKey(supplier)
          return (
            <option key={value} value={value}>
              {supplier.name}
            </option>
          )
        })}
      </Select>
      {api && !suppliers.length && !suppliersQuery.isLoading ? (
        <span className="text-xs text-muted">{t('No suppliers yet — add one to reference it on the order.')}</span>
      ) : null}
      {chosen ? <SupplierFacts supplier={chosen} /> : null}
    </div>
  )

  const dates = (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="flex flex-col gap-1">
        <span className="text-xs text-muted">{t('Order Date')}</span>
        <span dir="ltr" className="flex h-11 items-center text-start font-mono text-sm font-semibold text-heading">
          {today}
        </span>
      </div>
      <Field name="expectedDate" label="Expected Delivery" kind="date" required />
    </div>
  )

  const noLines = (
    <EmptyState
      icon="Package"
      title="No items on this order"
      description="Add items from the catalogue or order directly from the stock alert list."
    />
  )

  const addLine = (
    <Button variant="ghost" size="sm" onClick={() => setEditingLine('new')}>
      <Icon name="Plus" size={13} />
      {t('Add Item')}
    </Button>
  )

  const raiseButton = (
    <Button
      size="lg"
      className="min-h-[52px] w-full text-[15px]"
      disabled={form.pending || !api}
      onClick={() => submitAs(true)}
    >
      <Icon name="Send" size={16} />
      {form.pending ? t('Saving...') : t('Raise Order')}
    </Button>
  )
  const draftButton = (
    /* Natural width on the phone: the action bar gives the primary the
       remaining width, and a full-width secondary would leave it none. */
    <Button variant="outline" size="lg" className={isMobile ? undefined : 'w-full'} disabled={form.pending || !api} onClick={() => submitAs(false)}>
      <Icon name="Save" size={14} />
      {t('Save Draft')}
    </Button>
  )

  const sodNote = (
    <p className="m-0 flex items-start gap-2 text-[11px] text-muted">
      <Icon name="ShieldCheck" size={13} className="mt-0.5 flex-shrink-0" />
      {t('Raising and approving are a segregation-of-duties pair — whoever raises this order cannot also approve it. The server enforces both.')}
    </p>
  )
  const noApiNote = !api ? (
    <p className="m-0 text-[11px] text-muted">{t("Saving is disabled: this build is not connected to the workshop's server, which carries the order.")}</p>
  ) : null
  const previewNote = (
    <p className="m-0 text-[11px] text-muted">
      {t('A preview — the server computes the order total and re-checks it against the ceiling.')}
    </p>
  )

  const notices = !mayCreate ? (
    <ReadOnlyNotice message={t('Your role can view purchase orders but not raise them.')} />
  ) : unavailable ? (
    <ReadOnlyNotice message={t(unavailable)} />
  ) : null

  const approvals = (
    <BoardSection title="Approval & Receiving">
      <div className="px-6 pb-6">
        {api ? (
          <OrdersPanel api={api} />
        ) : (
          <ReadOnlyNotice
            message={t('Approving and receiving need purchase orders on the server. This build is reading design fixtures, which hold none — so there is nothing to approve or receive against here.')}
          />
        )}
      </div>
    </BoardSection>
  )

  const lowStockChip = lowStock.length ? (
    <StatusChip tone="attention" icon={<Icon name="AlertTriangle" size={14} />}>
      <span dir="ltr" className="font-mono">
        {lowStock.length}
      </span>{' '}
      {t('items below reorder level')}
    </StatusChip>
  ) : null

  const modals = (
    <>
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
          onCreated={(created) => {
            setAddingSupplier(false)
            form.setValue('supplierId', created)
            void client.invalidateQueries({ queryKey: ['procurement-suppliers'] })
          }}
        />
      ) : null}
    </>
  )

  const body: ReactNode = isLoading ? (
    <Loading label="Loading inventory..." />
  ) : isError ? (
    <ErrorState title={t("Couldn't load inventory")} onRetry={() => void refetch()} />
  ) : null

  /* ── phone ──────────────────────────────────────────────────────────────── */

  if (isMobile) {
    const n = PARTS_STAGES.indexOf(STAGE) + 1
    const phoneCard = 'flex flex-col gap-3 rounded-xl border border-border bg-card px-4 py-3.5'
    const creating = !body && mayCreate
    return (
      <>
        <PhoneBoard
          title="Purchase order"
          subtitle={`${n} ${t('of')} ${PARTS_STAGES.length}`}
          actionBar={creating ? raiseButton : undefined}
          actionBarSecondary={creating ? draftButton : undefined}
        >
          <StageProgressBar current={n} total={PARTS_STAGES.length} className="flex-shrink-0 rounded-lg border border-border bg-card py-2.5" />
          {body ? (
            <div className="flex flex-col gap-3">{body}</div>
          ) : mayCreate ? (
            /* The receiving panel stays outside the creation form, as on desktop:
               its receipt modal portals out of the DOM, but React still bubbles
               the receipt's submit through this tree into an enclosing form. */
            <div className="flex flex-col gap-3">
              <Form form={form} className="gap-3">
                <p className="m-0 text-xs text-muted">{t('The order number is assigned by the server when the order is saved.')}</p>
                {notices}
                {lowStockChip}
                <section className={phoneCard}>
                  <FormErrorSummary />
                  {supplierPicker}
                  {dates}
                </section>
                <section className={phoneCard} aria-label={t('Order lines')}>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="m-0 text-[15px] font-semibold text-heading">{t('Order lines')}</h2>
                    {addLine}
                  </div>
                  <LineRows lines={lines} empty={noLines} onQty={setQty} onEdit={setEditingLine} onRemove={removeLine} />
                  <SummaryRows totals={totals} compact />
                  {previewNote}
                </section>
                {overCeiling ? <CeilingNote ceiling={ceiling} /> : null}
                {sodNote}
                {noApiNote}
                <BelowReorder parts={lowStock} onOrder={addFromAlert} />
              </Form>
              {approvals}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {notices}
              {approvals}
            </div>
          )}
        </PhoneBoard>
        {modals}
      </>
    )
  }

  /* ── desktop ───────────────────────────────────────────────────────────── */

  return (
    <div className="flex w-full max-w-[1240px] animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <nav aria-label={t('Breadcrumb')} className="flex flex-wrap items-center gap-2 text-sm text-muted">
        <Link to={BACK_TO} className="text-muted no-underline hover:text-salis-blue">
          {t('Inventory')}
        </Link>
        <span aria-hidden>/</span>
        <span aria-current="page" className="font-semibold text-heading">
          {t('Purchase Orders')}
        </span>
      </nav>
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="m-0 font-display text-[34px] font-bold leading-10 text-heading">{t('Purchase order')}</h1>
          {lowStockChip}
        </div>
        <span className="text-[15px] text-muted">{t('The order number is assigned by the server when the order is saved.')}</span>
      </div>
      <WorkflowStepper flow="parts" current={STAGE} hrefs={partsFlowHrefs()} />
      {notices}
      {body ?? (
        <>
          {mayCreate ? (
            <Form form={form} className="flex-row flex-wrap items-start gap-6">
              <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
                <section className="grid grid-cols-1 gap-6 rounded-xl border border-border bg-card p-6 md:grid-cols-2">
                  <div className="flex flex-col gap-3">
                    <FormErrorSummary />
                    {supplierPicker}
                  </div>
                  {dates}
                </section>
                <BoardSection title="Order lines" action={addLine}>
                  <LinesTable lines={lines} empty={noLines} onQty={setQty} onEdit={setEditingLine} onRemove={removeLine} />
                </BoardSection>
                <BelowReorder parts={lowStock} onOrder={addFromAlert} />
              </div>
              <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
                <BoardSection title="Summary" className="pb-6">
                  <div className="flex flex-col gap-2.5 px-6">
                    <SummaryRows totals={totals} />
                    {previewNote}
                  </div>
                </BoardSection>
                {overCeiling ? <CeilingNote ceiling={ceiling} /> : null}
                {raiseButton}
                {draftButton}
                {noApiNote}
                {sodNote}
              </aside>
            </Form>
          ) : null}
          {approvals}
        </>
      )}
      {modals}
    </div>
  )
}

/** The id a supplier is referenced by on the order: its ULID when the server
 *  sent one, its code otherwise. */
function supplierKey(supplier: { id: string; _id?: string }): string {
  return supplier._id ?? supplier.id
}
