import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusChip } from '@/components/ui/StatusChip'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Money, SummaryRow } from '@/components/ui/Money'
import { Panel } from '@/components/ui/FieldGrid'
import {
  Field,
  Form,
  FormErrorSummary,
  ServerValidationError,
  useUnsavedChangesGuard,
  useZodForm,
} from '@/components/ui/Form'
import { EmptyState, ErrorState, Loading, PermissionDenied } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { riyadhDateInDays } from '@/lib/riyadhDate'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useServerSearch } from '@/data/useServerSearch'
import { useCollection } from '@/data/useCollection'
import { isLive } from '@/data/repository'
import { zatcaAdminApi } from '@/data/repository/apis-zatca'
import { InvoiceFromJob, type JobPrefill } from './InvoiceCreateJob'
import {
  createInvoice,
  issueInvoice,
  newIdempotencyKey,
  writeFailureMessage,
  type InvoiceLineInput,
  type InvoiceResult,
} from './api'
import { computeInvoiceTotals, fromHalalas, toHalalas } from './money'

/** A line as the editor holds it: money as the user typed it, converted to
 *  halalas only at the boundary. */
export interface DraftLine {
  key: number
  desc: string
  kind: InvoiceLineInput['kind']
  qty: string
  unit: string
  partSku: string
  /** An `account_taxes` id; empty means the organization's default sale tax. */
  taxId: string
  /** An income account overriding the line kind's default; empty means the default. */
  incomeAccountId: string
}

const KINDS: readonly { value: DraftLine['kind']; label: string }[] = [
  { value: 'part', label: 'Part' },
  { value: 'labour', label: 'Labour' },
  { value: 'fee', label: 'Fee' },
]

function blankLine(key: number): DraftLine {
  return { key, desc: '', kind: 'part', qty: '1', unit: '', partSku: '', taxId: '', incomeAccountId: '' }
}

const lineSchema = z
  .object({
    key: z.number(),
    desc: z.string(),
    kind: z.enum(['part', 'labour', 'fee']),
    qty: z.string(),
    unit: z.string(),
    partSku: z.string(),
    taxId: z.string(),
    incomeAccountId: z.string(),
  })
  .superRefine((line, ctx) => {
    if (!line.desc.trim()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Every line needs a description.' })
    }
    const qty = Number(line.qty)
    if (!Number.isFinite(qty) || qty <= 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Every line needs a quantity above zero.' })
    }
    const unit = toHalalas(line.unit)
    if (unit === null || unit < 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Every line needs a unit price of zero or more.' })
    }
  })

/** Raise a ZATCA tax invoice.
 *
 *  The design's "Add Line" button was decorative and its totals were fixed
 *  strings. Here the lines are real, the draft is created by the API, and —
 *  this is the part that matters — **the invoice's totals are the server's**.
 *
 *  A new invoice starts from **one empty line**, never from the design's demo
 *  rows (C1/P0-3): a draft that opens priced at 2,116 SAR is a fabricated
 *  document one click from being issued. Opened from a job card
 *  (`/invoice-create?job=<code or id>`), the card's **approved** estimate is
 *  pulled and its lines become the draft, so the customer is billed the work
 *  they actually approved; a card with no approved estimate starts empty like
 *  any other new invoice, just linked to the card.
 *
 *  While the draft is being composed there is no invoice yet, so the summary
 *  shows a provisional figure computed from the same rule the server applies,
 *  labelled as provisional. The moment the draft is saved that panel is
 *  replaced by the subtotal, VAT and total the API returned. If the two
 *  disagree the screen says so rather than picking the friendlier one — a
 *  difference there means the client's transcription of the VAT rule has
 *  drifted from the server's, which is exactly the thing worth hearing about. */
export function InvoiceCreate() {
  const [params] = useSearchParams()
  const jobRef = params.get('job')
  if (jobRef) return <InvoiceFromJob jobRef={jobRef} />
  return <InvoiceCreateForm />
}

