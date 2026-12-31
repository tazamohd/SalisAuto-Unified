/** Parts Network — the pieces the eight network screens share (BLK-004).
 *
 *  Presentation constants and the three write forms live here so
 *  `screens/network/PartsNetwork.tsx` stays a file of screens. The forms carry
 *  the `useCreate` / `useUpdate` / `useDelete` calls; the screens mount them,
 *  which is the edge `scripts/build-registry.mjs` follows to credit a screen
 *  with the writes it can reach.
 *
 *  The palette has no green or red (README §7), so a status is distinguished by
 *  tint rather than by traffic-light colour: blue for neutral and in-flight,
 *  orange for anything wanting attention, navy for terminal, neutral grey for
 *  closed or withdrawn.
 */
import { z } from 'zod'
import {
  partsNetworkMemberCreate,
  partsNetworkQuotationCreate,
  partsNetworkRequestCreate,
} from '@contract'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { DESTRUCTIVE_BUTTON, Modal, useModal } from '@/components/ui/Modal'
import {
  Field,
  Form,
  FormErrorSummary,
  useUnsavedChangesGuard,
  useZodForm,
} from '@/components/ui/Form'
import { useToast } from '@/components/ui/Toast'
import { typedHalalas } from '@/screens/finance/money'
import { RepositoryError, useCreate, useDelete, useUpdate, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { NoWritesNotice, asPatch, rowId, serverFieldError } from '../../registry/writes'

export type Member = RowOf<'partsNetworkMembers'>
export type NetworkRequest = RowOf<'partsNetworkRequests'>
export type Quotation = RowOf<'partsNetworkQuotations'>
export type NetworkOrder = RowOf<'partsNetworkOrders'>

/* ------------------------------------------------------------ presentation */

const TINT = {
  blue: ['var(--tint-blue)', 'var(--salis-blue)'],
  bright: ['var(--tint-bright)', 'var(--salis-bright-ink)'],
  orange: ['var(--tint-orange)', 'var(--salis-orange-ink)'],
  navy: ['var(--tint-navy)', 'var(--salis-navy)'],
  neutral: ['var(--tint-neutral)', 'var(--text-muted)'],
} as const satisfies Record<string, readonly [string, string]>

type Tint = keyof typeof TINT

const MEMBER_KIND: Record<string, { label: string; tint: Tint }> = {
  garage: { label: 'Garage', tint: 'blue' },
  dealer: { label: 'Dealer', tint: 'navy' },
  store: { label: 'Store', tint: 'bright' },
  supplier: { label: 'Supplier', tint: 'orange' },
}

const MEMBER_STATUS: Record<string, { label: string; tint: Tint }> = {
  active: { label: 'Active', tint: 'blue' },
  pending: { label: 'Pending', tint: 'orange' },
  suspended: { label: 'Suspended', tint: 'neutral' },
}

const REQUEST_STATUS: Record<string, { label: string; tint: Tint }> = {
  open: { label: 'Open', tint: 'blue' },
  quoted: { label: 'Quoted', tint: 'bright' },
  ordered: { label: 'Ordered', tint: 'navy' },
  closed: { label: 'Closed', tint: 'neutral' },
  cancelled: { label: 'Cancelled', tint: 'neutral' },
}

const URGENCY: Record<string, { label: string; tint: Tint }> = {
  low: { label: 'Low', tint: 'neutral' },
  normal: { label: 'Normal', tint: 'blue' },
  high: { label: 'High', tint: 'orange' },
  urgent: { label: 'Urgent', tint: 'navy' },
}

const QUOTATION_STATUS: Record<string, { label: string; tint: Tint }> = {
  pending: { label: 'Pending', tint: 'orange' },
  accepted: { label: 'Accepted', tint: 'blue' },
  rejected: { label: 'Rejected', tint: 'neutral' },
  withdrawn: { label: 'Withdrawn', tint: 'neutral' },
}

const CONDITION: Record<string, { label: string; tint: Tint }> = {
  new: { label: 'New', tint: 'blue' },
  used: { label: 'Used', tint: 'neutral' },
  oem: { label: 'OEM', tint: 'navy' },
  aftermarket: { label: 'Aftermarket', tint: 'bright' },
}

const ORDER_STATUS: Record<string, { label: string; tint: Tint }> = {
  placed: { label: 'Placed', tint: 'orange' },
  shipped: { label: 'Shipped', tint: 'bright' },
  received: { label: 'Received', tint: 'blue' },
  cancelled: { label: 'Cancelled', tint: 'neutral' },
}

/** The request statuses a list may be filtered by — the same words the
 *  badge renders, so a filter and a row can never disagree about what
 *  "quoted" means. */
export const REQUEST_STATUS_OPTIONS = Object.entries(REQUEST_STATUS).map(([value, meta]) => ({
  value,
  label: meta.label,
}))

const DICTIONARIES = {
  memberKind: MEMBER_KIND,
  memberStatus: MEMBER_STATUS,
  requestStatus: REQUEST_STATUS,
  urgency: URGENCY,
  quotationStatus: QUOTATION_STATUS,
  condition: CONDITION,
  orderStatus: ORDER_STATUS,
} as const

/** One badge renderer for every enum in this domain, so two screens cannot
 *  disagree about what `oem` or `shipped` looks like. An unknown value falls
 *  back to itself in a neutral tint rather than rendering blank. */
export function NetworkBadge({
  dictionary,
  value,
}: {
  dictionary: keyof typeof DICTIONARIES
  value: string
}) {
  const { t } = usePreferences()
  const entry = DICTIONARIES[dictionary][value]
  const [bg, fg] = TINT[entry?.tint ?? 'neutral']
  return (
    <Badge background={bg} color={fg}>
      {t(entry?.label ?? value)}
    </Badge>
  )
}

/** `46` → `4.6 ★`. Null stays null: an unrated member shows a dash rather
 *  than a fabricated zero. */
export function MemberRating({ rating }: { rating: number | null }) {
  if (rating == null) return <span className="text-muted">—</span>
  return (
    <span className="inline-flex items-center gap-1 text-body" dir="ltr">
      <Icon name="Star" size={13} className="text-salis-orange-ink" />
      {rating.toFixed(1)}
    </span>
  )
}

/* An order's or quotation's header names line 1's part beside the quantity
 * summed across every line (migration 0155), so a screen that shows only the
 * header shows a wrong quantity for that part and hides the others. These
 * read the lines instead. */

/** «Brake pads +2 more» for an order of three lines; the part alone for one. */
export function orderPartsLabel(order: NetworkOrder, t: (key: string) => string): string {
  const first = order.lines[0]?.partName ?? order.partName
  return order.lines.length > 1
    ? `${first} ${t('+%n more').replace('%n', String(order.lines.length - 1))}`
    : first
}

/** An order's parts for a table cell: the part alone for one line, else each
 *  line with its own quantity. Pair with `OrderQty`. */
export function OrderParts({ order }: { order: NetworkOrder }) {
  if (order.lines.length <= 1) return <>{order.lines[0]?.partName ?? order.partName}</>
  return (
    <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
      {order.lines.map((line) => (
        <li key={line.id}>
          <span dir="ltr" className="text-muted">{`${line.qty} ×`}</span> {line.partName}
        </li>
      ))}
    </ul>
  )
}

/** The order's quantity, or «By line» when `OrderParts` lists one per line. */
export function OrderQty({ order }: { order: NetworkOrder }) {
  const { t } = usePreferences()
  return <>{order.lines.length > 1 ? t('By line') : order.qty}</>
}

/** The parts a quotation prices, named from the request's own lines: the one
 *  part when it prices one line — whichever line that is, not the request's
 *  first — else the first it prices «+N more»; and «2 of 3 lines priced» when
 *  it leaves some of a several-line request unpriced. A quotation whose lines
 *  name none of the request's lines falls back to the request's header part.
 *  Null when the request itself is unknown. */
export function quotedPartsLabel(
  quote: Quotation,
  request: NetworkRequest | undefined,
  t: (key: string) => string,
): string | null {
  if (!request) return null
  const requestLines = new Map(request.lines.map((line) => [line.id, line]))
  const priced = quote.lines
    .map((line) => requestLines.get(line.requestLineId))
    .filter((line): line is NetworkRequest['lines'][number] => line !== undefined)
    .sort((a, b) => a.lineNo - b.lineNo)
  const first = priced[0]
  if (!first) return request.partName
  const head =
    priced.length > 1 ? `${first.partName} ${t('+%n more').replace('%n', String(priced.length - 1))}` : first.partName
  return priced.length < request.lines.length
    ? `${head} · ${t('%q of %n lines priced').replace('%q', String(priced.length)).replace('%n', String(request.lines.length))}`
    : head
}

/** Member options for a picker, active members first. */
export function memberOptions(members: readonly Member[]) {
  return members
    .filter((m) => m.status !== 'suspended')
    .map((m) => ({ value: rowId(m) ?? m.code, label: m.name }))
}

/* --------------------------------------------------------------- the forms */

const memberForm = z
  .object({
    name: z.string(),
    kind: z.string(),
    city: z.string(),
    contactName: z.string(),
    contactPhone: z.string(),
    contactEmail: z.string(),
    status: z.string(),
    notes: z.string(),
  })
  .transform((values) => {
    const optional = (raw: string) => {
      const trimmed = raw.trim()
      return trimmed ? trimmed : undefined
    }
    return {
      name: values.name.trim(),
      kind: (values.kind || 'garage') as 'garage',
      status: (values.status || 'active') as 'active',
      ...(optional(values.city) ? { city: optional(values.city) } : {}),
      ...(optional(values.contactName) ? { contactName: optional(values.contactName) } : {}),
      ...(optional(values.contactPhone) ? { contactPhone: optional(values.contactPhone) } : {}),
      ...(optional(values.contactEmail) ? { contactEmail: optional(values.contactEmail) } : {}),
      ...(optional(values.notes) ? { notes: optional(values.notes) } : {}),
    }
  })
  .pipe(partsNetworkMemberCreate as unknown as z.ZodType<z.output<typeof partsNetworkMemberCreate>, any>)

/** The partner kinds a list may be filtered by — the same words the badge
 *  renders, so a filter and a row can never disagree. */
export const MEMBER_KIND_OPTIONS = [
  { value: 'garage', label: 'Garage' },
  { value: 'dealer', label: 'Dealer' },
  { value: 'store', label: 'Store' },
  { value: 'supplier', label: 'Supplier' },
] as const

/** The partner statuses a list may be filtered by. */
export const MEMBER_STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'pending', label: 'Pending' },
  { value: 'suspended', label: 'Suspended' },
] as const

