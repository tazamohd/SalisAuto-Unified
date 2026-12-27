// Design: project/workshop-flow/SupplierBills.dc.html (and .Mobile)
import { Link } from 'react-router'
import type { ReactNode } from 'react'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Money } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { isLive, type PayablesSummary, type SupplierBillRow, type SupplierBillStatus } from '@/data/repository'
import { Sentence } from '@/screens/finance/sentence'
import { billActions, blockReason, type BillActionBlock } from './supplier-bill-actions'
import { useBillMatch } from './VendorBillView'

/** The bill cards, payment-run summary and credit-note panel of the Supplier
 *  bills board (`SupplierBills.dc.html`), drawn from the real `supplierBills`
 *  collection.
 *
 *  What the board draws and this does not, and why:
 *
 *  - **A batch «Payment run».** No endpoint pays several bills in one call;
 *    `POST /accounting/supplier-bills/:id/pay` is per bill. Ticking bills here
 *    only adds up what they owe, and each is paid from its own «Record
 *    payment». There is no «pay» or «send for approval» button on the sum.
 *  - **The 10,000 SAR owner-approval line.** That figure is the mock's. The
 *    real limit is the caller's approval ceiling, which the server reports and
 *    re-checks per bill; the card says when a bill is above it.
 *  - **«Request credit note» / the open return.** No supplier return or credit
 *    note exists in the schema or the contract, so the panel says so instead
 *    of drawing one.
 *  - **A GRN number.** A receipt is not an entity with a code; the card shows
 *    the order and the units received against it.
 *
 *  The match chip is the bill form's own: `useBillMatch` in `VendorBillView`.
 *  Nothing is stored for it. */

export const isOpenBill = (bill: SupplierBillRow) => bill.status === 'posted' || bill.status === 'partially_paid'

const STATUS_LABEL: Record<SupplierBillStatus, string> = {
  draft: 'Draft',
  posted: 'Posted',
  partially_paid: 'Partially paid',
  paid: 'Paid',
  void: 'Void',
}

const STATUS_TONE: Record<SupplierBillStatus, StatusTone> = {
  draft: 'neutral',
  posted: 'progress',
  partially_paid: 'attention',
  paid: 'done',
  void: 'neutral',
}

/** Calendar days from `asOf` to `due` (negative once overdue). */
export function daysUntil(due: string, asOf: string): number {
  return Math.round((Date.parse(`${due}T00:00:00Z`) - Date.parse(`${asOf}T00:00:00Z`)) / 86_400_000)
}

