import { useCallback, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Money } from '@/components/ui/Money'
import { typedHalalas } from '@/screens/finance/money'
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
import { Modal, useModal } from '@/components/ui/Modal'
import { ReadOnlyNotice } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { type RequisitionRow, type RequisitionLineRow } from '@/data/repository'
import { approvalLimit, canApprove as roleCanApprove } from '@/data/rbac'
import { bilingualReason } from '@/lib/refusal-text'
import {
  type RequisitionLineDraft,
  type NewRequisitionInput,
  type ProcurementApi,
  procurementUnavailableReason,
  asProcurementFormError,
} from './transport'
import { RequisitionLinePart } from './requisition-line-part'
import { type ReqView, reqStatusLabel, reqWhen, reqTone, priorityTone } from './requisition-data'

/* ─────────────────────────────────────────────── creating / editing a requisition */

const requisitionHeaderSchema = z.object({
  requesterName: z.string().trim().min(1, 'Name the branch and department raising this.').max(200),
  department: z.string().trim().max(160),
  priority: z.enum(['low', 'normal', 'high', 'urgent'], {
    message: 'Pick a priority.',
  }),
  neededBy: z.string().trim(),
  notes: z.string().trim().max(2000, 'Keep notes under 2000 characters.'),
})

const PRIORITY_OPTIONS = [
  { value: 'urgent', label: 'Urgent' },
  { value: 'high', label: 'High' },
  { value: 'normal', label: 'Normal' },
  { value: 'low', label: 'Low' },
] as const

interface LineDraftState {
  partSku: string | null
  description: string
  qty: string
  price: string
  /** The price came from the chosen part, so it goes when the part does. */
  priceFromPart?: boolean
}

const emptyLineDraft = (): LineDraftState => ({ partSku: null, description: '', qty: '1', price: '' })

/** Create or edit a requisition — one form, two callers. A requisition is a
 *  **line array** (part / description, qty, estimated unit price), never a
 *  single amount: the server sums the estimated total from the lines, so the
 *  form carries them and shows the running total as a courtesy only. Rendered
 *  only when a transport exists; the caller shows the dependency notice
 *  otherwise, so this form can never pretend a submit landed. */
