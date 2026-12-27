import { useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert } from '@/components/ui/Alert'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { KpiCard, TONES } from '@/components/ui/KpiCard'
import { Modal } from '@/components/ui/Modal'
import { Money, formatSar, parseSar } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { Pagination } from '@/components/ui/Pagination'
import { Search } from '@/components/ui/Search'
import { Select } from '@/components/ui/Select'
import { ErrorState, Loading } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { queryKeys, useCollection, usePagedCollection } from '@/data/useCollection'
import {
  isLive,
  payablesApi,
  type ApAgingBucketKey,
  type PayablesSummary,
  type SupplierBillRow,
  type SupplierBillStatus,
} from '@/data/repository'
import { actionFailureMessage, isRefusal, newIdempotencyKey, payables } from './payables-api'
import { billActions, blockReason, type BillActionBlock } from './supplier-bill-actions'
import { AccountingMenu } from './AccountingMenu'
import { AgingPanel } from './AgingPanel'
import { VendorBillView } from './VendorBillView'
import { PaymentRunSummary, SupplierBillCard, SupplierCreditPanel, isOpenBill } from './supplier-bills-board'
import { defaultInputVat, halalasToInput, zeroVatWarning } from './supplier-bill-vat'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import { bilingualReason } from '@/lib/refusal-text'

/* Design: project/workshop-flow/SupplierBills.dc.html (and .Mobile) — the list
 * is the board's bill cards, payment-run sum and credit-note panel
 * (`supplier-bills-board.tsx`), with the KPI strip and aging beneath them.
 * project/finance-flow/VendorBill.dc.html — the bill form opened from a row
 * (`?bill=<id>`, see `VendorBillView`). */

/** Accounts Payable (BLK-013, Batch 4 pack S).
 *
 *  Was an honest gap state: nothing in the schema recorded a supplier's tax
 *  invoice. It now reads the real `supplierBills` collection (paged, searched
 *  and filtered by the server) and `GET /accounting/payables/summary` — the
 *  KPIs and the aging, computed in SQL over every open bill (§A10: a page
 *  summed in the browser would report a page's worth of payables as the
 *  whole). The figures are BILLS outstanding, not the 2000 ledger balance,
 *  which also carries receipts not yet billed and approved expenses; the
 *  screen says so.
 *
 *  Actions — record, post, pay, void — go through `./payables-api`, and are
 *  enabled from the `authority` the server reports (its ceiling and grants).
 *  The server is the boundary and re-checks every one: the ceiling, segregation
 *  of duties, the duplicate-bill control and the lifecycle. A refusal is shown
 *  in the server's own words.
 *
 *  Demo build (no API): the collection's fixture is empty by design, so the
 *  table shows its empty state, the KPIs and aging are not drawn (there is no
 *  server to compute them), and the actions are disabled with the reason. No
 *  row is invented. */

type StatusFilter = '' | SupplierBillStatus

const STATUSES: readonly SupplierBillStatus[] = ['draft', 'posted', 'partially_paid', 'paid', 'void']

const STATUS_LABEL: Record<SupplierBillStatus, string> = {
  draft: 'Draft',
  posted: 'Posted',
  partially_paid: 'Partially paid',
  paid: 'Paid',
  void: 'Void',
}

const BUCKET_LABEL: Record<ApAgingBucketKey, string> = {
  current: 'Not yet due',
  d1_30: '1–30 days overdue',
  d31_60: '31–60 days overdue',
  d61_90: '61–90 days overdue',
  d90_plus: 'Over 90 days overdue',
}

const PAYMENT_METHODS = ['Bank transfer', 'Cash', 'Cheque', 'Mada', 'Visa', 'Mastercard'] as const

const PAGE_SIZE = 25
const LIST_ROUTE = '/accounts-payable'
const SUMMARY_KEY = ['payables-summary'] as const
/** The aging panel's query (`useAging` in `useFinanceReports`), as a prefix:
 *  it keys on the side and the `asOf` day, and a mutation here invalidates
 *  whatever the panel is currently showing. */
const AGING_KEY = ['finance-report', 'aging'] as const

/** Days past due → bucket, with the boundaries of the contract's
 *  `apAgingBucket` (`packages/contract/src/rules/payables.ts`), which the
 *  server's summary SQL also uses. Transcribed rather than imported because the
 *  app does not depend on `@salis/contract`; `accounts-payable.test.tsx` holds
 *  the two to the same fixtures. */
