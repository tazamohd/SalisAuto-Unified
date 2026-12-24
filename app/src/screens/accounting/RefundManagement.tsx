import { useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { INVOICE_CREDITABLE_STATUSES, STORE_CREDIT_METHOD } from '@contract'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { PaymentStateChip } from '@/components/ui/PaymentStateChip'
import { Button } from '@/components/ui/Button'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { KpiCard, TONES } from '@/components/ui/KpiCard'
import { Modal } from '@/components/ui/Modal'
import { Money, formatSar, parseSar, moneyText } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { Search } from '@/components/ui/Search'
import { Select } from '@/components/ui/Select'
import { ErrorState } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { queryKeys, useCollection } from '@/data/useCollection'
import { useCustomerCredit } from '@/data/useCustomerCredit'
import { customerCreditKey } from '@/data/repository/apis-customer-wallet'
import { JournalItemsPanel } from './journal-items-panel'
import {
  creditNotesApi,
  isLive,
  type CreditNoteListRow,
  type CreditNoteReasonCode,
  type CreditNoteStatus,
  type CreditNotesPage,
} from '@/data/repository'
import { actionFailureMessage, isRefusal, newIdempotencyKey, refunds } from './refunds-api'

/** Refund Management (BLK-013, Batch 4 pack S).
 *
 *  Was the feature kit's zero-stat page. Customer refunds in this system are
 *  credit notes: an issued invoice is never edited, it is credited (ZATCA type
 *  381), and the part of a credit that covers money already paid becomes a
 *  refund owed to the customer. This screen reads `GET /credit-notes` — paged,
 *  searched and filtered by the server, with a summary computed over the whole
 *  scope — and drives the existing actions: raise a credit note against an
 *  invoice, issue or cancel a draft, and pay a refund out.
 *
 *  Every row carries the server's `standing` for this caller: whether issuing
 *  and refunding are within their approval ceiling, judged on the same running
 *  totals the routes check under lock. The buttons follow it, and an action
 *  above the ceiling says so with the ceiling the server reported. The server
 *  re-checks everything regardless.
 *
 *  There is no "Rejected" figure (the kit's page had one): a credit note has
 *  no rejected state, and a zero for a state that cannot occur would read as a
 *  measurement. Partial line credits stay an invoice-level action; "New credit
 *  note" here credits whatever remains on the invoice.
 *
 *  Demo build (no API): `creditNotesApi` is null, so the table shows its empty
 *  state with the reason, and no row is invented. */

const PAGE_SIZE = 25
const LIST_KEY = 'credit-notes'

const STATUS_LABEL: Record<CreditNoteStatus, string> = {
  draft: 'Draft',
  issued: 'Issued',
  cancelled: 'Cancelled',
}

const STATUS_TONE: Record<CreditNoteStatus, { bg: string; fg: string }> = {
  draft: TONES.orange,
  issued: TONES.blue,
  cancelled: TONES.neutral,
}

const REASONS: readonly [CreditNoteReasonCode, string][] = [
  ['cancellation', 'Supply cancelled'],
  ['returned', 'Goods returned'],
  ['amount_changed', 'Price corrected'],
  ['supply_changed', 'Supply changed'],
  ['other', 'Other reason'],
]

const REFUND_METHODS = ['Bank transfer', 'Cash', 'Mada', 'Visa', 'Mastercard', 'Cheque'] as const

/** The statuses an invoice can be credited from (the contract's list). */
const CREDITABLE: ReadonlySet<string> = new Set(INVOICE_CREDITABLE_STATUSES)

const sar = (halalas: number) => formatSar(halalas / 100)
const idOf = (note: CreditNoteListRow) => note._id ?? note.code
const today = () => new Date().toISOString().slice(0, 10)

type Dialog =
  | { kind: 'create' }
  | { kind: 'issue'; note: CreditNoteListRow }
  | { kind: 'cancel'; note: CreditNoteListRow }
  | { kind: 'refund'; note: CreditNoteListRow }
  | { kind: 'journal'; note: CreditNoteListRow }

export function RefundManagement() {
  const { t } = usePreferences()
  /* Action-level RBAC (S3-3), beside the server's per-row `standing`. The
   * routes require `invoices:e` to draft, issue and cancel a credit note, and
   * `payments:c` *and* `invoices:e` to pay a refund out
   * (`server/src/routes/invoices.ts`). A control the role lacks is hidden;
   * the standing/ceiling logic still disables what the server refuses this
   * caller on this row. Both must hold. */
  const { can } = useSession()
  const mayEdit = can('invoices', 'e')
  const mayRefund = mayEdit && can('payments', 'c')
  const isMobile = useIsMobile()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<'' | CreditNoteStatus>('')
  const [dialog, setDialog] = useState<Dialog | null>(null)

  const query = {
    page,
    pageSize: PAGE_SIZE,
    ...(search.trim() ? { q: search.trim() } : {}),
    ...(status ? { filter: { status } } : {}),
  }
  const notes = useQuery<CreditNotesPage>({
    queryKey: [LIST_KEY, query],
    queryFn: () => creditNotesApi!.list(query),
    enabled: isLive && Boolean(creditNotesApi),
    retry: false,
  })

  const rows = notes.data?.rows ?? []
  const summary = notes.data?.summary
  const liveNote = t('Credit notes and refunds need the live API')

  const ceilingText = (note: CreditNoteListRow) =>
    note.standing.ceilingHalalas === null
      ? ''
      : `${t('Above your approval ceiling of')} ${sar(note.standing.ceilingHalalas)} — ${t('escalate')}`

  function rowActions(note: CreditNoteListRow): ReactNode {
    /* The ledger read is a *read*: it is offered to every role that can see
     * the list, not only to the one that may act on the note. */
    const ledgerButton = isLive ? (
      <Button
        key="journal"
        size="sm"
        type="button"
        variant="outline"
        onClick={() => setDialog({ kind: 'journal', note })}
        aria-label={`${t('Journal items')} ${note.code}`}
      >
        <Icon name="BookOpen" size={13} />
        {t('Journal items')}
      </Button>
    ) : null
    if (!isLive || !mayEdit) {
      return ledgerButton ? <div className="flex justify-end">{ledgerButton}</div> : null
    }
    const s = note.standing
    const buttons: ReactNode[] = []
    if (note.status === 'draft') {
      buttons.push(
        <Button
          key="issue"
          size="sm"
          type="button"
          onClick={() => setDialog({ kind: 'issue', note })}
          disabled={!s.canIssue}
          title={s.canIssue ? undefined : s.issueWithinCeiling ? t('Your role cannot issue credit notes') : ceilingText(note)}
          aria-label={`${t('Issue')} ${note.code}`}
        >
          {t('Issue')}
        </Button>,
        <Button
          key="cancel"
          size="sm"
          type="button"
          variant="outline"
          onClick={() => setDialog({ kind: 'cancel', note })}
          disabled={!s.canCancel}
          aria-label={`${t('Cancel')} ${note.code}`}
        >
          {t('Cancel')}
        </Button>,
      )
    }
    if (note.status === 'issued' && note.refundBalanceHalalas > 0 && mayRefund) {
      buttons.push(
        <Button
          key="refund"
          size="sm"
          type="button"
          onClick={() => setDialog({ kind: 'refund', note })}
          disabled={!s.canRefund}
          title={s.canRefund ? undefined : s.refundWithinCeiling ? t('Your role cannot pay refunds') : ceilingText(note)}
          aria-label={`${t('Refund')} ${note.code}`}
        >
          {t('Refund')}
        </Button>,
      )
    }
    const blocked =
      (note.status === 'draft' && !s.issueWithinCeiling) ||
      (note.status === 'issued' && note.refundBalanceHalalas > 0 && !s.refundWithinCeiling)
    return (
      <div className="flex flex-col items-end gap-1">
        {buttons.length ? <div className="flex flex-wrap justify-end gap-1.5">{buttons}</div> : null}
        {blocked ? <span className="text-[11px] text-salis-orange-ink">{ceilingText(note)}</span> : null}
      </div>
    )
  }

  const columns: Column<CreditNoteListRow>[] = [
    { header: 'Credit note', cell: (n) => n.code, code: true },
    { header: 'Invoice', cell: (n) => n.invoiceCode ?? n.debitNoteCode, code: true },
    { header: 'Customer', cell: (n) => n.customerName },
    { header: 'Total', cell: (n) => <Money sar={n.totalHalalas / 100} /> },
    { header: 'Refund balance', cell: (n) => <Money sar={n.refundBalanceHalalas / 100} className="font-semibold" /> },
    { header: 'Status', cell: (n) => <StatusPill status={n.status} paymentState={n.paymentState} /> },
    { header: 'Issued', cell: (n) => (n.issuedAt ? <span dir="ltr">{n.issuedAt.slice(0, 10)}</span> : '—') },
    { header: 'Actions', cell: rowActions },
  ]

  const header = isMobile ? (
    <MobilePageHeader icon="Undo2" title={t('Refund Management')} subtitle={t('Credit notes and customer refunds')} />
  ) : (
    <PageHeader icon="Undo2" title={t('Refund Management')} subtitle={t('Credit notes and customer refunds')} />
  )

  if (notes.isError) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState description={notes.error?.message} onRetry={() => void notes.refetch()} />
      </div>
    )
  }

  return (
    <div className={`flex animate-fade-up flex-col motion-reduce:animate-none ${isMobile ? 'gap-4' : 'gap-6'}`}>
      {header}

      {!isLive ? (
        <Alert variant="info" title={liveNote}>
          {t('Credit notes are tax documents issued on the server, and a refund pays money out. This build has no API, so there are none to show.')}
        </Alert>
      ) : null}

      {summary ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
          <KpiCard label={t('Drafts awaiting issue')} value={String(summary.draftCount)} icon="FileText" bg={TONES.orange.bg} fg={TONES.orange.fg} />
          <KpiCard label={t('Issued')} value={String(summary.issuedCount)} icon="Receipt" bg={TONES.blue.bg} fg={TONES.blue.fg} />
          <KpiCard label={t('Refund outstanding')} value={sar(summary.refundOutstandingHalalas)} icon="Wallet" bg={TONES.navy.bg} fg={TONES.navy.fg} mono />
          <KpiCard label={t('Refunded')} value={sar(summary.refundedHalalas)} icon="Banknote" bg={TONES.bright.bg} fg={TONES.bright.fg} mono />
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Search
          value={search}
          onChange={(value) => {
            setSearch(value)
            setPage(1)
          }}
          placeholder={t('Search credit notes')}
          className="min-w-[220px] flex-1"
        />
        <Select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as '' | CreditNoteStatus)
            setPage(1)
          }}
          aria-label={t('Filter by status')}
        >
          <option value="">{t('All statuses')}</option>
          {(Object.keys(STATUS_LABEL) as CreditNoteStatus[]).map((s) => (
            <option key={s} value={s}>
              {t(STATUS_LABEL[s])}
            </option>
          ))}
        </Select>
        {mayEdit ? (
          <Button
            type="button"
            size="sm"
            onClick={() => setDialog({ kind: 'create' })}
            disabled={!isLive}
            title={isLive ? undefined : liveNote}
          >
            <Icon name="Plus" size={14} />
            {t('New credit note')}
          </Button>
        ) : null}
      </div>

      <DataTable
        caption="Credit notes and refunds"
        columns={columns}
        rows={rows}
        rowKey={(n) => idOf(n)}
        loading={isLive && notes.isLoading}
        empty={
          <EmptyState
            icon="Undo2"
            title={t('No credit notes yet')}
            description={
              isLive
                ? t('Credit an issued invoice to start a refund.')
                : t('Credit notes live on the server; this build has none.')
            }
          />
        }
        pagination={
          notes.data && notes.data.page.total > PAGE_SIZE
            ? { page, pageSize: PAGE_SIZE, total: notes.data.page.total, onPageChange: setPage }
            : undefined
        }
        mobileCard={(n) => (
          <>
            <MobileCardHeader title={n.code} trailing={<StatusPill status={n.status} paymentState={n.paymentState} />} />
            <MobileCardRow label={t('Invoice')}>
              <span dir="ltr">{n.invoiceCode ?? n.debitNoteCode}</span>
            </MobileCardRow>
            <MobileCardRow label={t('Customer')}>{n.customerName}</MobileCardRow>
            <MobileCardRow label={t('Refund balance')}>
              <Money sar={n.refundBalanceHalalas / 100} className="font-semibold text-heading" />
            </MobileCardRow>
            {rowActions(n)}
          </>
        )}
      />

      {dialog?.kind === 'create' ? <NewCreditNoteDialog onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === 'issue' || dialog?.kind === 'cancel' ? (
        <DecideDialog kind={dialog.kind} note={dialog.note} onClose={() => setDialog(null)} />
      ) : null}
      {dialog?.kind === 'refund' ? <RefundDialog note={dialog.note} onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === 'journal' ? (
        <Modal
          open
          onClose={() => setDialog(null)}
          title={t('Journal items')}
          icon="BookOpen"
          subject={dialog.note.code}
          description={t('What this credit note posted to the ledger, and the accounts it moved.')}
        >
          <JournalItemsPanel kind="credit-note" documentId={dialog.note._id} />
        </Modal>
      ) : null}
    </div>
  )
}