export function RequisitionFormModal({
  api,
  initial,
  initialLines,
  onClose,
  onSaved,
}: {
  api: ProcurementApi
  initial?: ReqView
  initialLines?: readonly RequisitionLineRow[]
  onClose: () => void
  /** Called with the saved requisition, so the caller can show it. */
  onSaved: (saved: RequisitionRow) => void
}) {
  const { t } = usePreferences()
  const toast = useToast()

  const [lines, setLines] = useState<LineDraftState[]>(() =>
    initialLines && initialLines.length
      ? initialLines.map((line) => ({
          partSku: line.partSku ?? null,
          description: line.description,
          qty: String(line.qty),
          price: (line.estUnitPriceHalalas / 100).toFixed(2),
        }))
      : [emptyLineDraft()]
  )

  const estTotalHalalas = lines.reduce((sum, line) => {
    const qty = Number(line.qty)
    const price = typedHalalas(line.price)
    if (!Number.isFinite(qty) || price === null) return sum
    return sum + price * Math.max(0, qty)
  }, 0)

  const form = useZodForm({
    schema: requisitionHeaderSchema,
    initial: initial
      ? {
          requesterName: initial.requester,
          department: initial.department,
          priority: (['low', 'normal', 'high', 'urgent'].includes(initial.priority)
            ? initial.priority
            : 'normal') as RequisitionRow['priority'],
          neededBy: initial.neededBy ?? '',
          notes: initial.notes,
        }
      : {
          requesterName: '',
          department: '',
          priority: '' as unknown as RequisitionRow['priority'],
          neededBy: '',
          notes: '',
        },
    async onSubmit(values) {
      const parsed: RequisitionLineDraft[] = []
      for (const line of lines) {
        if (!line.description.trim()) {
          throw new ServerValidationError({}, 'Every line needs a description.')
        }
        if (!/^\d+$/.test(line.qty.trim()) || Number(line.qty) < 1) {
          throw new ServerValidationError({}, 'Every line needs a whole quantity of at least one.')
        }
        const estUnitPriceHalalas = typedHalalas(line.price)
        if (estUnitPriceHalalas === null || estUnitPriceHalalas <= 0) {
          throw new ServerValidationError({}, 'Every line needs an estimated unit price above zero.')
        }
        parsed.push({
          partSku: line.partSku,
          description: line.description.trim(),
          qty: Number(line.qty),
          estUnitPriceHalalas,
        })
      }
      if (!parsed.length) {
        throw new ServerValidationError({}, 'Add at least one line to the requisition.')
      }
      const input: NewRequisitionInput = {
        requesterName: values.requesterName,
        ...(values.department ? { department: values.department } : {}),
        priority: values.priority,
        ...(values.neededBy ? { neededBy: values.neededBy } : {}),
        ...(values.notes ? { notes: values.notes } : {}),
        lines: parsed,
      }
      let saved: RequisitionRow
      try {
        saved = initial
          ? await api.updateRequisition(initial.ref, input)
          : await api.createRequisition(input)
      } catch (error) {
        throw asProcurementFormError(error)
      }
      toast.show({
        title: t(initial ? 'Requisition updated' : 'Requisition drafted'),
        description: values.requesterName,
      })
      onSaved(saved)
    },
  })

  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)
  const close = useCallback(() => {
    void confirmDiscard().then((ok) => {
      if (ok) onClose()
    })
  }, [confirmDiscard, onClose])

  const setLine = (index: number, patch: Partial<LineDraftState>) =>
    setLines((current) => current.map((line, at) => (at === index ? { ...line, ...patch } : line)))

  return (
    <Modal
      open
      onClose={close}
      variant="crud"
      icon={initial ? 'Pencil' : 'Plus'}
      title={initial ? 'Edit Requisition' : 'New Requisition'}
      description={t('A requisition asks procurement to buy. It is drafted from its line items, then submitted for approval and, once approved, converted to a purchase order.')}
      meta={
        initial ? (
          <span dir="ltr" className="font-mono">
            {initial.code}
          </span>
        ) : undefined
      }
    >
      <Form form={form}>
        <FormErrorSummary />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field
            name="requesterName"
            label="Requested by (branch · department)"
            required
            placeholder={t('Riyadh Main · Inventory')}
          />
          <Field name="department" label="Department" placeholder={t('Inventory')} />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field name="priority" label="Priority" kind="select" required options={PRIORITY_OPTIONS} />
          <Field name="neededBy" label="Needed By" kind="date" />
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-action text-xs font-medium text-heading">{t('Line Items')}</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setLines((current) => [...current, emptyLineDraft()])}
            >
              <Icon name="Plus" size={13} />
              {t('Add Line')}
            </Button>
          </div>
          <div className="flex flex-col gap-2">
            {lines.map((line, index) => (
              <div
                key={index}
                className="flex flex-wrap items-end gap-2 rounded-lg border border-border bg-inset p-2.5"
              >
                <RequisitionLinePart
                  partSku={line.partSku}
                  description={line.description}
                  onPick={(part) =>
                    setLine(index, {
                      partSku: part.partSku,
                      description: part.description,
                      /* A price somebody typed is theirs. One an earlier part
                       * filled in is not: it would price this part as that one. */
                      ...(line.price.trim() === '' || line.priceFromPart
                        ? { price: part.price ?? '', priceFromPart: part.price !== null }
                        : {}),
                    })
                  }
                  onClear={() =>
                    setLine(index, { partSku: null, ...(line.priceFromPart ? { price: '', priceFromPart: false } : {}) })
                  }
                />
                <label className="flex min-w-[150px] flex-1 flex-col gap-1">
                  <span className="text-[11px] text-muted">{t('Description')}</span>
                  <Input
                    value={line.description}
                    /* The catalogue's own name while a part is chosen, so the
                     * words and the SKU cannot name different parts. */
                    readOnly={line.partSku !== null}
                    onChange={(event) => setLine(index, { description: event.target.value })}
                    placeholder={t('Brake Pads (Front)')}
                    inputSize="sm"
                  />
                </label>
                <label className="flex w-[76px] flex-col gap-1">
                  <span className="text-[11px] text-muted">{t('Qty')}</span>
                  <Input
                    value={line.qty}
                    onChange={(event) => setLine(index, { qty: event.target.value })}
                    inputMode="numeric"
                    dir="ltr"
                    inputSize="sm"
                  />
                </label>
                <label className="flex w-[110px] flex-col gap-1">
                  <span className="text-[11px] text-muted">{t('Est. Unit SAR')}</span>
                  <Input
                    value={line.price}
                    invalid={line.price.trim() !== '' && typedHalalas(line.price) === null}
                    onChange={(event) => setLine(index, { price: event.target.value, priceFromPart: false })}
                    inputMode="decimal"
                    dir="ltr"
                    placeholder="0.00"
                    inputSize="sm"
                  />
                </label>
                {lines.length > 1 ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setLines((current) => current.filter((_, at) => at !== index))}
                    aria-label={t('Remove line')}
                  >
                    <Icon name="X" size={13} />
                  </Button>
                ) : null}
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between rounded-lg border border-border bg-inset px-3 py-2 text-[13px]">
            <span className="text-muted">{t('Estimated total')}</span>
            <Money sar={estTotalHalalas / 100} className="font-semibold text-heading" />
          </div>
          <p className="text-[11px] text-muted">
            {t('The server sums the estimated total from the lines; this figure is a preview.')}
          </p>
        </div>

        <Field name="notes" label="Notes" kind="textarea" rows={2} />
        <FormActions note>
          <Button variant="subtle" size="lg" onClick={close} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <SubmitButton label={initial ? 'Save Changes' : 'Create Requisition'} />
        </FormActions>
      </Form>
    </Modal>
  )
}