export function agingBucket(dueDate: string, asOf: string): ApAgingBucketKey {
  const days = Math.round((Date.parse(`${asOf}T00:00:00Z`) - Date.parse(`${dueDate}T00:00:00Z`)) / 86_400_000)
  if (days <= 0) return 'current'
  if (days <= 30) return 'd1_30'
  if (days <= 60) return 'd31_60'
  if (days <= 90) return 'd61_90'
  return 'd90_plus'
}

const isOpen = isOpenBill
const sar = (halalas: number) => formatSar(halalas / 100)
const idOf = (bill: SupplierBillRow) => bill._id ?? bill.code
/* ── a6-defects/minors ──
 * Today on the workshop's calendar (Asia/Riyadh, no daylight saving), the date
 * the server bounds a payment by (`riyadhToday` in routes/payables.ts). A UTC
 * date would be yesterday between midnight and 03:00 in Riyadh, and the pay
 * form would then refuse a bill dated today that the server accepts. */
const today = (now: Date = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)

/** Why a paid-on date would be refused, or null. Transcribes the contract's
 *  `checkBillPaidOn` (`packages/contract/src/rules/payables.ts`): the bill date
 *  and today are both allowed, before or after is not. The returned sentence is
 *  an English key for `t()`. `accounts-payable.test.tsx` holds the two to the
 *  same cases; the server re-checks regardless. */
export function paidOnProblem(paidOn: string, billDate: string, asOf: string): string | null {
  if (!paidOn) return 'Choose the date the payment was made.'
  if (paidOn < billDate) return 'A payment cannot be dated before the bill date.'
  if (paidOn > asOf) return 'A payment cannot be dated in the future.'
  return null
}
/* ── end ── */

type Dialog =
  | { kind: 'create' }
  | { kind: 'post'; bill: SupplierBillRow }
  | { kind: 'pay'; bill: SupplierBillRow }
  | { kind: 'void'; bill: SupplierBillRow }