export function SupplierBillCard({
  bill,
  asOf,
  selected,
  onToggle,
  codeHref,
  openHref,
  ceiling,
  ageLabel,
  actions,
}: {
  bill: SupplierBillRow
  /** The server's "today" from the payables summary; null when it is not available. */
  asOf: string | null
  selected: boolean
  onToggle: (bill: SupplierBillRow, picked: boolean) => void
  codeHref: string
  openHref: string
  ceiling: number | null
  /** The aging bucket's words for an open bill, as the old table's Age column. */
  ageLabel: string | null
  /** Drawn from the match, since an over-billed draft cannot be posted. */
  actions: (overBilled: boolean) => ReactNode
}) {
  const { t } = usePreferences()
  const match = useBillMatch(bill)
  const open = isOpenBill(bill)

  const matchChip = (() => {
    if (!match.linked) return <StatusChip tone="neutral">{t('No purchase order')}</StatusChip>
    if (!isLive || !match.mayReadOrders) return <StatusChip tone="neutral">{t('Match not shown')}</StatusChip>
    if (match.lines.isLoading || match.siblings.isLoading) return <StatusChip tone="neutral">{t('Checking the match')}</StatusChip>
    if (match.lines.isError || match.siblings.isError) return <StatusChip tone="attention">{t('Match unavailable')}</StatusChip>
    return match.differences > 0 ? (
      <StatusChip tone="attention">
        <Sentence template={t('{count} differences to review')} values={{ count: match.differences }} />
      </StatusChip>
    ) : (
      <StatusChip tone="progress">{t('Matched')}</StatusChip>
    )
  })()

  const matchSettled = !match.linked || (match.matchKnown && match.differences === 0)
  const canPick = open && matchSettled
  const pickNote = !open
    ? t('Only an open bill can be added to the run')
    : !matchSettled
      ? t('A bill is added to the run once its purchase order matches')
      : undefined

  const receivedUnits = match.orderLines.reduce((sum, l) => sum + l.receivedQty, 0)
  const orderedUnits = match.orderLines.reduce((sum, l) => sum + l.qty, 0)

  const dueText = (() => {
    if (!asOf || !open) return null
    const days = daysUntil(bill.dueDate, asOf)
    if (days < 0) {
      return { late: true, text: <Sentence template={t('Overdue by {count} days')} values={{ count: -days }} /> }
    }
    return {
      late: false,
      text: days === 0 ? t('Due today') : <Sentence template={t('Due in {count} days')} values={{ count: days }} />,
    }
  })()
  const aboveCeiling = ceiling !== null && bill.grossHalalas > ceiling

  return (
    <li
      className={cn(
        'flex flex-col gap-3 rounded-lg border p-4',
        selected ? 'border-salis-blue bg-blue-tint' : 'border-border bg-card',
      )}
    >
      <div className="flex items-start gap-3">
        {/* The box is drawn at 20px; its label is the 44px target around it. */}
        <label className="-my-2.5 -ms-3 flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center">
          <input
            type="checkbox"
            className="h-5 w-5 cursor-pointer accent-salis-blue disabled:cursor-not-allowed"
            checked={selected && canPick}
            disabled={!canPick}
            title={pickNote}
            aria-label={`${t('Add to the payment run')}: ${bill.code}`}
            onChange={(event) => onToggle(bill, event.target.checked)}
          />
        </label>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-semibold text-heading">{bill.supplier}</span>
            <MonoId id={bill.code} to={codeHref} />
            <StatusChip tone={STATUS_TONE[bill.status]}>{t(STATUS_LABEL[bill.status])}</StatusChip>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
            <span dir="ltr" className="font-mono">{bill.supplierBillNumber}</span>
            {bill.purchaseOrderCode ? (
              <>
                <span aria-hidden="true">·</span>
                <span dir="ltr" className="font-mono">{bill.purchaseOrderCode}</span>
                {match.orderLines.length > 0 ? (
                  <span>
                    {t('Received')} <span dir="ltr" className="font-mono">{receivedUnits} / {orderedUnits}</span>
                  </span>
                ) : null}
              </>
            ) : null}
          </div>
        </div>
        <div className="flex flex-shrink-0 flex-col items-end gap-1 text-end">
          <Money halalas={bill.balanceHalalas} className="text-base font-semibold text-heading" />
          <span dir="ltr" className="font-mono text-xs text-muted">{bill.dueDate}</span>
          {dueText ? (
            <span className={cn('text-xs font-semibold', dueText.late ? 'text-orange-ink' : 'text-muted')}>{dueText.text}</span>
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {matchChip}
          {ageLabel ? <StatusChip tone="neutral">{ageLabel}</StatusChip> : null}
          {aboveCeiling && open ? (
            <StatusChip tone="attention">{t('Above your approval ceiling')}</StatusChip>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={openHref}
            className="inline-flex min-h-11 items-center rounded-md px-2 text-sm font-medium text-blue-ink underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
            aria-label={`${t('Open bill')} ${bill.code}`}
          >
            {t('Open bill')}
          </Link>
          {actions(match.overBilled)}
        </div>
      </div>
    </li>
  )
}

/** The Post, Record payment and Void of one card, by `billActions`. */
export function SupplierBillRowActions({
  bill,
  authority,
  overBilled,
  ceilingNote,
  onAction,
}: {
  bill: SupplierBillRow
  authority: PayablesSummary['authority']
  overBilled: boolean
  /** The ceiling in words, already formatted. */
  ceilingNote: string
  onAction: (kind: 'post' | 'pay' | 'void') => void
}) {
  const { t } = usePreferences()
  const { can } = useSession()
  const actions = billActions({ bill, can, authority, overBilled })
  const reason = (block: BillActionBlock | null, role: string) => blockReason(block, { t, role, ceilingNote })
  const buttons: ReactNode[] = []
  if (actions.post) {
    buttons.push(
      <Button
        key="post"
        size="sm"
        type="button"
        onClick={() => onAction('post')}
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
        onClick={() => onAction('pay')}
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
        onClick={() => onAction('void')}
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

/** The board's «الدفعة · Payment run» card as a read-only sum: how many of the
 *  ticked bills and what they owe in total. No action — see the file header. */
export function PaymentRunSummary({ bills }: { bills: readonly SupplierBillRow[] }) {
  const { t } = usePreferences()
  const total = bills.reduce((sum, bill) => sum + bill.balanceHalalas, 0)
  return (
    <Card padded className="flex flex-col gap-3">
      <CardHeader icon="Wallet" title={t('Payment run')} />
      <dl className="m-0 grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1 rounded-md bg-chip px-4 py-3">
          <dt className="text-[13px] text-muted">{t('Bills selected')}</dt>
          <dd className="m-0 font-mono text-lg font-semibold text-heading" dir="ltr">{bills.length}</dd>
        </div>
        <div className="flex flex-col gap-1 rounded-md bg-blue-tint px-4 py-3">
          <dt className="text-[13px] text-blue-ink">{t('Total to pay')}</dt>
          <dd className="m-0"><Money halalas={total} className="text-lg font-semibold text-heading" /></dd>
        </div>
      </dl>
      <p className="m-0 text-sm text-muted">
        {t('Bills are paid one at a time with Record payment. This total only adds up the bills you tick; the server checks each payment against your approval ceiling.')}
      </p>
    </Card>
  )
}

/** The board's «مرتجع مفتوح · Open return» card. There is no supplier return
 *  or credit note in the schema or the contract, so the region keeps its
 *  heading and says it is not available yet. */
export function SupplierCreditPanel() {
  return (
    <NotAvailable
      title="Supplier returns and credit notes"
      reason="Supplier returns and credit notes are not recorded in this system, so a credit note cannot be requested here."
    />
  )
}