/** Create or edit a member of this workshop's network directory. Note what this
 *  form is *not*: it does not invite another organization onto a platform, it
 *  records who this workshop trades with. `supplierId` is deliberately absent —
 *  linking a member to a `suppliers` row is a procurement decision made where
 *  vendors are maintained, not typed in here. */
export function MemberFormModal({
  open,
  onClose,
  existingRecord,
}: {
  open: boolean
  onClose: () => void
  existingRecord?: Member
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const { confirm } = useModal()
  const create = useCreate('partsNetworkMembers')
  const update = useUpdate('partsNetworkMembers')
  const remove = useDelete('partsNetworkMembers')
  const editing = Boolean(existingRecord)

  const form = useZodForm({
    schema: memberForm,
    initial: {
      name: existingRecord?.name ?? '',
      kind: existingRecord?.kind ?? 'garage',
      city: existingRecord?.city ?? '',
      contactName: existingRecord?.contactName ?? '',
      contactPhone: existingRecord?.contactPhone ?? '',
      contactEmail: existingRecord?.contactEmail ?? '',
      status: existingRecord?.status ?? 'active',
      notes: existingRecord?.notes ?? '',
    },
    async onSubmit(values) {
      try {
        if (existingRecord) {
          const id = rowId(existingRecord)
          if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
          await update.mutateAsync({ id, patch: asPatch<Member>(values) })
        } else {
          await create.mutateAsync({ input: asPatch<Member>(values) })
        }
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw cause instanceof RepositoryError ? new Error(cause.message) : cause
      }
      toast.show({
        title: t(editing ? 'Member updated' : 'Member added'),
        description: values.name,
      })
      onClose()
    },
  })

  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)

  const close = async () => {
    if (form.pending) return
    if (!(await confirmDiscard())) return
    onClose()
  }

  const handleDelete = async () => {
    const id = rowId(existingRecord)
    if (!id) return
    const agreed = await confirm({
      title: t('Remove Member?'),
      description: existingRecord?.name ?? '',
      icon: 'Trash2',
      confirmLabel: t('Remove'),
      destructive: true,
      variant: 'lifecycle',
    })
    if (!agreed) return
    try {
      await remove.mutateAsync({ id })
    } catch (cause) {
      toast.show({
        title: t('Could not remove member'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
      return
    }
    toast.show({ title: t('Member removed'), description: existingRecord?.name ?? '' })
    onClose()
  }

  const busy = form.pending || remove.isPending

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon={editing ? 'Pencil' : 'Building2'}
      title={t(editing ? 'Edit Network Member' : 'Add Network Member')}
      dismissible={!busy}
      footer={
        <>
          {editing && rowId(existingRecord) ? (
            <Button
              variant="subtle"
              size="lg"
              onClick={() => void handleDelete()}
              disabled={busy}
              className={DESTRUCTIVE_BUTTON}
            >
              <Icon name="Trash2" size={14} />
              {t('Remove')}
            </Button>
          ) : null}
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={busy}>
            {form.pending ? t('Saving...') : t(editing ? 'Save Changes' : 'Add Member')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field name="name" label="Member Name" required placeholder={t('Al Jazira Auto Parts')} />
        <Field name="kind" label="Type" kind="select" options={MEMBER_KIND_OPTIONS} />
        <Field name="city" label="City" placeholder={t('Riyadh')} />
        <Field name="contactName" label="Contact Name" />
        <Field name="contactPhone" label="Contact Phone" kind="phone" />
        <Field name="contactEmail" label="Contact Email" kind="email" />
        <Field name="status" label="Status" kind="select" options={MEMBER_STATUS_OPTIONS} />
        <Field name="notes" label="Notes" kind="textarea" />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={busy}>
          {t(editing ? 'Save Changes' : 'Add Member')}
        </button>
      </Form>
    </Modal>
  )
}

export const URGENCY_OPTIONS = [
  { value: 'low', label: 'Low' },
  { value: 'normal', label: 'Normal' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
] as const

/** One part line as the request form holds it: strings, as typed. `key` is
 *  the row's React key, never sent. */
export interface RequestLineDraft {
  key: number
  partName: string
  partNumber: string
  partSku: string
  qty: string
}

export function blankRequestLine(key: number): RequestLineDraft {
  return { key, partName: '', partNumber: '', partSku: '', qty: '1' }
}

/** The request form: the one definition of what a request is, which the
 *  Parts request page (`send-request.tsx`) fills in.
 *
 *  A request names one or more part lines (migration 0155), sent as `lines`;
 *  the server gives each an id, which is what a quotation prices. A blank
 *  quantity is one, as it was before lines.
 *
 *  `direction` is fixed at `outgoing` here: an incoming request is something a
 *  member sent, recorded by an integration, never something a user types on
 *  their own behalf. Nothing about the status, the quotation count or the
 *  timestamps is offered — all four are the server's. */
const requestForm = z
  .object({
    lines: z.array(
      z.object({
        key: z.number(),
        partName: z.string(),
        partNumber: z.string(),
        partSku: z.string(),
        qty: z.string(),
      }),
    ),
    urgency: z.string(),
    vehicleInfo: z.string(),
    jobCode: z.string(),
    memberId: z.string(),
    neededBy: z.string(),
    notes: z.string(),
  })
  .superRefine((values, ctx) => {
    if (values.lines.length === 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['lines'], message: 'A request needs at least one part line.' })
    } else if (values.lines.some((line) => !line.partName.trim())) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['lines'], message: 'Give every part line a part name.' })
    }
  })
  .transform((values) => {
    const optional = (raw: string) => {
      const trimmed = raw.trim()
      return trimmed ? trimmed : undefined
    }
    return {
      direction: 'outgoing' as const,
      lines: values.lines.map((line) => {
        const qty = Number(line.qty)
        return {
          partName: line.partName.trim(),
          qty: Number.isFinite(qty) && qty > 0 ? Math.trunc(qty) : 1,
          ...(optional(line.partNumber) ? { partNumber: optional(line.partNumber) } : {}),
          ...(optional(line.partSku) ? { partSku: optional(line.partSku) } : {}),
        }
      }),
      urgency: (values.urgency || 'normal') as 'normal',
      ...(optional(values.vehicleInfo) ? { vehicleInfo: optional(values.vehicleInfo) } : {}),
      ...(optional(values.jobCode) ? { jobCode: optional(values.jobCode) } : {}),
      ...(optional(values.memberId) ? { memberId: optional(values.memberId) } : {}),
      ...(optional(values.neededBy) ? { neededBy: optional(values.neededBy) } : {}),
      ...(optional(values.notes) ? { notes: optional(values.notes) } : {}),
    }
  })
  .pipe(partsNetworkRequestCreate as unknown as z.ZodType<z.output<typeof partsNetworkRequestCreate>, any>)

