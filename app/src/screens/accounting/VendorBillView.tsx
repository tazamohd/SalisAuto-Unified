import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Alert } from '@/components/ui/Alert'
import { BackLink } from '@/components/ui/BackLink'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Money } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { ErrorState, Loading } from '@/components/ui/States'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { WorkflowStepper } from '@/components/ui/WorkflowStepper'
import { cn } from '@/lib/cn'
import { formatDualDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, useRecord } from '@/data/useCollection'
import { billActions, blockReason, type BillActionBlock } from './supplier-bill-actions'
import {
  isLive,
  procurement,
  type PayablesSummary,
  type PurchaseOrderLineRow,
  type SupplierBillRow,
  type SupplierBillStatus,
} from '@/data/repository'

/** Design: project/finance-flow/VendorBill.dc.html
 *
 *  One supplier bill as an Odoo-style form: breadcrumb, title and mono number,
 *  the purchase-to-pay rail, the key/value header, the order-against-receipt
 *  match, the entry the posting makes, and the totals. Every figure is the
 *  server's: the bill from `GET /accounting/supplier-bills/:id`, the order's
 *  lines from `GET /procurement/purchase-orders/:id/lines`, and the other
 *  bills on the same order from the `supplierBills` collection filtered by
 *  `purchaseOrderId`.
 *
 *  What the board draws and this does not, and why:
 *
 *  - **Billed quantity and bill price per line.** A supplier bill has no lines
 *    — it records one net and one VAT figure (`supplier_bills`). The match is
 *    therefore ordered against received per line, and the bill's net against
 *    the value received at the header, which is exactly the comparison the
 *    post route enforces.
 *  - **Request approval.** No approval request exists for supplier bills (the
 *    unified queue in `routes/approvals.ts` does not carry them). A bill above
 *    the caller's ceiling says so and asks them to escalate, as the list does.
 *  - **Payment terms.** Bills carry a due date, not a terms code.
 *
 *  Post is disabled only for what the server would refuse: the role, the
 *  ceiling, a bill the caller recorded or edited, and a net above the received value not yet billed. A partial
 *  receipt on a line is shown in orange but does not block posting — the
 *  server's rule is on value, so a bill for exactly what has arrived posts. */

/** The accounts the post route writes against (`ACCOUNT` in
 *  `server/src/accounting/posting.ts`). Transcribed because the app does not
 *  depend on the server; only the expense account varies per bill. */
const INPUT_VAT_ACCOUNT = '1400'
const ACCOUNTS_PAYABLE_ACCOUNT = '2000'

const STATUS_LABEL: Record<SupplierBillStatus, string> = {
  draft: 'Draft',
  posted: 'Posted',
  partially_paid: 'Partially paid',
  paid: 'Paid',
  void: 'Void',
}

const STATUS_CHIP_TONE: Record<SupplierBillStatus, StatusTone> = {
  draft: 'neutral',
  posted: 'progress',
  partially_paid: 'attention',
  paid: 'done',
  void: 'neutral',
}

const LINKED_STAGES = ['Purchase order', 'Received', 'Three-way match', 'Posted', 'Paid'] as const
const DIRECT_STAGES = ['Draft', 'Posted', 'Paid'] as const

/** The rail position for a bill. Posted and partially paid bills sit on
 *  Posted; only a paid bill reaches Paid (the rail has no "every step done"
 *  state, so Paid is drawn as its current step). */
export function railCurrent(bill: Pick<SupplierBillRow, 'status'>, linked: boolean, fullyReceived: boolean): string {
  if (bill.status === 'draft') {
    if (!linked) return 'Draft'
    return fullyReceived ? 'Three-way match' : 'Received'
  }
  return bill.status === 'paid' ? 'Paid' : 'Posted'
}