/* ─────────────────────────────────────────────── collect a rejection reason */

const reasonSchema = z.object({
  reason: z.string().trim().min(1, 'Give a reason — the requesting branch is told why.').max(500),
})

function RejectReasonModal({
  onClose,
  onReject,
}: {
  onClose: () => void
  onReject: (reason: string) => Promise<void>
}) {
  const { t } = usePreferences()
  const form = useZodForm({
    schema: reasonSchema,
    initial: { reason: '' },
    async onSubmit(values) {
      try {
        await onReject(values.reason)
      } catch (error) {
        throw asProcurementFormError(error)
      }
    },
  })

  return (
    <Modal
      open
      onClose={onClose}
      variant="lifecycle"
      icon="AlertTriangle"
      title="Reject Requisition"
      description={t('The requesting branch is notified with this reason. This cannot be undone from here.')}
    >
      <Form form={form}>
        <FormErrorSummary />
        <Field name="reason" label="Reason" kind="textarea" rows={3} required placeholder={t('Duplicate of REQ-0509; ordering under that requisition instead.')} />
        <FormActions>
          <Button variant="subtle" size="lg" onClick={onClose} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <SubmitButton label="Reject" />
        </FormActions>
      </Form>
    </Modal>
  )
}

/* ─────────────────────────────────────────────── one requisition, its lifecycle */

/** One requisition, with the lifecycle actions the role, the status and the
 *  transport allow. A draft can be edited or submitted; a submitted requisition
 *  can be approved (bounded by the role's SAR ceiling on procurement — authority
 *  and ceiling are separate questions, F-002) or rejected with a reason. */