function StatusPill({ status, paymentState }: { status: CreditNoteStatus; paymentState?: string | null }) {
  const { t } = usePreferences()
  const tone = STATUS_TONE[status] ?? TONES.neutral
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <Badge background={tone.bg} color={tone.fg}>
        {t(STATUS_LABEL[status] ?? status)}
      </Badge>
      <PaymentStateChip state={paymentState} />
    </span>
  )
}

/* ─────────────────────────────────────────────────────────────── dialogs */

function useActionOutcome(onClose: () => void) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [refusal, setRefusal] = useState<string | null>(null)
  return {
    refusal,
    succeeded(title: string, description: string) {
      void client.invalidateQueries({ queryKey: [LIST_KEY] })
      void client.invalidateQueries({ queryKey: queryKeys.all('invoices') })
      toast.show({ title: t(title), description })
      onClose()
    },
    failed(cause: unknown, title: string) {
      const message = actionFailureMessage(cause, t('Something went wrong. Nothing was saved.'))
      if (isRefusal(cause)) {
        setRefusal(message)
        return
      }
      toast.show({ title: t(title), description: message, error: true })
    },
  }
}

function Refusal({ message }: { message: string | null }) {
  const { t } = usePreferences()
  if (!message) return null
  return (
    <Alert variant="warning" title={t('The server refused this action')}>
      {message}
    </Alert>
  )
}

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
        {label}
      </label>
      {children}
    </div>
  )
}