const sarText = (halalas: number) => (halalas / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export interface VendorBillActions {
  onPost: (bill: SupplierBillRow) => void
  onPay: (bill: SupplierBillRow) => void
  onVoid: (bill: SupplierBillRow) => void
}

export function VendorBillView({
  billRef,
  summary,
  summaryError,
  onRetrySummary,
  listHref,
  actions,
}: {
  billRef: string
  summary: PayablesSummary | undefined
  /** Why the summary, and the caller's standing with it, could not be read. */
  summaryError: Error | null
  onRetrySummary: () => void
  listHref: string
  actions: VendorBillActions
}) {
  const { t } = usePreferences()
  const bill = useRecord('supplierBills', billRef)

  const back = <BackLink to={listHref} label="Back to supplier bills" />

  if (bill.isLoading) return <Loading label={t('Loading bill...')} />
  if (bill.isError) {
    return (
      <div className="flex flex-col gap-4">
        {back}
        <ErrorState description={bill.error?.message} onRetry={() => bill.refetch()} />
      </div>
    )
  }
  if (!bill.data) {
    return (
      <div className="flex flex-col gap-4">
        {back}
        <Alert variant="info" title={t('Bill not found')}>
          {t('This bill does not exist or is not in your scope.')}
        </Alert>
      </div>
    )
  }
  return (
    <BillForm
      bill={bill.data as SupplierBillRow}
      summary={summary}
      summaryError={summaryError}
      onRetrySummary={onRetrySummary}
      listHref={listHref}
      actions={actions}
    />
  )
}

/** The purchase-order match of one bill, derived and never stored.
 *
 *  The order's lines (`GET /procurement/purchase-orders/:id/lines`) give what
 *  was received; the other bills on the same order give what is already
 *  claimed. The bill's net is then compared with the received value not yet
 *  billed, which is the comparison the post route enforces. The bill form and
 *  the supplier-bills board both read the match through this one hook, so the
 *  list can never say "matched" about a bill the form would call a difference. */
export function useBillMatch(bill: SupplierBillRow) {
  const { can } = useSession()
  const mayReadOrders = can('procurement', 'v')
  const linked = Boolean(bill.purchaseOrderId)
  const lines = useQuery({
    queryKey: ['purchaseOrders', 'lines', bill.purchaseOrderId],
    queryFn: async () => (await procurement!.purchaseOrderLines(bill.purchaseOrderId as string)).rows,
    enabled: linked && mayReadOrders && isLive && Boolean(procurement),
    retry: false,
  })
  /* The other bills on the same order: their cleared accruals are what this
   * bill cannot claim again (the post route's `claimedByOthers`). One order
   * rarely carries more than a handful; if it ever exceeds the page ceiling,
   * the sum is not drawn rather than drawn from a page. */
  const siblings = useCollection(
    'supplierBills',
    { pageSize: 200, filter: { purchaseOrderId: bill.purchaseOrderId ?? '' } },
    { enabled: linked },
  )

  const orderLines = lines.data ?? []
  const receivedValue = orderLines.reduce((sum, l) => sum + l.receivedQty * l.unitPriceHalalas, 0)
  const fullyReceived = orderLines.length > 0 && orderLines.every((l) => l.receivedQty >= l.qty)
  const siblingRows = (siblings.data ?? []) as readonly SupplierBillRow[]
  const claimedByOthers = siblingRows
    .filter((b) => b.id !== bill.id && (b.status === 'posted' || b.status === 'partially_paid' || b.status === 'paid'))
    .reduce((sum, b) => sum + b.accrualClearedHalalas, 0)
  const matchKnown = linked && lines.isSuccess && siblings.isSuccess && siblingRows.length < 200
  const available = receivedValue - claimedByOthers
  const overBilled = matchKnown && bill.status === 'draft' && bill.netHalalas > available
  const lineDifferences = orderLines.filter((l) => l.receivedQty !== l.qty).length
  const differences = lineDifferences + (overBilled ? 1 : 0)
  return {
    linked,
    mayReadOrders,
    lines,
    siblings,
    orderLines,
    receivedValue,
    fullyReceived,
    matchKnown,
    available,
    overBilled,
    lineDifferences,
    differences,
  }
}

function BillForm({
  bill,
  summary,
  summaryError,
  onRetrySummary,
  listHref,
  actions,
}: {
  bill: SupplierBillRow
  summary: PayablesSummary | undefined
  summaryError: Error | null
  onRetrySummary: () => void
  listHref: string
  actions: VendorBillActions
}) {
  const { t } = usePreferences()
  const { can } = useSession()
  const mayReadOrders = can('procurement', 'v')
  const linked = Boolean(bill.purchaseOrderId)
  const authority = summary?.authority
  const ceiling = authority?.ceilingHalalas ?? null

  const supplier = useRecord('suppliers', bill.supplierId)
  const accounts = useCollection('chartOfAccounts', { pageSize: 200 })
  const accountName = (code: string) => (accounts.data ?? []).find((a) => a.code === code)?.name

  const { lines, siblings, orderLines, receivedValue, fullyReceived, matchKnown, available, overBilled, differences } =
    useBillMatch(bill)

  const ceilingNote = ceiling === null ? '' : `${t('Above your approval ceiling of')} ${sarText(ceiling)} — ${t('escalate')}`
  const allowed = billActions({ bill, can, authority, authorityFailed: summaryError !== null, overBilled })
  const reason = (block: BillActionBlock | null, role: string) =>
    isLive ? blockReason(block, { t, role, ceilingNote }) : t('Recording and paying bills needs the live API')

  /* The posting, by the post route's rule: the part of the net a linked
   * order's receipts already accrued is cleared rather than expensed again. A
   * posted bill carries its own cleared figure; a draft linked to an order
   * will clear its whole net, or be refused. */
  const cleared = bill.status === 'draft' ? (linked ? bill.netHalalas : 0) : bill.accrualClearedHalalas
  const expensed = bill.netHalalas - cleared
  const entry = [
    { side: 'Dr', code: bill.expenseAccountCode, halalas: expensed },
    { side: 'Dr', code: INPUT_VAT_ACCOUNT, halalas: bill.vatHalalas },
    { side: 'Cr', code: ACCOUNTS_PAYABLE_ACCOUNT, halalas: bill.vatHalalas + expensed },
  ].filter((line) => line.halalas > 0)

  const supplierStatus = supplier.data?.status

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumbs
        separator="slash"
        items={[
          { label: 'Vendors', to: listHref },
          { label: 'Vendor bills', to: listHref },
          { label: bill.code },
        ]}
      />

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="m-0 flex flex-wrap items-baseline gap-2 font-display text-2xl font-bold text-heading">
            {t('Vendor bill')} <MonoId id={bill.code} className="text-xl" />
            <StatusChip tone={STATUS_CHIP_TONE[bill.status]}>{t(STATUS_LABEL[bill.status])}</StatusChip>
          </h1>
          {bill.purchaseOrderCode ? (
            <p className="m-0 text-sm text-muted">
              {t('Created from purchase order')} <MonoId id={bill.purchaseOrderCode} className="text-[13px]" />
            </p>
          ) : null}
        </div>
        {allowed.void || allowed.pay || allowed.post ? (
          <div className="flex flex-wrap gap-2">
            {allowed.void ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => actions.onVoid(bill)}
                disabled={!isLive || allowed.void.block !== null}
                title={reason(allowed.void.block, 'Your role cannot void this bill')}
                aria-label={`${t('Void')} ${bill.code}`}
              >
                {t('Void')}
              </Button>
            ) : null}
            {allowed.pay ? (
              <Button
                type="button"
                onClick={() => actions.onPay(bill)}
                disabled={!isLive || allowed.pay.block !== null}
                title={reason(allowed.pay.block, 'Your role cannot pay bills')}
                aria-label={`${t('Record payment')} ${bill.code}`}
              >
                {t('Record payment')}
              </Button>
            ) : null}
            {allowed.post ? (
              <Button
                type="button"
                onClick={() => actions.onPost(bill)}
                disabled={!isLive || allowed.post.block !== null}
                title={reason(allowed.post.block, 'Your role cannot post bills')}
                aria-label={`${t('Post')} ${bill.code}`}
              >
                {t('Post')}
              </Button>
            ) : null}
          </div>
        ) : null}
      </header>

      {bill.status === 'void' ? (
        <Alert variant="warning" title={t('This bill was voided')}>
          {bill.voidReason ?? ''}
        </Alert>
      ) : (
        <WorkflowStepper
          stages={linked ? LINKED_STAGES : DIRECT_STAGES}
          current={railCurrent(bill, linked, fullyReceived)}
          hrefs={{ 'Purchase order': '/purchase-order', Received: '/purchase-order' }}
        />
      )}

      {isLive && !authority && summaryError && (allowed.post || allowed.pay || allowed.void) ? (
        <ErrorState
          title={t('What you can do with this bill could not be checked. Try again.')}
          description={summaryError.message}
          onRetry={onRetrySummary}
        />
      ) : null}
      {isLive && allowed.pay?.block === 'impersonating' ? (
        <Alert variant="info">{reason('impersonating', '')}</Alert>
      ) : null}
      {isLive && allowed.post?.block === 'ceiling' ? <Alert variant="warning">{ceilingNote}</Alert> : null}
      {isLive && allowed.post?.block === 'authored' ? (
        <Alert variant="info">{reason('authored', '')}</Alert>
      ) : null}

      <Card padded>
        <dl className="m-0 grid grid-cols-1 gap-x-7 gap-y-3.5 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <KeyValue label={t('Vendor')}>
            <span className="inline-flex flex-wrap items-center gap-2">
              {bill.supplier}
              {supplierStatus ? (
                <StatusChip tone={supplierStatus === 'active' ? 'progress' : 'attention'}>
                  {t(supplierStatus === 'active' ? 'Active' : 'Inactive')}
                </StatusChip>
              ) : null}
            </span>
          </KeyValue>
          <KeyValue label={t('Vendor reference')} mono>
            {bill.supplierBillNumber}
          </KeyValue>
          <KeyValue label={t('Supplier VAT number')} mono>
            {bill.supplierVatNumber ?? '—'}
          </KeyValue>
          <KeyValue label={t('Bill date')}>
            <DualDate value={bill.billDate} />
          </KeyValue>
          <KeyValue label={t('Due date')}>
            <DualDate value={bill.dueDate} />
          </KeyValue>
          <KeyValue label={t('Payable account')} mono>
            {ACCOUNTS_PAYABLE_ACCOUNT} {accountName(ACCOUNTS_PAYABLE_ACCOUNT) ?? ''}
          </KeyValue>
          <KeyValue label={t('Expense account')} mono>
            {bill.expenseAccountCode} {accountName(bill.expenseAccountCode) ?? ''}
          </KeyValue>
          {bill.notes ? <KeyValue label={t('Notes')}>{bill.notes}</KeyValue> : null}
        </dl>
      </Card>

      <Card padded className="flex flex-col gap-3">
        {linked ? (
          <MatchSection
            loading={lines.isLoading || siblings.isLoading}
            canRead={mayReadOrders && isLive && Boolean(procurement)}
            error={lines.error ?? siblings.error ?? null}
            onRetry={() => {
              void lines.refetch()
              void siblings.refetch()
            }}
            lines={orderLines}
            differences={differences}
            receivedValue={receivedValue}
            available={matchKnown ? available : null}
            overBilled={overBilled}
            netHalalas={bill.netHalalas}
            draft={bill.status === 'draft'}
          />
        ) : (
          <div className="flex flex-col gap-1">
            <h2 className="m-0 text-lg font-semibold text-heading">{t('Bill lines')}</h2>
            <p className="m-0 text-sm text-muted">
              {t('This bill is not linked to a purchase order, so there is nothing to match it against.')}
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="flex-[1_1_360px] rounded-lg bg-page px-3.5 py-3 text-[13px] leading-5 text-muted">
            <strong className="text-heading">{t(bill.status === 'draft' ? 'Entry on post' : 'Entry posted')}</strong>
            {entry.length ? (
              <ul className="m-0 mt-1 list-none p-0">
                {entry.map((line) => (
                  <li key={`${line.side}-${line.code}`} className="flex flex-wrap gap-2 font-mono" dir="ltr">
                    <span>{line.side}</span>
                    <span>{line.code}</span>
                    <span dir="auto" className="font-ui">
                      {accountName(line.code) ?? ''}
                    </span>
                    <span className="ms-auto">{sarText(line.halalas)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="m-0 mt-1">
                {t('Nothing moves in the ledger: the goods receipts already put this net into payables and there is no VAT.')}
              </p>
            )}
            {cleared > 0 ? (
              <p className="m-0 mt-1 text-xs">
                {t('Cleared from goods already received into payables')}:{' '}
                <span className="font-mono" dir="ltr">
                  {sarText(cleared)}
                </span>
              </p>
            ) : null}
          </div>
          <dl className="m-0 grid flex-[0_1_360px] grid-cols-2 gap-x-6 gap-y-1.5 text-sm">
            <dt>{t('Untaxed amount')}</dt>
            <dd className="m-0 text-end">
              <Money sar={bill.netHalalas / 100} />
            </dd>
            <dt>{t('Input VAT')}</dt>
            <dd className="m-0 text-end">
              <Money sar={bill.vatHalalas / 100} />
            </dd>
            <dt className="font-bold text-heading">{t('Total')}</dt>
            <dd className="m-0 text-end text-lg font-bold text-heading">
              <Money sar={bill.grossHalalas / 100} />
            </dd>
            {bill.paidHalalas > 0 ? (
              <>
                <dt>{t('Paid')}</dt>
                <dd className="m-0 text-end">
                  <Money sar={bill.paidHalalas / 100} />
                </dd>
              </>
            ) : null}
            {bill.status !== 'draft' && bill.status !== 'void' ? (
              <>
                <dt className="font-semibold text-heading">{t('Balance')}</dt>
                <dd className="m-0 text-end font-semibold text-heading">
                  <Money sar={bill.balanceHalalas / 100} />
                </dd>
              </>
            ) : null}
          </dl>
        </div>
      </Card>
    </div>
  )
}

function KeyValue({ label, mono, children }: { label: string; mono?: boolean; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-muted">{label}</dt>
      <dd dir={mono ? 'ltr' : undefined} className={cn('m-0 mt-0.5', mono ? 'font-mono text-[13px] text-body' : 'font-semibold text-heading')}>
        {children}
      </dd>
    </div>
  )
}

function DualDate({ value }: { value: string }) {
  const pair = formatDualDate(value)
  if (!pair) return <span dir="ltr">{value}</span>
  return (
    <span className="flex flex-col">
      <span lang="ar">{pair.hijri}</span>
      <span lang="en" dir="ltr" className="text-xs font-normal text-muted">
        {pair.gregorian}
      </span>
    </span>
  )
}

function MatchSection({
  loading,
  canRead,
  error,
  onRetry,
  lines,
  differences,
  receivedValue,
  available,
  overBilled,
  netHalalas,
  draft,
}: {
  loading: boolean
  canRead: boolean
  error: Error | null
  onRetry: () => void
  lines: readonly PurchaseOrderLineRow[]
  differences: number
  receivedValue: number
  available: number | null
  overBilled: boolean
  netHalalas: number
  draft: boolean
}) {
  const { t, rtl } = usePreferences()
  const heading = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="m-0 text-lg font-semibold text-heading">
        {t('Purchase order match')}
        <span className="block text-xs font-normal text-muted">{t('Ordered against received, and the bill against the value received')}</span>
      </h2>
      {canRead && !loading && !error ? (
        differences > 0 ? (
          <StatusChip tone="attention">{`${differences} ${t('differences to review')}`}</StatusChip>
        ) : (
          <StatusChip tone="progress">{t('Matched')}</StatusChip>
        )
      ) : null}
    </div>
  )

  if (!canRead) {
    return (
      <>
        {heading}
        <p className="m-0 text-sm text-muted">
          {isLive
            ? t('Your role cannot read purchase orders, so the match is not shown.')
            : t('The purchase order lines live on the server; this build has none.')}
        </p>
      </>
    )
  }
  if (loading) return <>{heading}<Loading label={t('Loading purchase order lines...')} /></>
  if (error) return <>{heading}<ErrorState description={error.message} onRetry={onRetry} /></>

  return (
    <>
      {heading}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">{t('Purchase order match')}</caption>
          <thead>
            <tr className="border-b border-border text-xs font-semibold text-muted">
              <th scope="col" className="px-2.5 py-2 text-start">{t('Part')}</th>
              <th scope="col" className="px-2.5 py-2 text-end">{t('Ordered qty')}</th>
              <th scope="col" className="px-2.5 py-2 text-end">{t('Received')}</th>
              <th scope="col" className="px-2.5 py-2 text-end">{t('PO price')}</th>
              <th scope="col" className="px-2.5 py-2 text-start">{t('Status')}</th>
              <th scope="col" className="px-2.5 py-2 text-end">{t('Received value')}</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line) => {
              const short = line.qty - line.receivedQty
              const name = rtl && line.descriptionAr ? line.descriptionAr : line.description
              return (
                <tr key={line._id} className={cn('border-b border-border align-top', short !== 0 && 'bg-orange-tint')}>
                  <td className="px-2.5 py-2.5">
                    {name}
                    {line.partSku ? (
                      <span className="block font-mono text-xs text-muted" dir="ltr">
                        {line.partSku}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-2.5 py-2.5 text-end font-mono" dir="ltr">{line.qty}</td>
                  <td className="px-2.5 py-2.5 text-end font-mono" dir="ltr">{line.receivedQty}</td>
                  <td className="px-2.5 py-2.5 text-end font-mono" dir="ltr">{sarText(line.unitPriceHalalas)}</td>
                  <td className="px-2.5 py-2.5">
                    {short === 0 ? (
                      <StatusChip tone="progress">{t('Matched')}</StatusChip>
                    ) : short > 0 ? (
                      <StatusChip tone="attention">{`${short} ${t('not received')}`}</StatusChip>
                    ) : (
                      <StatusChip tone="attention">{`${-short} ${t('received over the order')}`}</StatusChip>
                    )}
                  </td>
                  <td className="px-2.5 py-2.5 text-end font-mono" dir="ltr">
                    {sarText(line.receivedQty * line.unitPriceHalalas)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <dl className="m-0 grid grid-cols-2 gap-x-6 gap-y-1.5 text-sm sm:max-w-[480px]">
        <dt>{t('Value received')}</dt>
        <dd className="m-0 text-end font-mono" dir="ltr">{sarText(receivedValue)}</dd>
        {available !== null ? (
          <>
            <dt>{t('Received, not yet billed')}</dt>
            <dd className="m-0 text-end font-mono" dir="ltr">{sarText(Math.max(available, 0))}</dd>
          </>
        ) : null}
        <dt>{t('Billed (net)')}</dt>
        <dd className={cn('m-0 text-end font-mono', overBilled && 'font-semibold text-orange-ink')} dir="ltr">
          {sarText(netHalalas)}
        </dd>
      </dl>
      {overBilled && draft ? (
        <Alert variant="warning" title={t('This bill cannot be posted yet')}>
          {t('The bill is for more than the received value not yet billed. Receive the rest of the order, or record freight and other extra charges as a separate bill with no purchase order.')}
        </Alert>
      ) : null}
    </>
  )
}