export function AccountsPayable() {
  const { t } = usePreferences()
  /* On a phone the shell's navy app bar is the only header, and it names
   * the page as the board's mobile canvas does; without this it fell back
   * to the wordmark or the nav section's label. */
  useMobileAppBar({ title: t('Accounts Payable') })
  /* Action-level RBAC (S3-3): the matrix's half of the check, beside the
   * server-reported authority. Recording a bill is `accounting:c`; posting,
   * paying and voiding each have the server's own gate (`billActions`). A
   * control the role lacks is hidden, not disabled; what the server would
   * refuse on this one bill is disabled, with the reason. Both halves must
   * hold. */
  const { can } = useSession()
  const mayCreate = can('accounting', 'c')
  const isMobile = useIsMobile()
  /* A card opens the bill itself — its invoice lines, the journal items it
   * posted and the order behind it. The bill's own code is the link, because
   * that is what the list shows and what a bookkeeper reads. */
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set())
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>('')
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [params] = useSearchParams()
  const billRef = params.get('bill')

  const query = {
    page,
    pageSize: PAGE_SIZE,
    sort: 'dueDate:asc',
    ...(search.trim() ? { q: search.trim() } : {}),
    ...(status ? { filter: { status } } : {}),
  }
  const bills = usePagedCollection('supplierBills', query, { keepPrevious: true })
  const summary = useQuery({
    queryKey: SUMMARY_KEY,
    queryFn: () => payablesApi!.summary(),
    enabled: isLive && Boolean(payablesApi),
    retry: false,
  })

  const rows = (bills.data?.rows ?? []) as readonly SupplierBillRow[]
  const authority = summary.data?.authority
  const ceiling = authority?.ceilingHalalas ?? null
  const asOf = summary.data?.asOf
  const liveNote = t("Recording a bill needs the workshop's server, which this build is not connected to.")

  const ceilingNote = ceiling === null ? '' : `${t('Above your approval ceiling of')} ${sar(ceiling)} — ${t('escalate')}`

  function rowActions(bill: SupplierBillRow, overBilled: boolean): ReactNode {
    if (!isLive || !authority) return null
    const actions = billActions({ bill, can, authority, overBilled })
    const reason = (block: BillActionBlock | null, role: string) => blockReason(block, { t, role, ceilingNote })
    const buttons: ReactNode[] = []
    if (actions.post) {
      buttons.push(
        <Button
          key="post"
          size="sm"
          type="button"
          onClick={() => setDialog({ kind: 'post', bill })}
          disabled={actions.post.block !== null}
          title={reason(actions.post.block, 'Your role cannot post bills')}
          aria-label={`${t('Post')} ${bill.code}`}
        >
          {t('Post')}
        </Button>,
      )
    }
    if (actions.pay) {
      buttons.push(
        <Button
          key="pay"
          size="sm"
          type="button"
          onClick={() => setDialog({ kind: 'pay', bill })}
          disabled={actions.pay.block !== null}
          title={reason(actions.pay.block, 'Your role cannot pay bills')}
          aria-label={`${t('Record payment')} ${bill.code}`}
        >
          {t('Record payment')}
        </Button>,
      )
    }
    if (actions.void) {
      buttons.push(
        <Button
          key="void"
          size="sm"
          type="button"
          variant="outline"
          onClick={() => setDialog({ kind: 'void', bill })}
          disabled={actions.void.block !== null}
          title={reason(actions.void.block, 'Your role cannot void this bill')}
          aria-label={`${t('Void')} ${bill.code}`}
        >
          {t('Void')}
        </Button>,
      )
    }
    if (!buttons.length) return null
    return (
      <div className="flex flex-col items-end gap-1.5">
        <div className="flex flex-wrap justify-end gap-1.5">{buttons}</div>
        {/* Said in words, not only in a tooltip a phone never shows. */}
        {actions.post?.block === 'authored' ? (
          <p className="m-0 text-end text-xs text-muted">{reason('authored', '')}</p>
        ) : null}
      </div>
    )
  }

  const header = isMobile ? (
    <MobilePageHeader icon="ArrowUpRight" title={t('Accounts Payable')} subtitle={t('Accounting')} />
  ) : (
    <PageHeader icon="ArrowUpRight" title={t('Accounts Payable')} subtitle={t('Accounting')} />
  )

  const dialogs = (
    <>
      {dialog?.kind === 'create' ? <NewBillDialog onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === 'post' ? <PostDialog bill={dialog.bill} onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === 'pay' ? (
        <PayDialog bill={dialog.bill} ceiling={ceiling} onClose={() => setDialog(null)} />
      ) : null}
      {dialog?.kind === 'void' ? <VoidDialog bill={dialog.bill} onClose={() => setDialog(null)} /> : null}
    </>
  )

  if (billRef) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <AccountingMenu active="vendors" />
        <VendorBillView
          billRef={billRef}
          summary={summary.data}
          summaryError={summary.error}
          onRetrySummary={() => void summary.refetch()}
          listHref={LIST_ROUTE}
          actions={{
            onPost: (bill) => setDialog({ kind: 'post', bill }),
            onPay: (bill) => setDialog({ kind: 'pay', bill }),
            onVoid: (bill) => setDialog({ kind: 'void', bill }),
          }}
        />
        {dialogs}
      </div>
    )
  }

  if (bills.isError) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <AccountingMenu active="vendors" />
        {header}
        <ErrorState description={bills.error?.message} onRetry={() => void bills.refetch()} />
      </div>
    )
  }

  const canCreate = isLive && Boolean(authority?.canCreate)

  return (
    <div className={`flex animate-fade-up flex-col motion-reduce:animate-none ${isMobile ? 'gap-4' : 'gap-6'}`}>
      <AccountingMenu active="vendors" />
      {header}

      <div className="flex flex-wrap items-start gap-6">
        <section aria-label={t('Bills due')} className="flex min-w-0 flex-[999_1_460px] flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Search
              value={search}
              onChange={(value) => {
                setSearch(value)
                setPage(1)
              }}
              placeholder={t('Search bills')}
              className="min-w-[220px] flex-1"
            />
            <Select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as StatusFilter)
                setPage(1)
              }}
              aria-label={t('Filter by status')}
            >
              <option value="">{t('All statuses')}</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {t(STATUS_LABEL[s])}
                </option>
              ))}
            </Select>
            {mayCreate ? (
              <Button
                type="button"
                size="sm"
                onClick={() => setDialog({ kind: 'create' })}
                disabled={!canCreate}
                title={
                  canCreate
                    ? undefined
                    : !isLive
                      ? liveNote
                      : authority
                        ? t('Your role cannot record bills')
                        : t(summary.isError ? 'What you can do here could not be checked. Try again.' : 'Checking what you can do here...')
                }
              >
                <Icon name="Plus" size={14} />
                {t('New bill')}
              </Button>
            ) : null}
          </div>

          {/* True of every open bill alike, so it is said once, not per card. */}
          {rows.some((bill) => billActions({ bill, can, authority }).pay?.block === 'impersonating') ? (
            <Alert variant="info">{blockReason('impersonating', { t, role: '', ceilingNote })}</Alert>
          ) : null}

          {/* SupplierBills.dc.html's first region is «Bills due». Without the
              server it keeps that heading and says, in user words, that the
              bills are not available — not a banner naming the API. */}
          {!isLive ? (
            <NotAvailable
              title="Bills due"
              reason="Supplier bills are recorded, posted and paid on the workshop's server, which this build is not connected to."
            />
          ) : bills.isLoading ? (
            <Loading label={t('Loading bills...')} />
          ) : rows.length === 0 ? (
            <Card padded>
              <EmptyState
                icon="ArrowUpRight"
                title={t('No supplier bills yet')}
                description={
                  isLive
                    ? t('Record a supplier’s tax invoice to start tracking what is owed.')
                    : t('Supplier bills live on the server; this build has none.')
                }
              />
            </Card>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-3 p-0" aria-label={t('Supplier bills')}>
              {rows.map((bill) => (
                <SupplierBillCard
                  key={idOf(bill)}
                  bill={bill}
                  asOf={asOf ?? null}
                  selected={picked.has(idOf(bill))}
                  onToggle={(b, on) =>
                    setPicked((prev) => {
                      const next = new Set(prev)
                      if (on) next.add(idOf(b))
                      else next.delete(idOf(b))
                      return next
                    })
                  }
                  codeHref={`${LIST_ROUTE}?bill=${encodeURIComponent(idOf(bill))}`}
                  openHref={`/supplier-bill-detail?id=${encodeURIComponent(bill.code)}`}
                  ceiling={ceiling}
                  ageLabel={asOf && isOpen(bill) ? t(BUCKET_LABEL[agingBucket(bill.dueDate, asOf)]) : null}
                  actions={(overBilled) => rowActions(bill, overBilled)}
                />
              ))}
            </ul>
          )}
          {bills.data && bills.data.page.total > PAGE_SIZE ? (
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={bills.data.page.total}
              totalIsLowerBound={bills.data.page.totalIsLowerBound}
              onPageChange={setPage}
            />
          ) : null}
        </section>

        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
          <PaymentRunSummary bills={rows.filter((b) => isOpen(b) && picked.has(idOf(b)))} />
          <SupplierCreditPanel />
        </div>
      </div>

      {summary.data ? <SummaryPanel summary={summary.data} /> : null}
      {isLive && summary.isError ? (
        <ErrorState description={summary.error?.message} onRetry={() => void summary.refetch()} />
      ) : null}
      {/* The same five buckets the strip above prints, split by supplier
          (finance F2-09) — so `buckets={false}`: both come from one SQL CASE,
          and printing the strip twice would only invite the reader to check
          whether the two agree. */}
      {isLive ? <AgingPanel side="payable" buckets={false} /> : null}

      {dialogs}
    </div>
  )
}