export type RequestFormValues = z.input<typeof requestForm>

const EMPTY_REQUEST: RequestFormValues = {
  lines: [blankRequestLine(1)],
  urgency: 'normal',
  vehicleInfo: '',
  jobCode: '',
  memberId: '',
  neededBy: '',
  notes: '',
}

/** The create half of the request form. The Parts request page
 *  (`send-request.tsx`) lays the fields out and owns its own submission and
 *  framing, while the definition of what a request *is* lives in one place.
 *  `onDone` hears line 1's part name and how many lines were sent. */
export function useRequestForm({ onDone }: { onDone: (partName: string, lineCount: number) => void }) {
  const create = useCreate('partsNetworkRequests')
  return {
    form: useZodForm({
      schema: requestForm,
      initial: EMPTY_REQUEST,
      async onSubmit(values) {
        try {
          await create.mutateAsync({ input: asPatch<NetworkRequest>(values) })
        } catch (cause) {
          const attributed = serverFieldError(cause)
          if (attributed) throw attributed
          throw cause instanceof RepositoryError ? new Error(cause.message) : cause
        }
        const lines = values.lines ?? []
        onDone(lines[0]?.partName ?? '', lines.length)
      },
    }),
  }
}

const CONDITION_OPTIONS = [
  { value: 'new', label: 'New' },
  { value: 'used', label: 'Used' },
  { value: 'oem', label: 'OEM' },
  { value: 'aftermarket', label: 'Aftermarket' },
] as const

