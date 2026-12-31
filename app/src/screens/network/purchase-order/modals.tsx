import { useCallback, useMemo, useRef } from 'react'
import { z } from 'zod'
import { checkPurchaseOrderSendDate } from '@contract/rules/procurement'
import { Button } from '@/components/ui/Button'
import {
  Field,
  Form,
  FormActions,
  FormErrorSummary,
  ServerValidationError,
  SubmitButton,
  useUnsavedChangesGuard,
  useZodForm,
} from '@/components/ui/Form'
import { Icon } from '@/components/ui/Icon'
import { Modal, useModal } from '@/components/ui/Modal'
import { typedHalalas } from '@/screens/finance/money'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/Toast'
import { type PurchaseOrderRow, type PurchaseOrderLineRow } from '@/data/repository'
import { canApprove as roleCanApprove } from '@/data/rbac'
import { todayIso } from '@/lib/formatDate'
import { storedDay, useWorkshopTimeZone } from '@/lib/workshopTimeZone'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import {
  asProcurementFormError,
  procurementIdempotencyKey,
  type NewSupplierInput,
  type ProcurementApi,
} from '../Procurement'
import { type Part, type DraftLine, checkReceive, defaultUnitCostHalalas } from './shared'

/* ══════════════════════════════════════════════════════ add / edit a line */

const lineSchema = z.object({
  partSku: z.string().trim(),
  description: z.string().trim().min(1, 'Name the item being ordered.').max(300),
  qty: z
    .string()
    .trim()
    .min(1, 'Enter the order quantity.')
    .regex(/^\d+$/, 'Quantity must be a whole number of units.')
    .refine((value) => Number(value) >= 1, 'Order at least one unit.'),
  unitCost: z
    .string()
    .trim()
    .min(1, 'Enter the unit cost.')
    .refine((value) => value === '' || typedHalalas(value) !== null, 'Enter the amount in riyals, with at most two decimals.')
    .refine((value) => typedHalalas(value) !== 0, 'The unit cost must be above zero.'),
})

export function LineModal({
  parts,
  initial,
  costHidden,
  onClose,
  onSave,
}: {
  parts: readonly Part[]
  initial?: DraftLine
  costHidden: boolean
  onClose: () => void
  onSave: (line: DraftLine) => void
}) {
  const { t } = usePreferences()

  const options = useMemo(
    () =>
      parts.map((part) => ({
        value: part.sku,
        label: `${part.name} — ${part.sku}`,
      })),
    [parts]
  )

  const form = useZodForm({
    schema: lineSchema,
    initial: initial
      ? {
          partSku: initial.sku ?? '',
          description: initial.description,
          qty: String(initial.qty),
          unitCost: (initial.unitPriceHalalas / 100).toFixed(2),
        }
      : { partSku: '', description: '', qty: '', unitCost: '' },
    onSubmit(values) {
      const part = parts.find((p) => p.sku === values.partSku) ?? null
      onSave({
        sku: part?.sku ?? (values.partSku || null),
        description: values.description,
        stock: part ? part.stock : initial?.stock ?? null,
        reorder: part ? part.reorder : initial?.reorder ?? null,
        qty: Number(values.qty),
        unitPriceHalalas: typedHalalas(values.unitCost) ?? 0,
      })
    },
  })

  // Picking a part fills the description and the cost so the common case is
  // two keystrokes; both stay editable for non-catalogue items.
  const pick = (sku: string) => {
    form.setValue('partSku', sku)
    const part = parts.find((p) => p.sku === sku)
    if (part) {
      form.setValue('description', part.name)
      const cost = defaultUnitCostHalalas(part, costHidden)
      form.setValue('unitCost', cost === null ? '' : (cost / 100).toFixed(2))
    }
  }

  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)
  const close = useCallback(() => {
    void confirmDiscard().then((ok) => {
      if (ok) onClose()
    })
  }, [confirmDiscard, onClose])

  const picked = parts.find((p) => p.sku === form.values.partSku)

  return (
    <Modal
      open
      onClose={close}
      variant="crud"
      icon={initial ? 'Pencil' : 'Plus'}
      title={initial ? 'Edit Item' : 'Add Item'}
      description={t('Order lines carry the quantity and the agreed unit cost. VAT is added on the order total.')}
    >
      <Form form={form}>
        <FormErrorSummary />
        <div className="flex flex-col gap-1">
          <label
            htmlFor={`${form.id}-partSku`}
            className="font-action text-xs font-medium text-heading"
          >
            {t('Part')}
          </label>
          <Select
            id={`${form.id}-partSku`}
            value={typeof form.values.partSku === 'string' ? form.values.partSku : ''}
            onChange={(event) => pick(event.target.value)}
            aria-label={t('Part')}
            className="h-12 w-full bg-inset font-action text-sm transition-all duration-200 focus:bg-card"
          >
            <option value="">{t('Not from the catalogue')}</option>
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
          {picked ? (
            <span className="flex items-center gap-1.5 text-[11px] text-muted">
              <Icon name="Package" size={12} className="flex-shrink-0" />
              {t('On hand')}{' '}
              <span dir="ltr" className="font-mono">
                {picked.stock}
              </span>{' '}
              · {t('reorder at')}{' '}
              <span dir="ltr" className="font-mono">
                {picked.reorder}
              </span>
            </span>
          ) : null}
        </div>
        <Field name="description" label="Description" required placeholder={t('Brake Pads (Front)')} />
        <Field name="qty" label="Order Qty" required placeholder="0" hint="Whole units only." />
        <Field name="unitCost" label="Unit Cost" kind="currency" required />
        <FormActions note>
          <Button variant="subtle" size="lg" onClick={close} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <SubmitButton label={initial ? 'Save Item' : 'Add Item'} />
        </FormActions>
      </Form>
    </Modal>
  )
}