export function RequisitionDetailModal({
  row,
  api,
  unavailable,
  onClose,
  onChanged,
}: {
  row: ReqView
  api: ProcurementApi | null
  unavailable: string | null
  onClose: () => void
  onChanged: () => void
}) {
  const { t, rtl } = usePreferences()
  const { role, can } = useSession()
  const { confirm } = useModal()
  const toast = useToast()
  const client = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [rejecting, setRejecting] = useState(false)
  const [busy, setBusy] = useState(false)

  const mayDecide = can('procurement', 'a')
  const withinCeiling = roleCanApprove(role, row.amountHalalas / 100, 'procurement')
  const limit = approvalLimit(role)
  const [prBg, prFg] = priorityTone(row.priority)
  const [stBg, stFg] = reqTone(row.status)

  const { data: lines = [] } = useQuery({
    queryKey: ['requisition-lines', row.ref],
    queryFn: () => api!.requisitionLines(row.ref),
    enabled: !!api,
  })

  async function submit() {
    if (!api) return
    const ok = await confirm({
      title: 'Submit for approval?',
      description: 'The requisition enters the approval queue and can no longer be edited.',
      icon: 'Send',
      confirmLabel: 'Submit',
    })
    if (!ok) return
    setBusy(true)
    try {
      await api.submitRequisition(row.ref)
      toast.show({ title: t('Requisition submitted'), description: row.code })
      onChanged()
      onClose()
    } catch (error) {
      toast.show({
        title: t('Error'),
        description:
          bilingualReason(error, rtl) ?? (error instanceof Error ? error.message : t('The request failed.')),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  async function approve() {
    if (!api) return
    const ok = await confirm({
      title: 'Approve this requisition?',
      description: 'Approval releases it for conversion to a purchase order.',
      icon: 'CheckCircle2',
      confirmLabel: 'Approve',
    })
    if (!ok) return
    setBusy(true)
    try {
      const decided = await api.approveRequisition(row.ref)
      /* An approval chain may owe further signatures (V5-09). Mid-chain the
       * requisition is deliberately still `submitted`, so saying "approved"
       * and "released for conversion" would be false twice over: this says
       * which signature was recorded and how many remain. */
      const chain = decided.workflow
      toast.show(
        chain?.pending
          ? {
              title: t('Signature recorded'),
              description: `${row.code} · ${t('Step')} ${chain.currentStepNumber - 1}/${
                chain.stepCount
              } — ${t('still awaiting approval')}`,
            }
          : { title: t('Requisition approved'), description: `${row.code} · ${t(row.requester)}` },
      )
      onChanged()
      onClose()
    } catch (error) {
      toast.show({
        title: t('Error'),
        description:
          bilingualReason(error, rtl) ?? (error instanceof Error ? error.message : t('The request failed.')),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  if (editing && api) {
    return (
      <RequisitionFormModal
        api={api}
        initial={row}
        initialLines={lines}
        onClose={() => setEditing(false)}
        onSaved={() => {
          /* The saved request stays open, on what was just saved. */
          setEditing(false)
          void client.invalidateQueries({ queryKey: ['requisition-lines', row.ref] })
          onChanged()
        }}
      />
    )
  }

  if (rejecting && api) {
    return (
      <RejectReasonModal
        onClose={() => setRejecting(false)}
        onReject={async (reason) => {
          await api.rejectRequisition(row.ref, reason)
          toast.show({ title: t('Requisition rejected'), description: row.code })
          setRejecting(false)
          onChanged()
          onClose()
        }}
      />
    )
  }

  const canEdit = row.status === 'draft'
  const canSubmit = row.status === 'draft'
  const canReject = row.status === 'draft' || row.status === 'submitted'
  const canApproveHere = row.status === 'submitted'

  return (
    <Modal
      open
      onClose={onClose}
      variant="data"
      icon="ClipboardList"
      title="Requisition"
      meta={
        <span dir="ltr" className="font-mono">
          {row.code}
        </span>
      }
      footer={
        <>
          <Button variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t('Close')}
          </Button>
          {api ? (
            <>
              {canEdit ? (
                <Button variant="outline" size="lg" onClick={() => setEditing(true)} disabled={busy}>
                  <Icon name="Pencil" size={15} />
                  {t('Edit')}
                </Button>
              ) : null}
              {canReject && mayDecide ? (
                <Button
                  variant="outline"
                  size="lg"
                  onClick={() => setRejecting(true)}
                  disabled={busy}
                >
                  {t('Reject')}
                </Button>
              ) : null}
              {canSubmit ? (
                <Button size="lg" onClick={() => void submit()} disabled={busy}>
                  <Icon name="Send" size={15} />
                  {t('Submit')}
                </Button>
              ) : null}
              {canApproveHere && mayDecide && withinCeiling ? (
                <Button size="lg" onClick={() => void approve()} disabled={busy}>
                  <Icon name="CheckCircle2" size={15} />
                  {t('Approve')}
                </Button>
              ) : null}
            </>
          ) : null}
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge background={prBg} color={prFg}>
            {t(row.priority[0].toUpperCase() + row.priority.slice(1))}
          </Badge>
          <Badge background={stBg} color={stFg}>
            {t(reqStatusLabel(row.status))}
          </Badge>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2 rounded border border-border bg-inset px-3.5 py-2.5 text-[13px]">
          <span className="flex flex-col">
            <span className="text-[11px] text-muted">{t('Requested by')}</span>
            <span className="text-heading">{t(row.requester)}</span>
          </span>
          {row.department ? (
            <span className="flex flex-col">
              <span className="text-[11px] text-muted">{t('Department')}</span>
              <span className="text-heading">{t(row.department)}</span>
            </span>
          ) : null}
          {reqWhen(row, t) ? (
            <span className="flex flex-col">
              <span className="text-[11px] text-muted">{t('When')}</span>
              <span className="text-heading">{reqWhen(row, t)}</span>
            </span>
          ) : null}
          <span className="flex flex-col">
            <span className="text-[11px] text-muted">{t('Estimated')}</span>
            <Money sar={row.amountHalalas / 100} className="font-semibold text-heading" />
          </span>
        </div>

        {api && lines.length ? (
          <ul className="flex flex-col gap-1.5">
            {lines.map((line) => (
              <li
                key={line._id}
                className="flex flex-wrap items-center gap-3 rounded border border-border bg-card px-3 py-2 text-[13px]"
              >
                <span className="min-w-0 flex-1 text-body">{line.description}</span>
                <span dir="ltr" className="font-mono text-[12px] text-muted">
                  {line.qty} × <Money sar={line.estUnitPriceHalalas / 100} />
                </span>
              </li>
            ))}
          </ul>
        ) : row.notes ? (
          <p className="text-sm text-body">{t(row.notes)}</p>
        ) : null}

        {canApproveHere && api && mayDecide && !withinCeiling ? (
          <p
            role="note"
            className="flex items-start gap-2.5 rounded-lg border border-salis-orange/30 bg-salis-orange/[.06] px-3.5 py-3 text-[13px] text-body"
          >
            <Icon name="AlertTriangle" size={15} className="mt-0.5 flex-shrink-0 text-salis-orange-ink" />
            <span>
              {t('Above your approval limit')}
              {' — '}
              <span dir="ltr" className="font-mono">
                {limit === null ? '∞' : `${limit.toLocaleString('en-US')} SAR`}
              </span>
              {'. '}
              {t('Escalate to a role with a higher ceiling; the server re-checks the same limit.')}
            </span>
          </p>
        ) : null}

        {!api ? (
          <ReadOnlyNotice message={t(unavailable ?? procurementUnavailableReason())} />
        ) : null}
      </div>
    </Modal>
  )
}