/** One request line's price as the quotation form holds it. A blank price
 *  means the member does not quote that line. */
interface LinePriceDraft {
  requestLineId: string
  unitPrice: string
  qtyAvailable: string
}

/** Quote against an incoming request, line by line. Prices are entered in SAR
 *  and converted to halalas here, at the boundary — the strict `typedHalalas`, which
 *  refuses text that is not an amount, so the browser never hands the server a
 *  float. A line left without a price is not quoted, and the server totals
 *  the quotation by the contract's rule (`partsNetworkQuotationCoverage`).
 *  `status` is absent by design: a quotation is born `pending` and only the
 *  accept route can make it `accepted`. There is no counter-offer. */
const quotationForm = (requestId: string) =>
  z
    .object({
      memberName: z.string(),
      memberId: z.string(),
      prices: z.array(z.object({ requestLineId: z.string(), unitPrice: z.string(), qtyAvailable: z.string() })),
      leadTimeDays: z.string(),
      condition: z.string(),
      warrantyMonths: z.string(),
      notes: z.string(),
    })
    .superRefine((values, ctx) => {
      /* On `lines`, where the form shows what is wrong with the price table. */
      if (values.prices.some((price) => price.unitPrice.trim() && typedHalalas(price.unitPrice) === null)) {
        ctx.addIssue({
          code: 'custom',
          path: ['lines'],
          message: 'Enter the amount in riyals, with at most two decimals.',
        })
      }
    })
    .transform((values) => {
      const optionalInt = (raw: string) => {
        const trimmed = raw.trim()
        if (!trimmed) return undefined
        const parsed = Number(trimmed)
        return Number.isFinite(parsed) && parsed >= 0 ? Math.trunc(parsed) : undefined
      }
      const lines = values.prices
        .filter((price) => price.unitPrice.trim() !== '')
        .map((price) => ({
          requestLineId: price.requestLineId,
          /* SAR in the form, integer halalas on the wire. */
          unitPriceHalalas: typedHalalas(price.unitPrice) ?? 0,
          qtyAvailable: optionalInt(price.qtyAvailable) ?? 0,
        }))
      const memberId = values.memberId.trim()
      const notes = values.notes.trim()
      return {
        requestId,
        memberName: values.memberName.trim(),
        /* No priced line sends no `lines`, so the contract's own message
         * («prices at least one part line») is the one shown. */
        ...(lines.length > 0 ? { lines } : {}),
        condition: (values.condition || 'new') as 'new',
        ...(memberId ? { memberId } : {}),
        ...(optionalInt(values.leadTimeDays) === undefined
          ? {}
          : { leadTimeDays: optionalInt(values.leadTimeDays) }),
        ...(optionalInt(values.warrantyMonths) === undefined
          ? {}
          : { warrantyMonths: optionalInt(values.warrantyMonths) }),
        ...(notes ? { notes } : {}),
      }
    })
    .pipe(partsNetworkQuotationCreate as unknown as z.ZodType<z.output<typeof partsNetworkQuotationCreate>, any>)