/* ═══════════════════════════════════════════════════════ add a supplier */

const supplierSchema = z.object({
  name: z.string().trim().min(1, 'Name the supplier.').max(200),
  contactName: z.string().trim().max(200),
  contactPhone: z.string().trim().max(32),
  contactEmail: z.string().trim().max(254),
})

/** Adds a supplier to the directory so a purchase order picks one instead of
 *  typing a name that matches nothing. The suppliers collection is writable
 *  (F-022); the create is gated on `procurement` and audited server-side. */
export function SupplierModal({
  api,
  onClose,
  onCreated,
}: {
  api: ProcurementApi
  onClose: () => void
  onCreated: (supplierId: string, name: string) => void
}) {
  const { t } = usePreferences()
  const toast = useToast()

  const form = useZodForm({
    schema: supplierSchema,
    initial: { name: '', contactName: '', contactPhone: '', contactEmail: '' },
    async onSubmit(values) {
      const input: NewSupplierInput = {
        name: values.name,
        ...(values.contactName ? { contactName: values.contactName } : {}),
        ...(values.contactPhone ? { contactPhone: values.contactPhone } : {}),
        ...(values.contactEmail ? { contactEmail: values.contactEmail } : {}),
      }
      let created
      try {
        created = await api.createSupplier(input)
      } catch (error) {
        throw asProcurementFormError(error)
      }
      toast.show({ title: t('Supplier added'), description: created.name })
      const ref = (created as { _id?: string })._id ?? created.id
      onCreated(ref, created.name)
    },
  })

  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)
  const close = useCallback(() => {
    void confirmDiscard().then((ok) => {
      if (ok) onClose()
    })
  }, [confirmDiscard, onClose])

  return (
    <Modal
      open
      onClose={close}
      variant="crud"
      icon="Building2"
      title={t('Add Supplier')}
      description={t('A supplier joins the directory so purchase orders reference it, not a free-typed name.')}
    >
      <Form form={form}>
        <FormErrorSummary />
        <Field name="name" label="Supplier Name" required placeholder={t('United Auto Parts Co.')} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field name="contactName" label="Contact Person" placeholder={t('Fahad Al-Qahtani')} />
          <Field name="contactPhone" label="Phone" placeholder="+966 5X XXX XXXX" />
        </div>
        <Field name="contactEmail" label="Email" placeholder="orders@supplier.com" />
        <FormActions note>
          <Button variant="subtle" size="lg" onClick={close} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <SubmitButton label="Add Supplier" />
        </FormActions>
      </Form>
    </Modal>
  )
}

/* ═════════════════════════════════════════ the expected date of an approved PO */

/** Moves the expected delivery date of an approved order that has not been
 *  sent: the send step refuses a date that has passed, and nothing else on an
 *  approved order may change. The server owns the final check. */
export function ExpectedDateModal({
  order,
  api,
  onClose,
  onSaved,
}: {
  order: PurchaseOrderRow
  api: ProcurementApi
  onClose: () => void
  onSaved: () => void
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const timeZone = useWorkshopTimeZone()
  const today = todayIso(new Date(), timeZone)
  const schema = useMemo(
    () =>
      z
        .object({ expectedDate: z.string().trim().min(1, 'Set the expected delivery date.') })
        .superRefine((values, ctx) => {
          const failure = checkPurchaseOrderSendDate({ expectedDate: values.expectedDate, orderedOn: today })
          if (failure) ctx.addIssue({ code: 'custom', path: ['expectedDate'], message: failure.message })
        }),
    [today]
  )

  const form = useZodForm({
    schema,
    initial: { expectedDate: storedDay(order.expectedAt) ?? '' },
    async onSubmit(values) {
      try {
        await api.setExpectedDate(order.id, values.expectedDate)
      } catch (error) {
        throw asProcurementFormError(error)
      }
      toast.show({ title: t('Expected date updated'), description: order.code })
      onSaved()
    },
  })

  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)
  const close = useCallback(() => {
    void confirmDiscard().then((ok) => {
      if (ok) onClose()
    })
  }, [confirmDiscard, onClose])

  return (
    <Modal
      open
      onClose={close}
      variant="crud"
      icon="Calendar"
      title={t('Change expected date')}
      description={t('Only the expected delivery date of an approved order can change.')}
      meta={
        <span dir="ltr" className="font-mono">
          {order.code}
        </span>
      }
    >
      <Form form={form}>
        <FormErrorSummary />
        <Field name="expectedDate" label="Expected Delivery" kind="date" required />
        <FormActions>
          <Button variant="subtle" size="lg" onClick={close} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <SubmitButton label="Save date" />
        </FormActions>
      </Form>
    </Modal>
  )
}