function SummaryPanel({ summary }: { summary: PayablesSummary }) {
  const { t } = usePreferences()
  const kpis = [
    { label: t('Bills outstanding'), value: sar(summary.outstandingHalalas), icon: 'Wallet', tone: TONES.blue, mono: true },
    { label: t('Overdue'), value: sar(summary.overdueHalalas), icon: 'AlertTriangle', tone: TONES.orange, mono: true },
    { label: t('Due in the next 7 days'), value: sar(summary.dueNext7DaysHalalas), icon: 'Calendar', tone: TONES.navy, mono: true },
    { label: t('Open bills'), value: String(summary.openCount), icon: 'FileText', tone: TONES.bright, mono: false },
  ]
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {kpis.map((k) => (
          <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg={k.tone.bg} fg={k.tone.fg} mono={k.mono} />
        ))}
      </div>
      <Card className="rounded-xl p-4">
        <p className="text-xs font-semibold text-heading">
          {t('Aging of open bills')} <span className="font-normal text-muted" dir="ltr">({summary.asOf})</span>
        </p>
        <ul className="m-0 mt-3 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-3 md:grid-cols-5">
          {summary.buckets.map((b) => (
            <li key={b.bucket} className="rounded-lg bg-inset p-3">
              <p className="text-[11px] font-medium text-muted">{t(BUCKET_LABEL[b.bucket])}</p>
              <p className="mt-1 font-mono text-sm font-bold text-heading" dir="ltr">
                {sar(b.balanceHalalas)}
              </p>
              <p className="text-[11px] text-muted">
                {b.count} {t('bills')}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[11px] text-muted">
          {t('These are bills outstanding, not the accounts-payable ledger balance, which also holds goods received but not yet billed.')}
        </p>
      </Card>
    </div>
  )
}

/* ─────────────────────────────────────────────────────────────── dialogs */

/** What every action dialog does with its outcome: on success, refresh the
 *  list and the summary and say so; on a refusal, keep the dialog open and show
 *  the server's sentence inline; on anything else, a toast. */
function useActionOutcome(onClose: () => void) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [refusal, setRefusal] = useState<string | null>(null)
  return {
    refusal,
    succeeded(title: string, description: string) {
      void client.invalidateQueries({ queryKey: queryKeys.all('supplierBills') })
      void client.invalidateQueries({ queryKey: SUMMARY_KEY })
      /* And the supplier aging panel on this same screen, which is its own
       * query: posting, paying or voiding a bill changes which bucket its
       * balance sits in, and `App.tsx` neither polls nor refetches on focus,
       * so without this a bill that was just paid in full keeps showing as
       * outstanding in the breakdown underneath while the summary strip and
       * the list above it both update. A key prefix, so both sides' panels
       * and any `asOf` are reached. */
      void client.invalidateQueries({ queryKey: AGING_KEY })
      toast.show({ title: t(title), description })
      onClose()
    },
    failed(cause: unknown, title: string) {
      const message = bilingualReason(cause, rtl) ?? actionFailureMessage(cause, t('Something went wrong. Nothing was saved.'))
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

function toHalalas(value: string): number {
  const parsed = parseSar(value)
  return Number.isFinite(parsed) ? Math.round(parsed * 100) : Number.NaN
}

function NewBillDialog({ onClose }: { onClose: () => void }) {
  const { t } = usePreferences()
  const outcome = useActionOutcome(onClose)
  /* One key per opening of the dialog, reused by every retry of it. */
  const [key] = useState(() => newIdempotencyKey('bill'))
  const suppliers = useCollection('suppliers', { pageSize: 200, sort: 'name:asc' })
  const accounts = useCollection('chartOfAccounts', { pageSize: 200 })

  const [supplierId, setSupplierId] = useState('')
  const [number, setNumber] = useState('')
  const [billDate, setBillDate] = useState(today())
  const [dueDate, setDueDate] = useState(today())
  const [net, setNet] = useState('')
  /* What the user typed into the VAT field, and whether they have. Until
   * they have, the field offers the default (RAC9) and follows the net, the
   * VAT number and the linked order; once they have, theirs is the figure. */
  const [vat, setVat] = useState('')
  const [vatTyped, setVatTyped] = useState(false)
  const [vatNumber, setVatNumber] = useState('')
  const [purchaseOrderId, setPurchaseOrderId] = useState('')
  const [account, setAccount] = useState('6000')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)

  const orders = useCollection(
    'purchaseOrders',
    { pageSize: 200, filter: { supplierId } },
    { enabled: Boolean(supplierId) },
  )
  const receivedOrders = (orders.data ?? []).filter((o) => ['receiving', 'received', 'closed'].includes(o.status))
  const expenseAccounts = useMemo(() => {
    const list = (accounts.data ?? []).filter((a) => a.type === 'Expense')
    return list.some((a) => a.code === '6000') ? list : [{ code: '6000', name: 'Operating Expenses' }, ...list]
  }, [accounts.data])

  const netHalalas = net.trim() ? toHalalas(net) : 0
  const linkedOrder = receivedOrders.find((o) => o._id === purchaseOrderId)
  const vatFigures = {
    netHalalas,
    vatNumber: vatNumber.trim(),
    order: linkedOrder ? { subtotalHalalas: linkedOrder.subtotalHalalas, taxHalalas: linkedOrder.taxHalalas } : null,
  }
  const vatDefault = defaultInputVat(vatFigures)
  const vatHalalas = vatTyped ? (vat.trim() ? toHalalas(vat) : 0) : vatDefault.halalas
  const vatWarning = zeroVatWarning({ ...vatFigures, vatHalalas })
  const needsVatNumber = vatHalalas > 0 && !/^3\d{13}3$/.test(vatNumber.trim())
  const valid =
    Boolean(supplierId) &&
    number.trim().length > 0 &&
    Boolean(billDate) &&
    Boolean(dueDate) &&
    dueDate >= billDate &&
    Number.isInteger(netHalalas) &&
    Number.isInteger(vatHalalas) &&
    netHalalas >= 0 &&
    vatHalalas >= 0 &&
    netHalalas + vatHalalas > 0 &&
    !needsVatNumber

  async function submit() {
    if (!valid) return
    setBusy(true)
    try {
      const row = await payables.create(
        {
          supplierId,
          supplierBillNumber: number.trim(),
          billDate,
          dueDate,
          netHalalas,
          vatHalalas,
          ...(vatNumber.trim() ? { supplierVatNumber: vatNumber.trim() } : {}),
          ...(purchaseOrderId ? { purchaseOrderId } : {}),
          expenseAccountCode: account,
          ...(notes.trim() ? { notes: notes.trim() } : {}),
        },
        key,
      )
      outcome.succeeded('Bill recorded', row.code)
    } catch (cause) {
      outcome.failed(cause, 'Could not record the bill')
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
      title="Record a supplier bill"
      dismissible={!busy}
      footer={
        <>
          <Button type="button" variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button type="button" size="lg" onClick={() => void submit()} disabled={!valid || busy}>
            {t(busy ? 'Saving...' : 'Record bill')}
          </Button>
        </>
      }
    >
      <Refusal message={outcome.refusal} />
      <Field id="bill-supplier" label={t('Supplier')}>
        <Select
          id="bill-supplier"
          value={supplierId}
          disabled={busy}
          onChange={(e) => {
            setSupplierId(e.target.value)
            setPurchaseOrderId('')
          }}
          className={SELECT_CLASS}
        >
          <option value="">{t('Select a supplier')}</option>
          {(suppliers.data ?? []).map((s) => (
            <option key={s._id ?? s.code} value={s._id ?? ''}>
              {s.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="bill-number" label={t('Supplier bill no.')}>
        <Input id="bill-number" inputSize="md" dir="ltr" value={number} disabled={busy} onChange={(e) => setNumber(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field id="bill-date" label={t('Bill date')}>
          <Input id="bill-date" type="date" inputSize="md" dir="ltr" value={billDate} disabled={busy} onChange={(e) => setBillDate(e.target.value)} />
        </Field>
        <Field id="bill-due" label={t('Due date')}>
          <Input
            id="bill-due"
            type="date"
            inputSize="md"
            dir="ltr"
            value={dueDate}
            invalid={dueDate < billDate}
            disabled={busy}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field id="bill-net" label={t('Net (SAR)')}>
          <Input id="bill-net" inputSize="md" inputMode="decimal" dir="ltr" value={net} placeholder="0.00" disabled={busy} onChange={(e) => setNet(e.target.value)} />
        </Field>
        <Field id="bill-vat" label={t('VAT (SAR)')}>
          <Input
            id="bill-vat"
            inputSize="md"
            inputMode="decimal"
            dir="ltr"
            value={vatTyped ? vat : halalasToInput(vatDefault.halalas)}
            placeholder="0.00"
            disabled={busy}
            onChange={(e) => {
              setVatTyped(true)
              setVat(e.target.value)
            }}
          />
          {!vatTyped && vatDefault.basis === 'purchase order' ? (
            <span className="text-[11px] text-muted">{t('Carried from the purchase order’s VAT. Confirm it against the supplier’s tax invoice.')}</span>
          ) : null}
          {!vatTyped && vatDefault.basis === 'standard rate' ? (
            <span className="text-[11px] text-muted">{t('The standard 15% of the net. Confirm it against the supplier’s tax invoice.')}</span>
          ) : null}
        </Field>
      </div>
      {/* A bill with a net and no VAT claims nothing back. Right for an
          exempt supply, wrong for most — so it is said, with the likelier
          cause, and never blocked: the tax invoice in hand has the last word. */}
      {vatWarning ? (
        <div
          role="status"
          className="flex items-start gap-2 rounded border border-salis-orange/30 bg-salis-orange/[.06] px-3 py-2 text-[12px] text-body"
        >
          <Icon name="AlertTriangle" size={15} className="flex-shrink-0 text-salis-orange-ink" />
          <div className="min-w-0">
            <p className="m-0 font-semibold">{t('Input VAT is zero: nothing on this bill will be claimed back.')}</p>
            <p className="m-0 mt-0.5 text-muted">
              {vatWarning === 'no vat number'
                ? t('The supplier’s VAT number is missing, so the standard 15% was not filled in. Add it if the tax invoice carries VAT — input tax is claimable only against a valid tax invoice.')
                : t('The bill carries no VAT. Leave it at zero only if the supplier’s tax invoice charges none.')}
            </p>
          </div>
        </div>
      ) : null}
      <Field id="bill-vat-number" label={t('Supplier VAT number')}>
        <Input
          id="bill-vat-number"
          inputSize="md"
          dir="ltr"
          value={vatNumber}
          invalid={needsVatNumber}
          disabled={busy}
          onChange={(e) => setVatNumber(e.target.value)}
        />
        {needsVatNumber ? (
          <span className="text-[11px] text-salis-orange-ink">
            {t('A bill that carries VAT needs the supplier’s 15-digit VAT number.')}
          </span>
        ) : null}
      </Field>
      <Field id="bill-po" label={t('Purchase order (optional)')}>
        <Select
          id="bill-po"
          value={purchaseOrderId}
          disabled={busy || !supplierId}
          onChange={(e) => setPurchaseOrderId(e.target.value)}
          className={SELECT_CLASS}
        >
          <option value="">{t('No purchase order')}</option>
          {receivedOrders.map((o) => (
            <option key={o._id ?? o.code} value={o._id ?? ''}>
              {o.code} — {o.amount}
            </option>
          ))}
        </Select>
        <span className="text-[11px] text-muted">
          {t('Linking the order clears the goods already received into payables, so they are not counted twice.')}
        </span>
      </Field>
      <Field id="bill-account" label={t('Expense account')}>
        <Select id="bill-account" value={account} disabled={busy} onChange={(e) => setAccount(e.target.value)} className={SELECT_CLASS}>
          {expenseAccounts.map((a) => (
            <option key={a.code} value={a.code}>
              {a.code} — {a.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="bill-notes" label={t('Notes')}>
        <Textarea id="bill-notes" rows={2} value={notes} disabled={busy} onChange={(e) => setNotes(e.target.value)} />
      </Field>
    </Modal>
  )
}

function PostDialog({ bill, onClose }: { bill: SupplierBillRow; onClose: () => void }) {
  const { t } = usePreferences()
  const outcome = useActionOutcome(onClose)
  const [busy, setBusy] = useState(false)

  async function submit() {
    setBusy(true)
    try {
      const row = await payables.post(idOf(bill))
      outcome.succeeded('Bill posted', row.code)
    } catch (cause) {
      outcome.failed(cause, 'Could not post the bill')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      variant="lifecycle"
      icon="BookOpen"
      title="Post this bill to the ledger"
      meta={<span dir="ltr">{bill.code}</span>}
      dismissible={!busy}
      footer={
        <>
          <Button type="button" variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button type="button" size="lg" onClick={() => void submit()} disabled={busy}>
            {t(busy ? 'Saving...' : 'Post bill')}
          </Button>
        </>
      }
    >
      <Refusal message={outcome.refusal} />
      <p className="text-[13px] text-body">
        {bill.supplier} · <span dir="ltr">{bill.supplierBillNumber}</span> · <Money sar={bill.grossHalalas / 100} className="font-semibold" />
      </p>
      <p className="text-[12px] text-muted">
        {t('Posting records the expense and the input VAT against accounts payable. It is checked against your approval ceiling, and whoever recorded or edited the bill cannot post it.')}
      </p>
    </Modal>
  )
}

function PayDialog({ bill, ceiling, onClose }: { bill: SupplierBillRow; ceiling: number | null; onClose: () => void }) {
  const { t } = usePreferences()
  const outcome = useActionOutcome(onClose)
  const [key] = useState(() => newIdempotencyKey('bill-pay'))
  const [amount, setAmount] = useState(formatSar(bill.balanceHalalas / 100, { bare: true }))
  const [method, setMethod] = useState<string>('Bank transfer')
  const [paidOn, setPaidOn] = useState(today())
  const [reference, setReference] = useState('')
  const [busy, setBusy] = useState(false)

  const amountHalalas = toHalalas(amount)
  const amountValid = Number.isInteger(amountHalalas) && amountHalalas > 0 && amountHalalas <= bill.balanceHalalas
  /* ── a6-defects/minors: paid on, between the bill date and today ── */
  const maxPaidOn = today()
  const dateProblem = paidOnProblem(paidOn, bill.billDate, maxPaidOn)
  const valid = amountValid && dateProblem === null
  /* ── end ── */
  const cumulative = bill.paidHalalas + (valid ? amountHalalas : 0)
  const aboveCeiling = ceiling !== null && cumulative > ceiling

  async function submit() {
    if (!valid) return
    setBusy(true)
    try {
      const result = await payables.pay(
        idOf(bill),
        {
          amountHalalas,
          method,
          paidOn,
          ...(reference.trim() ? { reference: reference.trim() } : {}),
        },
        key,
      )
      outcome.succeeded('Payment recorded', `${result.bill.code} · ${result.payment.amount}`)
    } catch (cause) {
      outcome.failed(cause, 'Could not record the payment')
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
      title="Record a payment"
      meta={<span dir="ltr">{bill.code}</span>}
      dismissible={!busy}
      footer={
        <>
          <Button type="button" variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button type="button" size="lg" onClick={() => void submit()} disabled={!valid || busy}>
            {t(busy ? 'Saving...' : 'Record payment')}
          </Button>
        </>
      }
    >
      <Refusal message={outcome.refusal} />
      <p className="text-[12px] text-muted">
        {t('Balance')}: <Money sar={bill.balanceHalalas / 100} className="font-semibold text-heading" />
      </p>
      {aboveCeiling && ceiling !== null ? (
        <Alert variant="warning">
          {`${t('Above your approval ceiling of')} ${sar(ceiling)} — ${t('escalate')}`}
        </Alert>
      ) : null}
      <Field id="pay-amount" label={t('Amount (SAR)')}>
        <Input id="pay-amount" inputSize="md" inputMode="decimal" dir="ltr" value={amount} invalid={!amountValid} disabled={busy} onChange={(e) => setAmount(e.target.value)} />
      </Field>
      <Field id="pay-method" label={t('Payment method')}>
        <Select id="pay-method" value={method} disabled={busy} onChange={(e) => setMethod(e.target.value)} className={SELECT_CLASS}>
          {PAYMENT_METHODS.map((m) => (
            <option key={m} value={m}>
              {t(m)}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="pay-date" label={t('Paid on')}>
        <Input
          id="pay-date"
          type="date"
          inputSize="md"
          dir="ltr"
          value={paidOn}
          min={bill.billDate}
          max={maxPaidOn}
          invalid={dateProblem !== null}
          aria-describedby={dateProblem ? 'pay-date-error' : undefined}
          disabled={busy}
          onChange={(e) => setPaidOn(e.target.value)}
        />
        {dateProblem ? (
          <p id="pay-date-error" role="alert" className="text-[11px] text-salis-orange">
            {t(dateProblem)}{' '}
            <span dir="ltr">
              ({bill.billDate} – {maxPaidOn})
            </span>
          </p>
        ) : null}
      </Field>
      <Field id="pay-reference" label={t('Reference')}>
        <Input id="pay-reference" inputSize="md" dir="ltr" value={reference} disabled={busy} onChange={(e) => setReference(e.target.value)} />
      </Field>
    </Modal>
  )
}

function VoidDialog({ bill, onClose }: { bill: SupplierBillRow; onClose: () => void }) {
  const { t } = usePreferences()
  const outcome = useActionOutcome(onClose)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit() {
    if (!reason.trim()) return
    setBusy(true)
    try {
      const row = await payables.void(idOf(bill), reason.trim())
      outcome.succeeded('Bill voided', row.code)
    } catch (cause) {
      outcome.failed(cause, 'Could not void the bill')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      variant="lifecycle"
      icon="CircleX"
      title="Void this bill"
      meta={<span dir="ltr">{bill.code}</span>}
      destructive
      dismissible={!busy}
      footer={
        <>
          <Button type="button" variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button type="button" size="lg" onClick={() => void submit()} disabled={!reason.trim() || busy}>
            {t(busy ? 'Saving...' : 'Void bill')}
          </Button>
        </>
      }
    >
      <Refusal message={outcome.refusal} />
      <p className="text-[12px] text-muted">
        {bill.status === 'posted'
          ? t('A posted bill is reversed in the ledger with the exact mirror of its posting.')
          : t('A draft has not been posted, so voiding it moves nothing in the ledger.')}
      </p>
      <Field id="void-reason" label={t('Reason')}>
        <Textarea id="void-reason" rows={2} value={reason} disabled={busy} onChange={(e) => setReason(e.target.value)} placeholder={t('Required to void')} />
      </Field>
    </Modal>
  )
}