export function InvoiceCreateForm({ prefill }: { prefill?: JobPrefill }) {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const toast = useToast()
  const navigate = useNavigate()
  const { can } = useSession()
  /* F1-06: each line names a tax and, for a role that may see the ledger, an
   * income account. The server accepts a 15% sale tax on an invoice line, so
   * those are what is offered; the default sale tax is preselected and is what
   * a line without a choice carries. */
  const { data: taxRows = [] } = useCollection('accountTaxes')
  const { data: accountRows = [] } = useCollection('chartOfAccounts')
  const saleTaxes = useMemo(
    () => taxRows.filter((x) => x.active && x.typeTaxUse === 'sale' && x.amountType === 'percent' && x.amountBps === 1500),
    [taxRows],
  )
  const defaultTaxId = (saleTaxes.find((x) => x.code === 'VAT15S') ?? saleTaxes[0])?._id ?? ''
  const incomeAccounts = useMemo(
    () =>
      accountRows.filter(
        (a) => a._id && !a.deprecated && (a.accountType ? a.accountType.startsWith('income') : a.type === 'Revenue'),
      ),
    [accountRows],
  )
  const mayChooseIncome = can('accounting', 'v')
  /* The «ZATCA Ready» badge (live audit, M9): it used to be printed
   * unconditionally, so a deployment with ZATCA off — or no seller VAT/CR
   * registered — still claimed readiness over every new invoice. Now it is
   * drawn only when `GET /zatca/status` says onboarding is actually complete:
   * the mode is on, the deployment's configuration is whole, and the EGS unit
   * is `active` (it holds a production CSID, and its seller record carries the
   * VAT and CR numbers a signed document needs). The read needs `admin:v` —
   * the same grant the route enforces — so for any other role, a fixture
   * build, or an incomplete onboarding the badge is simply absent; a chip
   * saying "not ready" would be noise on a screen about raising one invoice. */
  const mayReadZatca = can('admin', 'v')
  const zatcaStatus = useQuery({
    queryKey: ['zatca', 'status'],
    queryFn: () => zatcaAdminApi!.status(),
    enabled: zatcaAdminApi !== null && mayReadZatca,
    staleTime: 5 * 60_000,
  })
  const zatcaReady =
    zatcaStatus.data !== undefined &&
    zatcaStatus.data.mode !== 'off' &&
    zatcaStatus.data.configured &&
    zatcaStatus.data.unit?.status === 'active' &&
    zatcaStatus.data.unit.seller.vatNumber.trim() !== '' &&
    zatcaStatus.data.unit.seller.crNumber.trim() !== ''
  /* The customer field is a combobox searched on the server (DEF-008): the
   * typed name goes out as `q` against `/customers`, which searches name, phone
   * and email across every customer. It used to offer — and resolve the
   * customer's id against — the newest 200 customers only, so an older
   * customer in a larger shop was billed by name alone, unlinked from their
   * record. The typed text stays the value: a walk-in needs no record. */
  const [customerTerm, setCustomerTerm] = useState('')
  const {
    rows: customers,
    searching: customersSearching,
    isError: customersFailed,
    error: customersError,
    refetch: refetchCustomers,
  } = useServerSearch('customers', customerTerm)
  /** The customer chosen from the suggestions, until the name is edited away
   *  from theirs. Opened from a job card, the card's own customer starts
   *  picked, so the invoice carries their id without a search round trip. */
  const [pickedCustomer, setPickedCustomer] = useState<{ name: string; id: string } | null>(() =>
    prefill?.customerId ? { name: prefill.customerName, id: prefill.customerId } : null,
  )
  const [saved, setSaved] = useState<InvoiceResult | null>(null)
  const [issuing, setIssuing] = useState(false)

  /* One key per draft, so a double-clicked "Save Draft" — or a retry after a
   * timeout — returns the invoice already created instead of raising a second
   * one with the same lines. */
  const [draftKey] = useState(() => newIdempotencyKey('inv'))

  /** Which button started this submit. `useZodForm.submit` carries no payload,
   *  and both buttons validate the same form, so the intent rides beside it. */
  const intent = useRef<'draft' | 'issue'>('draft')

  const form = useZodForm({
    schema: useMemo(
      () =>
        z
          .object({
            customerName: z.string().trim().min(1, 'Name the customer this invoice bills.'),
            dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Give a due date.'),
            discount: z.string(),
            discountPercent: z.string(),
            buyerVatNumber: z.string(),
            notes: z.string(),
            lines: z.array(lineSchema).min(1, 'Add at least one line item before sending.'),
          })
          .superRefine((values, ctx) => {
            /* Audit M3/B6: the server now refuses `0 ≤ discount ≤ subtotal`
             * violations with a 422 instead of clamping, so the form says the
             * reason here, next to the field, before the round trip. */
            const typedDiscount = values.discount.trim() ? toHalalas(values.discount) : null
            if (values.discount.trim() && typedDiscount === null) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['discount'],
                message: 'That is not an amount.',
              })
            } else if (typedDiscount !== null && typedDiscount < 0) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['discount'],
                message: 'A discount cannot be negative.',
              })
            } else if (typedDiscount !== null) {
              const subtotal = computeInvoiceTotals(
                values.lines.map((line) => ({
                  qty: Number(line.qty) || 0,
                  unitPriceHalalas: toHalalas(line.unit) ?? 0,
                })),
              ).subtotalHalalas
              if (typedDiscount > subtotal) {
                ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  path: ['discount'],
                  message: 'A discount cannot be more than the subtotal.',
                })
              }
            }
            if (values.discountPercent.trim()) {
              const pct = Number(values.discountPercent)
              if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
                ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  path: ['discountPercent'],
                  message: 'Enter a value between 0 and 100.',
                })
              }
            }
            if (values.buyerVatNumber.trim() && !/^3\d{13}3$/.test(values.buyerVatNumber.trim())) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['buyerVatNumber'],
                message: 'A Saudi VAT number is 15 digits, starting and ending with 3.',
              })
            }
          }),
      []
    ),
    initial: {
      customerName: prefill?.customerName ?? '',
      dueDate: dueInDays(30),
      discount: prefill?.discount ?? '',
      discountPercent: '',
      buyerVatNumber: '',
      notes: '',
      lines: prefill?.lines.length ? prefill.lines : [blankLine(1)],
    },
    async onSubmit(values) {
      try {
        const created = await createInvoice(
          {
            customerName: values.customerName.trim(),
            /* The card this draft bills, when the screen was opened from one.
             * The server refuses to invoice a card that has not reached
             * delivery (DF-002), which is the refusal worth surfacing. */
            ...(prefill?.jobCardId ? { jobCardId: prefill.jobCardId } : {}),
            ...customerIdFor(pickedCustomer, customers, values.customerName),
            dueDate: values.dueDate,
            lines: values.lines.map((line) => toLineInput(line, defaultTaxId)),
            /* Validated above: non-null, `0 ≤ discount ≤ subtotal`. No clamp —
             * a figure outside the rule never leaves the form (audit M3). */
            ...(values.discount.trim()
              ? { discountHalalas: toHalalas(values.discount) ?? 0 }
              : {}),
            ...(values.discountPercent.trim()
              ? { discountPercent: Number(values.discountPercent) }
              : {}),
            ...(values.buyerVatNumber.trim()
              ? { buyerVatNumber: values.buyerVatNumber.trim() }
              : {}),
            ...(values.notes.trim() ? { notes: values.notes.trim() } : {}),
          },
          { idempotencyKey: draftKey }
        )
        setSaved(created)
        toast.show({
          title: t('Draft saved'),
          description: t('The server priced it.'),
        })
        /* "Send Invoice" is create-then-issue. Two calls because they are two
         * decisions server-side — pricing and committing — and the second can
         * be refused on its own (the approval ceiling). A refusal there leaves
         * a real saved draft, which the screen then offers to issue again. */
        if (intent.current === 'issue') await issueSaved(created)
      } catch (error) {
        const message = writeFailureMessage(error, 'The invoice could not be saved.')
        const field = (error as { field?: string } | null)?.field
        throw new ServerValidationError(
          field && field in values ? { [field]: message } : {},
          message
        )
      }
    },
  })

  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !saved)

  const lines = form.values.lines
  const provisional = useMemo(
    () =>
      computeInvoiceTotals(
        lines.map((line) => ({
          qty: Number(line.qty) || 0,
          unitPriceHalalas: toHalalas(line.unit) ?? 0,
        })),
        Math.max(0, toHalalas(form.values.discount) ?? 0)
      ),
    [lines, form.values.discount]
  )

  if (!can('invoices', 'c')) {
    return (
      <PermissionDenied
        description={t('Your role can view invoices but not raise them.')}
        action={
          <Link to="/invoices" className="font-action text-[13px] font-medium">
            {t('Invoices')}
          </Link>
        }
      />
    )
  }

  function setLines(next: DraftLine[]) {
    form.setValue('lines', next)
  }

  async function leave(to: string) {
    if (await confirmDiscard()) navigate(to)
  }

  async function issueSaved(invoice: InvoiceResult) {
    setIssuing(true)
    try {
      const issued = await issueInvoice(invoice._id ?? invoice.id ?? '')
      setSaved(issued)
      toast.show({
        title: t('Invoice issued'),
        description: t('It is now open for payment and can no longer be edited.'),
      })
      navigate(`/invoice-detail?id=${encodeURIComponent(issued.id ?? invoice.id ?? '')}`)
    } catch (error) {
      /* The draft exists and is priced; only the commit was refused. Saying so
       * is the difference between "nothing happened" and "it is saved but not
       * sent" — and the user has to know which. */
      toast.show({
        title: t('Saved, not issued'),
        description: t(writeFailureMessage(error, 'The invoice could not be issued.')),
        error: true,
      })
    } finally {
      setIssuing(false)
    }
  }

  return (
    <div className="flex max-w-[1200px] flex-col gap-6">
      <div>
        <button
          type="button"
          onClick={() => void leave('/invoices')}
          className="inline-flex cursor-pointer items-center gap-1.5 border-none bg-transparent p-0 font-action text-[13px] text-muted focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
        >
          <Icon name={rtl ? 'ArrowRight' : 'ArrowLeft'} size={14} />
          {t('Invoices')}
        </button>
      </div>

      {/* The invoice number is assigned by the API, per tenant and in
          sequence. Before the draft exists there is no number, and printing a
          guess here is how two invoices end up claiming one. */}
      <PageHeader
        title="Create Invoice"
        titleEn="Create invoice"
        subtitle={
          <span dir="ltr" className="font-mono text-sm">
            {saved?.id ?? t('Number assigned on save')}
          </span>
        }
      >
        {zatcaReady ? (
          <StatusChip tone="progress" icon={<Icon name="ShieldCheck" size={14} />}>
            {t('ZATCA Ready')}
          </StatusChip>
        ) : null}
      </PageHeader>

      {/* Where the draft's lines came from, when the screen was opened from a
          card: the estimate the customer approved, or the honest absence of
          one. A draft with no source starts empty, never from demo rows. */}
      {prefill ? (
        <p className="m-0 flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-inset px-3.5 py-3 text-xs text-muted">
          <Icon name="Info" size={14} className="flex-shrink-0 text-salis-blue" />
          {prefill.estimateCode ? (
            <>
              {t('Lines pulled from the approved estimate')}{' '}
              <span dir="ltr" className="font-mono text-body">{prefill.estimateCode}</span>
              {prefill.jobCode ? (
                <>
                  {' · '}
                  {t('Job card')} <span dir="ltr" className="font-mono text-body">{prefill.jobCode}</span>
                </>
              ) : null}
            </>
          ) : (
            t('No approved estimate on this job card. The draft starts empty.')
          )}
        </p>
      ) : null}

      <Form form={form} className="gap-6">
        <div className={isMobile ? 'flex flex-col gap-5' : 'grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]'}>
          <div className="flex flex-col gap-5">
            <FormErrorSummary />

            <Panel icon="User" title={t('Bill To')}>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <Field
                  name="customerName"
                  label="Customer"
                  kind="combobox"
                  required
                  placeholder={t('Ahmed Al-Rashid')}
                  readOnly={Boolean(saved)}
                  options={customers.map((customer) => ({
                    value: customer._id ?? customer.name,
                    label: customer.name,
                    hint: customer.phone,
                  }))}
                  onSearch={setCustomerTerm}
                  searching={customersSearching}
                  onPick={(option) =>
                    setPickedCustomer(option.value !== option.label ? { name: option.label, id: option.value } : null)
                  }
                />
                <Field
                  name="dueDate"
                  label="Due date"
                  kind="date"
                  required
                  readOnly={Boolean(saved)}
                />
                <Field
                  name="buyerVatNumber"
                  label="VAT registration"
                  kind="vat"
                  placeholder="310456789012345"
                  hint="Optional. Required only for VAT-registered customers."
                  readOnly={Boolean(saved)}
                />
                <Field
                  name="discount"
                  label="Discount"
                  kind="currency"
                  placeholder="0.00"
                  hint="Fixed amount applied before VAT, by the server."
                  readOnly={Boolean(saved)}
                />
                <Field
                  name="discountPercent"
                  label="Discount %"
                  kind="percentage"
                  placeholder="0"
                  hint="Percentage discount. The server applies whichever is greater."
                  readOnly={Boolean(saved)}
                />
              </div>
              {/* The picker's honest states (BLK-013 pack U): a failed customer
                * search must not look like a registry with nobody in it. The
                * field above still takes a typed name either way. */}
              {customersSearching && !saved ? (
                <Loading inline label={t('Searching customers…')} />
              ) : customersFailed && !saved ? (
                <ErrorState
                  title={t("Couldn't load customers")}
                  description={[
                    t('Invoices saved now are not linked to the customer register. Retry before saving to link this one.'),
                    customersError?.message,
                  ].filter(Boolean).join(' ')}
                  onRetry={() => void refetchCustomers()}
                />
              ) : !saved && customersSearching && customerTerm.trim() === '' && customers.length === 0 ? (
                /* The first, unfiltered read is still on its way: the
                 * register is unknown, not empty. */
                <Loading inline label="Loading customers..." className="mt-3" />
              ) : !saved && !customersSearching && customerTerm.trim() === '' && customers.length === 0 ? (
                /* The unfiltered read answered with nobody: the register is
                 * empty, not the search (a term with no match is the
                 * combobox's own "No results found"). */
                <EmptyState
                  icon="Users"
                  title={t('No customers yet')}
                  description={t('This invoice will save without a customer link. Add the customer under Customers to link the ones after it.')}
                />
              ) : null}
            </Panel>

            <Card>
              <div className="flex items-center justify-between border-b border-border px-5 py-4">
                <div className="flex items-center gap-2">
                  <Icon name="List" size={16} className="text-salis-blue" />
                  <h2 className="text-sm font-bold text-heading">{t('Line Items')}</h2>
                </div>
                {saved ? null : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setLines([...lines, blankLine(Math.max(0, ...lines.map((l) => l.key)) + 1)])
                    }
                  >
                    <Icon name="Plus" size={12} />
                    {t('Add Line')}
                  </Button>
                )}
              </div>

              {isMobile ? (
                /* A five-column table leaves the description input about 18px
                 * wide at 390px, so on a phone each line is its own card: the
                 * description first, then the three money figures. */
                <ul className="m-0 flex list-none flex-col p-0">
                  {lines.map((line, index) => (
                    <li key={line.key} className="flex flex-col gap-2.5 border-b border-border px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Input
                          value={line.desc}
                          readOnly={Boolean(saved)}
                          onChange={(e) => patch(index, { desc: e.target.value })}
                          aria-label={t('Description')}
                          placeholder={t('Description')}
                          inputSize="md"
                          className="min-w-0"
                        />
                        {saved ? null : (
                          <button
                            type="button"
                            onClick={() => setLines(lines.filter((_, i) => i !== index))}
                            aria-label={`${t('Remove')}: ${line.desc || t('Description')}`}
                            className="flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center rounded border-none bg-transparent text-muted transition-colors hover:text-salis-orange focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
                          >
                            <Icon name="Trash2" size={16} />
                          </button>
                        )}
                      </div>
                      <Select
                        value={line.kind}
                        disabled={Boolean(saved)}
                        onChange={(e) => patch(index, { kind: e.target.value as DraftLine['kind'] })}
                        aria-label={t('Kind')}
                        className="w-full"
                      >
                        {KINDS.map((kind) => (
                          <option key={kind.value} value={kind.value}>
                            {t(kind.label)}
                          </option>
                        ))}
                      </Select>
                      <LineAccounting
                        line={line}
                        locked={Boolean(saved)}
                        taxes={saleTaxes}
                        defaultTaxId={defaultTaxId}
                        incomeAccounts={mayChooseIncome ? incomeAccounts : null}
                        onChange={(change) => patch(index, change)}
                        stacked
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
                          {t('Qty')}
                          <Input
                            type="number"
                            min={0}
                            step="0.5"
                            value={line.qty}
                            readOnly={Boolean(saved)}
                            onChange={(e) => patch(index, { qty: e.target.value })}
                            aria-label={t('Qty')}
                            dir="ltr"
                            inputSize="md"
                            className="text-center font-mono"
                          />
                        </label>
                        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
                          {t('Unit Price')}
                          <Input
                            inputMode="decimal"
                            value={line.unit}
                            readOnly={Boolean(saved)}
                            onChange={(e) => patch(index, { unit: e.target.value })}
                            aria-label={t('Unit Price')}
                            placeholder="0.00"
                            dir="ltr"
                            inputSize="md"
                            className="text-end font-mono"
                          />
                        </label>
                      </div>
                      <div className="flex items-center justify-between text-[13px] text-muted">
                        <span>{t('Total')}</span>
                        <Money
                          sar={fromHalalas(
                            Math.round((Number(line.qty) || 0) * (toHalalas(line.unit) ?? 0))
                          )}
                          className="font-semibold text-heading"
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr>
                      <Th className="px-5 text-start">{t('Description')}</Th>
                      <Th className="w-[70px] text-center">{t('Qty')}</Th>
                      <Th className="w-[110px] text-end">{t('Unit Price')}</Th>
                      <Th className="w-[110px] text-end">{t('Total')}</Th>
                      <Th className="w-10">
                        <span className="sr-only">{t('Remove')}</span>
                      </Th>
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((line, index) => (
                      <tr key={line.key}>
                        {/* Description and kind share a cell so the money
                            columns stay where the design put them: qty, unit
                            price, line total, remove. */}
                        <td className="border-b border-border px-5 py-2">
                          <div className="flex items-center gap-1.5">
                            <Input
                              value={line.desc}
                              readOnly={Boolean(saved)}
                              onChange={(e) => patch(index, { desc: e.target.value })}
                              aria-label={t('Description')}
                              placeholder={t('Description')}
                              inputSize="sm"
                              className={`${cellInput} focus:shadow-none`}
                            />
                            <Select
                              value={line.kind}
                              disabled={Boolean(saved)}
                              onChange={(e) =>
                                patch(index, { kind: e.target.value as DraftLine['kind'] })
                              }
                              aria-label={t('Kind')}
                              className={`${cellInput} w-[104px] flex-shrink-0`}
                            >
                              {KINDS.map((kind) => (
                                <option key={kind.value} value={kind.value}>
                                  {t(kind.label)}
                                </option>
                              ))}
                            </Select>
                          </div>
                          <LineAccounting
                            line={line}
                            locked={Boolean(saved)}
                            taxes={saleTaxes}
                            defaultTaxId={defaultTaxId}
                            incomeAccounts={mayChooseIncome ? incomeAccounts : null}
                            onChange={(change) => patch(index, change)}
                          />
                        </td>
                        <td className="border-b border-border px-3 py-2">
                          <Input
                            type="number"
                            min={0}
                            step="0.5"
                            value={line.qty}
                            readOnly={Boolean(saved)}
                            onChange={(e) => patch(index, { qty: e.target.value })}
                            aria-label={t('Qty')}
                            dir="ltr"
                            inputSize="sm"
                            className={`${cellInput} text-center font-mono focus:shadow-none`}
                          />
                        </td>
                        <td className="border-b border-border px-3 py-2">
                          <Input
                            inputMode="decimal"
                            value={line.unit}
                            readOnly={Boolean(saved)}
                            onChange={(e) => patch(index, { unit: e.target.value })}
                            aria-label={t('Unit Price')}
                            placeholder="0.00"
                            dir="ltr"
                            inputSize="sm"
                            className={`${cellInput} text-end font-mono focus:shadow-none`}
                          />
                        </td>
                        <td className="border-b border-border px-3 py-2 text-end">
                          <Money
                            sar={fromHalalas(
                              Math.round((Number(line.qty) || 0) * (toHalalas(line.unit) ?? 0))
                            )}
                            className="font-semibold text-heading"
                          />
                        </td>
                        <td className="border-b border-border px-2 py-2 text-center">
                          {saved ? null : (
                            <button
                              type="button"
                              onClick={() => setLines(lines.filter((_, i) => i !== index))}
                              aria-label={`${t('Remove')}: ${line.desc || t('Description')}`}
                              className="flex cursor-pointer items-center justify-center rounded border-none bg-transparent p-1 text-muted transition-colors hover:text-salis-orange focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
                            >
                              <Icon name="Trash2" size={14} />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              )}
              {form.errors.lines && (form.submitted || form.touched.lines) ? (
                <p
                  role="alert"
                  className="border-t border-border px-5 py-2.5 text-[13px] text-salis-orange-ink"
                >
                  {t(form.errors.lines)}
                </p>
              ) : null}
            </Card>

            <Field
              name="notes"
              label="Notes"
              kind="textarea"
              rows={2}
              placeholder={t('Payment instructions, warranty terms...')}
              readOnly={Boolean(saved)}
            />
          </div>

          <div className="flex flex-col gap-4">
            <Card className="flex flex-col gap-2.5 p-5">
              <h2 className="text-sm font-bold text-heading">
                {t('Invoice Summary')}
                <span className="ms-2 font-action text-xs font-normal text-muted">
                  {saved ? t('From the server') : t('Provisional')}
                </span>
              </h2>
              <SummaryRow
                label={t('Subtotal')}
                halalas={saved?.subtotalHalalas ?? provisional.subtotalHalalas}
              />
              {(saved?.discountHalalas ?? provisional.discountHalalas) > 0 ? (
                <SummaryRow
                  label={t('Discount')}
                  halalas={-(saved?.discountHalalas ?? provisional.discountHalalas)}
                />
              ) : null}
              <SummaryRow
                label={t('VAT (15%)')}
                halalas={saved?.taxHalalas ?? provisional.taxHalalas}
              />
              <div className="flex justify-between border-t border-border pt-2.5 text-xl font-extrabold text-heading">
                <span>{t('Total')}</span>
                <Money
                  sar={fromHalalas(saved?.totalHalalas ?? provisional.totalHalalas)}
                  className="font-extrabold"
                />
              </div>
              <p className="text-xs leading-[1.5] text-muted">
                {saved
                  ? t('Priced by the server from the lines above, at the ZATCA rate.')
                  : t('A preview. The server prices the invoice when the draft is saved.')}
              </p>
              {saved && drift(saved, provisional) ? (
                <p className="text-xs leading-[1.5] text-salis-orange-ink">
                  {t(
                    'The preview and the server disagree about this invoice. The server’s figures are shown; the difference is a defect worth reporting.'
                  )}
                </p>
              ) : null}
            </Card>

            <div className="flex flex-col gap-2.5">
              {saved ? (
                <>
                  <Button
                    type="button"
                    className="h-11 w-full"
                    disabled={issuing}
                    onClick={() => void issueSaved(saved)}
                  >
                    <Icon name="Send" size={14} />
                    {issuing ? t('Issuing...') : t('Issue Invoice')}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 w-full border-border-strong text-body"
                    onClick={() =>
                      navigate(`/invoice-detail?id=${encodeURIComponent(saved.id ?? '')}`)
                    }
                  >
                    <Icon name="FileText" size={14} />
                    {t('Open the invoice')}
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 w-full border-border-strong text-body"
                    disabled={form.pending}
                    onClick={() => {
                      intent.current = 'draft'
                      form.submit()
                    }}
                  >
                    <Icon name="Save" size={14} />
                    {form.pending && intent.current === 'draft'
                      ? t('Saving...')
                      : t('Save Draft')}
                  </Button>
                  <Button
                    type="submit"
                    className="h-11 w-full"
                    disabled={form.pending}
                    onClick={() => {
                      intent.current = 'issue'
                    }}
                  >
                    <Icon name="Send" size={14} />
                    {form.pending && intent.current === 'issue'
                      ? t('Sending...')
                      : t('Send Invoice')}
                  </Button>
                </>
              )}
              {!isLive ? (
                <p className="text-xs leading-[1.5] text-muted">
                  {t(
                    'This build has no API configured, so an invoice cannot be raised. Set VITE_API_URL to save a draft.'
                  )}
                </p>
              ) : null}
            </div>

            <Card className="flex flex-col gap-2 p-4">
              <div className="flex items-center gap-2">
                <Icon name="ShieldCheck" size={14} className="text-salis-blue" />
                <p className="font-action text-xs font-bold text-heading">{t('Tax Invoice')}</p>
              </div>
              <p className="text-xs leading-[1.5] text-muted">
                {t('ZATCA-compliant e-invoice. Scan the QR to verify with the tax authority.')}
              </p>
              <div className="mt-1 flex flex-col gap-1 border-t border-border pt-2 text-xs">
                {/* The registration a document is actually issued under is
                    captured from the organization at issue — never a literal
                    a draft-time screen names on its own. Before that, this
                    says so rather than showing a number that may not be the
                    one the QR ends up encoding. */}
                <div className="flex justify-between">
                  <span className="text-muted">{t('VAT Registration')}</span>
                  {saved?.sellerVatNumber ? (
                    <span className="font-mono text-body" dir="ltr">
                      {saved.sellerVatNumber}
                    </span>
                  ) : (
                    <span className="text-muted">{t('Assigned when issued')}</span>
                  )}
                </div>
              </div>
            </Card>
          </div>
        </div>
      </Form>
    </div>
  )

  function patch(index: number, change: Partial<DraftLine>) {
    setLines(lines.map((line, i) => (i === index ? { ...line, ...change } : line)))
  }
}

const cellInput =
  'w-full rounded border border-transparent bg-transparent px-2 py-1.5 text-[13px] text-body outline-none focus:border-border focus:bg-inset read-only:text-muted disabled:text-muted'

function Th({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <th
      scope="col"
      className={`border-b border-border px-3 py-2.5 font-action text-xs font-semibold uppercase tracking-[.03em] text-muted ${className}`}
    >
      {children}
    </th>
  )
}


/** A line's tax and income account (finance F1-06). The tax select preselects the
 *  default sale tax, so a line left alone is taxed as it always was; the income
 *  account select is offered only to a role that may see the ledger
 *  (`accounting:v`), and "By line kind" leaves the choice to the server's
 *  default-account settings. */
function LineAccounting({
  line,
  locked,
  taxes,
  defaultTaxId,
  incomeAccounts,
  onChange,
  stacked,
}: {
  line: DraftLine
  locked: boolean
  taxes: readonly { _id?: string; code: string; name: string; nameAr: string | null }[]
  defaultTaxId: string
  incomeAccounts: readonly { _id?: string; code: string; name: string; nameAr?: string }[] | null
  onChange: (change: Partial<DraftLine>) => void
  stacked?: boolean
}) {
  const { t, rtl } = usePreferences()
  if (taxes.length === 0 && !incomeAccounts) return null
  return (
    <div className={stacked ? 'flex flex-col gap-2' : 'mt-1.5 flex flex-wrap items-center gap-1.5'}>
      {taxes.length > 0 ? (
        <Select
          value={line.taxId || defaultTaxId}
          disabled={locked}
          onChange={(e) => onChange({ taxId: e.target.value })}
          aria-label={t('Tax')}
          className={stacked ? 'w-full' : `${cellInput} w-[200px]`}
        >
          {taxes.map((tax) => (
            <option key={tax._id} value={tax._id}>
              {`${tax.code} · ${rtl && tax.nameAr ? tax.nameAr : tax.name}`}
            </option>
          ))}
        </Select>
      ) : null}
      {incomeAccounts ? (
        <Select
          value={line.incomeAccountId}
          disabled={locked}
          onChange={(e) => onChange({ incomeAccountId: e.target.value })}
          aria-label={t('Income account')}
          className={stacked ? 'w-full' : `${cellInput} w-[220px]`}
        >
          <option value="">{t('Income account: by line kind')}</option>
          {incomeAccounts.map((a) => (
            <option key={a._id} value={a._id}>
              {`${a.code} · ${rtl && a.nameAr ? a.nameAr : a.name}`}
            </option>
          ))}
        </Select>
      ) : null}
    </div>
  )
}

function toLineInput(line: DraftLine, defaultTaxId: string): InvoiceLineInput {
  const taxId = line.taxId || defaultTaxId
  return {
    description: line.desc.trim(),
    kind: line.kind,
    qty: Number(line.qty),
    unitPriceHalalas: Math.max(0, toHalalas(line.unit) ?? 0),
    ...(line.partSku.trim() ? { partSku: line.partSku.trim() } : {}),
    ...(taxId ? { taxId } : {}),
    ...(line.incomeAccountId ? { incomeAccountId: line.incomeAccountId } : {}),
  }
}

/** ISO date `days` from today on the workshop's calendar (Asia/Riyadh), for
 *  the default payment term. The UTC date lags Riyadh's until 03:00, so the
 *  old UTC arithmetic put the due date a day early in that window. */
function dueInDays(days: number): string {
  return riyadhDateInDays(days)
}

/** The customer's server id, when the register knows one. Without it the API
 *  still takes the name — an invoice to a walk-in is a real invoice.
 *
 *  The suggestion the user chose wins, as long as the field still carries that
 *  customer's name; otherwise an exact name match among the server's current
 *  matches for the typed name. */
function customerIdFor(
  picked: { name: string; id: string } | null,
  customers: readonly { name: string; _id?: string }[],
  name: string
): { customerId?: string } {
  if (picked && picked.name === name.trim()) return { customerId: picked.id }
  const match = customers.find((customer) => customer.name === name.trim())
  return match?._id ? { customerId: match._id } : {}
}

/** True when the server's pricing differs from the preview's. */
function drift(
  saved: InvoiceResult,
  provisional: { subtotalHalalas: number; taxHalalas: number; totalHalalas: number }
): boolean {
  return (
    typeof saved.totalHalalas === 'number' &&
    (saved.subtotalHalalas !== provisional.subtotalHalalas ||
      saved.taxHalalas !== provisional.taxHalalas ||
      saved.totalHalalas !== provisional.totalHalalas)
  )
}