export function QuotationFormModal({
  open,
  onClose,
  request,
  members,
}: {
  open: boolean
  onClose: () => void
  request: NetworkRequest
  members: readonly Member[]
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const create = useCreate('partsNetworkQuotations')
  const requestId = rowId(request) ?? ''
  const requestLines = request.lines

  const form = useZodForm({
    schema: quotationForm(requestId),
    initial: {
      /* Quoting on an incoming request means quoting *to* the member who sent
       * it, so their name is the sensible default rather than a blank. */
      memberName: request.memberName ?? '',
      memberId: request.memberId ?? '',
      prices: requestLines.map((line) => ({ requestLineId: line.id, unitPrice: '', qtyAvailable: String(line.qty) })),
      leadTimeDays: '',
      condition: 'new',
      warrantyMonths: '',
      notes: '',
    },
    async onSubmit(values) {
      try {
        await create.mutateAsync({ input: asPatch<Quotation>(values) })
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw cause instanceof RepositoryError ? new Error(cause.message) : cause
      }
      toast.show({ title: t('Quotation submitted'), description: request.partName })
      onClose()
    },
  })

  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)

  const close = async () => {
    if (form.pending) return
    if (!(await confirmDiscard())) return
    onClose()
  }

  const prices = form.values.prices
  const setPrice = (index: number, change: Partial<LinePriceDraft>) =>
    form.setValue(
      'prices',
      prices.map((price, i) => (i === index ? { ...price, ...change } : price)),
    )

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon="FileText"
      title={t('Submit Quotation')}
      dismissible={!form.pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t('Submit Quotation')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <p className="mb-3 text-[13px] text-muted">
        {request.code} · {t('Part lines')} {requestLines.length}
      </p>
      <Form form={form}>
        <FormErrorSummary />
        <Field name="memberName" label="Quoting As" required />
        <Field
          name="memberId"
          label="Network Member"
          kind="select"
          options={[{ value: '', label: 'Not a directory member' }, ...memberOptions(members)]}
        />
        <fieldset className="m-0 flex flex-col gap-2 border-none p-0">
          <legend className="mb-1 text-[13px] font-semibold text-heading">{t('Price per part line')}</legend>
          <p className="m-0 text-xs text-muted">{t('Leave a price blank for a part you cannot supply.')}</p>
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="text-start text-xs text-muted">
                <th scope="col" className="py-1.5 pe-2 text-start font-semibold">{t('Part')}</th>
                <th scope="col" className="w-16 py-1.5 pe-2 text-end font-semibold">{t('Requested')}</th>
                <th scope="col" className="w-28 py-1.5 pe-2 text-end font-semibold">{t('Unit Price')}</th>
                <th scope="col" className="w-20 py-1.5 text-end font-semibold">{t('Available')}</th>
              </tr>
            </thead>
            <tbody>
              {requestLines.map((line, index) => (
                <tr key={line.id} className="border-t border-border">
                  <td className="py-1.5 pe-2 text-body">
                    {line.partName}
                    {line.partNumber ? (
                      <span dir="ltr" className="ms-1.5 font-mono text-xs text-muted">
                        {line.partNumber}
                      </span>
                    ) : null}
                  </td>
                  <td dir="ltr" className="py-1.5 pe-2 text-end font-mono">
                    {line.qty}
                  </td>
                  <td className="py-1.5 pe-2">
                    <Input
                      inputMode="decimal"
                      dir="ltr"
                      value={prices[index]?.unitPrice ?? ''}
                      invalid={Boolean(prices[index]?.unitPrice.trim()) && typedHalalas(prices[index]?.unitPrice ?? '') === null}
                      onChange={(e) => setPrice(index, { unitPrice: e.target.value })}
                      aria-label={`${t('Unit Price')}: ${line.partName}`}
                      placeholder="0.00"
                      disabled={form.pending}
                      size="sm"
                      className="text-end font-mono"
                    />
                  </td>
                  <td className="py-1.5">
                    <Input
                      inputMode="numeric"
                      dir="ltr"
                      value={prices[index]?.qtyAvailable ?? ''}
                      onChange={(e) => setPrice(index, { qtyAvailable: e.target.value })}
                      aria-label={`${t('Quantity Available')}: ${line.partName}`}
                      disabled={form.pending}
                      size="sm"
                      className="text-end font-mono"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {form.errors.lines && form.submitted ? (
            <p role="alert" className="m-0 text-[13px] text-salis-orange-ink">
              {t(form.errors.lines)}
            </p>
          ) : null}
        </fieldset>
        <Field name="leadTimeDays" label="Lead Time (days)" />
        <Field name="condition" label="Condition" kind="select" options={CONDITION_OPTIONS} />
        <Field name="warrantyMonths" label="Warranty (months)" />
        <Field name="notes" label="Notes" kind="textarea" />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t('Submit Quotation')}
        </button>
      </Form>
    </Modal>
  )
}