const SELECT_CLASS =
  'h-11 w-full bg-inset px-3.5 font-action text-sm transition-all duration-200 focus:bg-card disabled:cursor-not-allowed disabled:opacity-60'

function NewCreditNoteDialog({ onClose }: { onClose: () => void }) {
  const { t } = usePreferences()
  const outcome = useActionOutcome(onClose)
  const invoices = useCollection('invoices', { pageSize: 200 })
  const [invoiceId, setInvoiceId] = useState('')
  const [reasonCode, setReasonCode] = useState<CreditNoteReasonCode>('cancellation')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const creditable = (invoices.data ?? []).filter((inv) => CREDITABLE.has(String(inv.status)))
  const valid = Boolean(invoiceId) && reason.trim().length > 0

  async function submit() {
    if (!valid) return
    setBusy(true)
    try {
      const note = await refunds.create(invoiceId, { reasonCode, reason: reason.trim() })
      outcome.succeeded('Credit note drafted', String(note.code ?? ''))
    } catch (cause) {
      outcome.failed(cause, 'Could not draft the credit note')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      variant="crud"
      icon="FilePlus"
      title="Credit an invoice"
      description={t('Credits whatever is still creditable on the invoice. Issue it to reverse the revenue; any part already paid becomes a refund.')}
      dismissible={!busy}
      footer={
        <>
          <Button type="button" variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button type="button" size="lg" onClick={() => void submit()} disabled={!valid || busy}>
            {t(busy ? 'Saving...' : 'Draft credit note')}
          </Button>
        </>
      }
    >
      <Refusal message={outcome.refusal} />
      <Field id="cn-invoice" label={t('Invoice')}>
        <Select id="cn-invoice" value={invoiceId} disabled={busy} onChange={(e) => setInvoiceId(e.target.value)} className={SELECT_CLASS}>
          <option value="">{t('Select an issued invoice')}</option>
          {creditable.map((inv) => (
            <option key={inv._id ?? inv.id} value={inv._id ?? inv.id}>
              {inv.id} — {inv.cust} ({moneyText(inv.amount)})
            </option>
          ))}
        </Select>
      </Field>
      <Field id="cn-reason-code" label={t('Reason')}>
        <Select
          id="cn-reason-code"
          value={reasonCode}
          disabled={busy}
          onChange={(e) => setReasonCode(e.target.value as CreditNoteReasonCode)}
          className={SELECT_CLASS}
        >
          {REASONS.map(([code, label]) => (
            <option key={code} value={code}>
              {t(label)}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="cn-reason" label={t('Reason in words')}>
        <Textarea
          id="cn-reason"
          rows={2}
          value={reason}
          disabled={busy}
          onChange={(e) => setReason(e.target.value)}
          placeholder={t('Required on the tax document')}
        />
      </Field>
    </Modal>
  )
}

function DecideDialog({ kind, note, onClose }: { kind: 'issue' | 'cancel'; note: CreditNoteListRow; onClose: () => void }) {
  const { t } = usePreferences()
  const outcome = useActionOutcome(onClose)
  const [busy, setBusy] = useState(false)

  async function submit() {
    setBusy(true)
    try {
      if (kind === 'issue') {
        await refunds.issue(idOf(note))
        outcome.succeeded('Credit note issued', note.code)
      } else {
        await refunds.cancel(idOf(note))
        outcome.succeeded('Credit note cancelled', note.code)
      }
    } catch (cause) {
      outcome.failed(cause, kind === 'issue' ? 'Could not issue the credit note' : 'Could not cancel the credit note')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      variant="lifecycle"
      icon={kind === 'issue' ? 'Receipt' : 'CircleX'}
      title={kind === 'issue' ? 'Issue this credit note' : 'Cancel this draft'}
      meta={<span dir="ltr">{note.code}</span>}
      destructive={kind === 'cancel'}
      dismissible={!busy}
      footer={
        <>
          <Button type="button" variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t('Close')}
          </Button>
          <Button type="button" size="lg" onClick={() => void submit()} disabled={busy}>
            {t(busy ? 'Saving...' : kind === 'issue' ? 'Issue credit note' : 'Cancel draft')}
          </Button>
        </>
      }
    >
      <Refusal message={outcome.refusal} />
      <p className="text-[13px] text-body">
        <span dir="ltr">{note.invoiceCode ?? note.debitNoteCode}</span> · {note.customerName} · <Money sar={note.totalHalalas / 100} className="font-semibold" />
      </p>
      <p className="text-[12px] text-muted">
        {kind === 'issue'
          ? t('Issuing makes it a tax document and reverses the revenue and VAT in the ledger. It is checked against your approval ceiling.')
          : t('A draft moved nothing, so cancelling it touches neither the invoice nor the ledger.')}
      </p>
    </Modal>
  )
}

function RefundDialog({ note, onClose }: { note: CreditNoteListRow; onClose: () => void }) {
  const { t } = usePreferences()
  const outcome = useActionOutcome(onClose)
  /* One key per opening of the dialog, reused by every retry of it. */
  const [key] = useState(() => newIdempotencyKey('refund'))
  const [amount, setAmount] = useState(formatSar(note.refundBalanceHalalas / 100, { bare: true }))
  const [method, setMethod] = useState<string>('Bank transfer')
  const client = useQueryClient()
  /* Offered only where the workshop switched store credit on and the note
   * belongs to a customer record. */
  const mayKeepAsCredit = useCustomerCredit(note.customerId).data?.enabled === true
  const asCredit = method === STORE_CREDIT_METHOD
  const [paidOn, setPaidOn] = useState(today())
  const [reference, setReference] = useState('')
  const [busy, setBusy] = useState(false)

  const parsed = parseSar(amount)
  const amountHalalas = Number.isFinite(parsed) ? Math.round(parsed * 100) : Number.NaN
  const valid = Number.isInteger(amountHalalas) && amountHalalas > 0 && amountHalalas <= note.refundBalanceHalalas

  async function submit() {
    if (!valid) return
    setBusy(true)
    try {
      await refunds.refund(
        idOf(note),
        { amountHalalas, method, paidOn, ...(reference.trim() ? { reference: reference.trim() } : {}) },
        key,
      )
      if (asCredit && note.customerId) void client.invalidateQueries({ queryKey: customerCreditKey(note.customerId) })
      outcome.succeeded(asCredit ? 'Refund kept as store credit' : 'Refund paid', `${note.code} · ${sar(amountHalalas)}`)
    } catch (cause) {
      outcome.failed(cause, 'Could not pay the refund')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      variant="crud"
      icon="Banknote"
      title="Pay a refund"
      meta={<span dir="ltr">{note.code}</span>}
      dismissible={!busy}
      footer={
        <>
          <Button type="button" variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button type="button" size="lg" onClick={() => void submit()} disabled={!valid || busy}>
            {t(busy ? 'Saving...' : asCredit ? 'Keep as credit' : 'Pay refund')}
          </Button>
        </>
      }
    >
      <Refusal message={outcome.refusal} />
      <p className="text-[12px] text-muted">
        {t('Refund balance')}: <Money sar={note.refundBalanceHalalas / 100} className="font-semibold text-heading" />
      </p>
      <Field id="refund-amount" label={t('Amount (SAR)')}>
        <Input id="refund-amount" inputSize="md" inputMode="decimal" dir="ltr" value={amount} invalid={!valid} disabled={busy} onChange={(e) => setAmount(e.target.value)} />
      </Field>
      <Field id="refund-method" label={t('Payment method')}>
        <Select id="refund-method" value={method} disabled={busy} onChange={(e) => setMethod(e.target.value)} className={SELECT_CLASS}>
          {REFUND_METHODS.map((m) => (
            <option key={m} value={m}>
              {t(m)}
            </option>
          ))}
          {mayKeepAsCredit ? <option value={STORE_CREDIT_METHOD}>{t('Store credit')}</option> : null}
        </Select>
      </Field>
      {asCredit ? (
        <p className="m-0 text-[12px] text-muted">
          {t('No money is paid out now. The customer can use it on a later invoice here, or ask for it to be paid out.')}
        </p>
      ) : null}
      <Field id="refund-date" label={t(asCredit ? 'Date' : 'Paid on')}>
        <Input id="refund-date" type="date" inputSize="md" dir="ltr" value={paidOn} disabled={busy} onChange={(e) => setPaidOn(e.target.value)} />
      </Field>
      <Field id="refund-reference" label={t('Reference')}>
        <Input id="refund-reference" inputSize="md" dir="ltr" value={reference} disabled={busy} onChange={(e) => setReference(e.target.value)} />
      </Field>
    </Modal>
  )
}