/* ═══════════════════════════════════════════════════ receiving against a PO */

const receiveSchema = z.object({
  qty: z
    .string()
    .trim()
    .min(1, 'Enter the quantity received.')
    .regex(/^\d+$/, 'Quantity must be a whole number of units.'),
})

/** Books received stock against one order line, addressed by the line's `_id`.
 *
 *  The invariant is surfaced here: receiving beyond the ordered quantity is
 *  never accepted silently — it is refused outright for a role without approve
 *  authority on procurement, and routed through an explicit confirmation for a
 *  role with it, which sets `overReceiptApproved`. An idempotency key is
 *  generated per user-attempt so a retry cannot double-book. The server owns
 *  the final check. */
export function ReceiveLineModal({
  order,
  line,
  api,
  onClose,
  onReceived,
}: {
  order: PurchaseOrderRow
  line: PurchaseOrderLineRow
  api: ProcurementApi
  onClose: () => void
  onReceived: () => void
}) {
  const { t } = usePreferences()
  const { role } = useSession()
  const { confirm } = useModal()
  const toast = useToast()

  // One key per attempt: created when the modal opens, so a transient retry of
  // the same receipt reuses it rather than booking a second one.
  const idempotencyKey = useRef(procurementIdempotencyKey())

  const remaining = Math.max(0, line.qty - line.receivedQty)
  const mayApproveOver = roleCanApprove(role, undefined, 'procurement')

  const form = useZodForm({
    schema: receiveSchema,
    initial: { qty: '' },
    async onSubmit(values) {
      const qty = Number(values.qty)
      const outcome = checkReceive({ ordered: line.qty, received: line.receivedQty, qty })
      if (outcome.kind === 'invalid') {
        throw new ServerValidationError({ qty: outcome.message })
      }

      let overApproved = false
      if (outcome.kind === 'over') {
        if (!mayApproveOver) {
          throw new ServerValidationError({
            qty: `Receiving ${qty} exceeds the ordered quantity by ${outcome.overBy}. Over-receipt needs approval by a role with approve authority on procurement.`,
          })
        }
        const ok = await confirm({
          title: 'Over-receipt needs approval',
          description: `This delivery exceeds the ordered quantity by ${outcome.overBy} units. Approving records the excess explicitly against the order.`,
          icon: 'AlertTriangle',
          confirmLabel: 'Approve Over-Receipt',
          cancelLabel: 'Cancel',
          destructive: true,
        })
        if (!ok) {
          throw new ServerValidationError({}, 'Over-receipt was not approved — nothing was received.')
        }
        overApproved = true
      }

      try {
        await api.receivePurchaseOrder(
          order.id,
          [{ lineId: line._id, qty }],
          overApproved,
          idempotencyKey.current
        )
      } catch (error) {
        throw asProcurementFormError(error)
      }
      toast.show({
        title: t('Goods receipt recorded'),
        description: `${line.description} — ${qty} ${t('units')}`,
      })
      onReceived()
    },
  })

  return (
    <Modal
      open
      onClose={onClose}
      variant="lifecycle"
      icon="PackageCheck"
      title="Receive Against Order"
      description={t('Quantities received are booked against the ordered quantity, never past it without approval.')}
      meta={
        <span dir="ltr" className="font-mono">
          {order.code}
        </span>
      }
    >
      <Form form={form}>
        <FormErrorSummary />
        <div className="flex flex-wrap gap-x-6 gap-y-2 rounded border border-border bg-inset px-3.5 py-2.5">
          <span className="flex flex-col">
            <span className="text-[11px] text-muted">{t('Item')}</span>
            <span className="text-sm font-semibold text-heading">{line.description}</span>
          </span>
          <span className="flex flex-col">
            <span className="text-[11px] text-muted">{t('Ordered qty')}</span>
            <span dir="ltr" className="font-mono text-sm font-semibold text-heading">
              {line.qty}
            </span>
          </span>
          <span className="flex flex-col">
            <span className="text-[11px] text-muted">{t('Received')}</span>
            <span dir="ltr" className="font-mono text-sm font-semibold text-heading">
              {line.receivedQty}
            </span>
          </span>
          <span className="flex flex-col">
            <span className="text-[11px] text-muted">{t('Remaining')}</span>
            <span dir="ltr" className="font-mono text-sm font-semibold text-salis-blue">
              {remaining}
            </span>
          </span>
        </div>
        <Field
          name="qty"
          label="Quantity Received"
          required
          placeholder="0"
          hint="Receiving more than the remaining quantity is over-receipt and needs approval."
        />
        <FormActions>
          <Button variant="subtle" size="lg" onClick={onClose} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <SubmitButton label="Receive" />
        </FormActions>
      </Form>
    </Modal>
  )
}
