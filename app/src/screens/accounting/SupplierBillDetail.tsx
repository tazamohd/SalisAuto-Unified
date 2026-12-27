/** One supplier bill — the Odoo vendor-bill form, to the extent the data allows.
 *
 *  A finance user opens a bill and needs four things, in four tabs, without
 *  leaving the document:
 *
 *   - **Invoice Lines** — what the supplier billed, line by line, with the
 *     untaxed/VAT/total block at the foot;
 *   - **Journal Items** — what the bill posted to the ledger, and which
 *     accounts it moved;
 *   - **Purchase Order** — the order the bill was raised against, and what it
 *     ordered against what has arrived;
 *   - **Other Information** — the supplier's details, the dates, the VAT
 *     number, the payments made against the bill.
 *
 *  **A bill has no lines of its own, and this screen does not invent any.** A
 *  supplier's tax invoice is the supplier's document: this system records its
 *  net, its VAT and its gross, and — where the bill was raised against a
 *  purchase order — the order's lines. So the "Invoice Lines" tab shows the
 *  order's lines, labelled with the order's code exactly as Odoo labels a bill
 *  raised from an order, and says plainly where they came from. A bill with
 *  no order behind it says so instead of showing an empty table that reads
 *  like a supplier who sent nothing.
 *
 *  Every figure is the server's. The bill's totals are the bill's; the lines
 *  are the order's; the journal items are the ledger's. When the order's lines
 *  do not add up to the bill's untaxed amount, the screen says so rather than
 *  restating the bill — the same rule the customer invoice screen follows. */
import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import type { ReactNode } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { ErrorState, Loading } from '@/components/ui/States'
import { DetailPage, type DetailSection, type DetailStat } from '@/components/shell/DetailPage'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useRecord } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { isLive, payablesApi, type SupplierBillRow } from '@/data/repository'
import { supplierBillRights } from './supplier-bill-rights'
import { JournalItemsPanel } from './journal-items-panel'
import { billLines, type BillLine } from './ledger-documents-api'

const STATUS_LABEL: Record<string, string> = {
  draft: 'Draft',
  posted: 'Posted',
  partially_paid: 'Partially paid',
  paid: 'Paid',
  void: 'Void',
}

/** The bill's lines and the order behind them. */
function useBillLines(bill: SupplierBillRow | undefined) {
  const id = bill?._id
  return useQuery({
    queryKey: ['supplier-bill-lines', id ?? null],
    queryFn: () => billLines(id as string),
    enabled: isLive && Boolean(id),
    retry: false,
  })
}

/** The payments made against the bill. */
function useBillPayments(bill: SupplierBillRow | undefined) {
  const id = bill?._id
  return useQuery({
    queryKey: ['supplier-bill-payments', id ?? null],
    queryFn: () => payablesApi!.payments(id as string),
    enabled: isLive && Boolean(id) && Boolean(payablesApi),
    retry: false,
  })
}

export function SupplierBillDetail() {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const [params] = useSearchParams()
  const billId = params.get('id')

  const record = useRecord('supplierBills', billId, { orFirst: !isLive })
  const bill = record.data
  const lines = useBillLines(bill)
  const payments = useBillPayments(bill)

  if (record.isLoading) return <Loading label={t('Loading the bill...')} />
  if (record.isError) {
    return (
      <Card className="p-6">
        <ErrorState
          title={t("Couldn't load this bill")}
          description={record.error?.message}
          onRetry={record.refetch}
        />
      </Card>
    )
  }
  if (!bill) {
    return (
      <Card className="p-6">
        <EmptyState
          icon="FileQuestion"
          title={t(billId ? 'Supplier bill not found' : 'No supplier bill chosen')}
          description={t(
            billId ? 'It may have been deleted, or the link is out of date.' : 'Open one from Accounts Payable.',
          )}
          action={
            <Link to="/accounts-payable" className="font-action text-[13px] font-medium">
              {t('Accounts Payable')}
            </Link>
          }
        />
      </Card>
    )
  }

  const billLinesData = lines.data
  const order = billLinesData?.purchaseOrder ?? null
  const orderLines = billLinesData?.lines ?? []

  /* The order's lines against the bill's untaxed amount. A difference is a
   * fact about the two documents, not a reason to restate the bill. */
  const lineSumHalalas = orderLines.reduce((sum, line) => sum + line.lineTotalHalalas, 0)
  const linesDisagree = orderLines.length > 0 && lineSumHalalas !== bill.netHalalas

  const stats: DetailStat[] = [
    { label: t('Untaxed amount'), value: <Money sar={bill.netHalalas / 100} />, icon: 'Receipt' },
    { label: t('VAT'), value: <Money sar={bill.vatHalalas / 100} />, icon: 'Percent' },
    { label: t('Total'), value: <Money sar={bill.grossHalalas / 100} />, icon: 'Wallet' },
    {
      label: t('Balance'),
      value: <Money sar={bill.balanceHalalas / 100} />,
      icon: 'AlertTriangle',
    },
  ]

  const lineColumns: Column<BillLine>[] = [
    {
      header: 'Product',
      cell: (line) => (
        <span className="font-mono text-xs text-muted" dir="ltr">
          {line.product ?? '—'}
        </span>
      ),
    },
    {
      header: 'Label',
      cell: (line) => (
        <span className="text-[13px] text-body">{rtl && line.descriptionAr ? line.descriptionAr : line.label}</span>
      ),
    },
    {
      header: 'Quantity',
      cell: (line) => (
        <span className="font-mono text-[13px] text-body" dir="ltr">
          {line.qty}
        </span>
      ),
      className: 'text-end',
    },
    {
      header: 'Unit price',
      cell: (line) => <Money sar={line.unitPriceHalalas / 100} />,
      className: 'text-end',
    },
    {
      header: 'Tax excl',
      cell: (line) => <Money sar={line.lineTotalHalalas / 100} />,
      className: 'text-end',
    },
  ]

  const sections: DetailSection[] = [
    {
      id: 'lines',
      tab: 'lines',
      title: t('Invoice Lines'),
      icon: 'List',
      span: 'full',
      children: (
        <div className="flex flex-col gap-3">
          {lines.isError ? (
            <ErrorState
              title={t("Couldn't load the bill lines")}
              description={lines.error?.message}
              onRetry={() => void lines.refetch()}
            />
          ) : orderLines.length === 0 ? (
            <EmptyState
              icon="List"
              title={t('This bill records no line detail')}
              description={t(
                'A supplier bill holds the net, the VAT and the gross. The lines come from the purchase order it was raised against, and this bill has none.',
              )}
            />
          ) : (
            <>
              <p className="text-[11px] text-muted">
                {t(
                  'These are the lines of the purchase order this bill was raised against. The supplier’s own line detail is not recorded.',
                )}
              </p>
              <DataTable
                caption={t('Supplier bill lines')}
                columns={lineColumns}
                rows={orderLines}
                rowKey={(line, index) => `${line.purchaseOrderCode}-${index}`}
                footer={
                  /* Under the cards on a phone the totals stack, one
                   * full-width line each, figures at the inline end. */
                  <div
                    className={
                      isMobile
                        ? 'flex flex-col gap-2 rounded-lg border border-border bg-card p-4'
                        : 'flex flex-wrap items-center justify-end gap-6'
                    }
                  >
                    <div className="flex items-center justify-between gap-3 text-[13px]">
                      <span className="text-muted">{t('Untaxed Amount')}</span>
                      <Money sar={bill.netHalalas / 100} className="font-semibold text-heading" />
                    </div>
                    <div className="flex items-center justify-between gap-3 text-[13px]">
                      <span className="text-muted">{t('VAT Taxes')}</span>
                      <Money sar={bill.vatHalalas / 100} className="font-semibold text-heading" />
                    </div>
                    <div className="flex items-center justify-between gap-3 text-sm font-bold">
                      <span className="text-heading">{t('Total')}</span>
                      <Money sar={bill.grossHalalas / 100} className="font-bold text-heading" />
                    </div>
                  </div>
                }
                mobileCard={(line) => (
                  <>
                    <MobileCardHeader
                      title={rtl && line.descriptionAr ? line.descriptionAr : line.label}
                      trailing={<Money sar={line.lineTotalHalalas / 100} className="font-bold text-heading" />}
                    />
                    <MobileCardRow label={t('Product')}>
                      <span className="font-mono" dir="ltr">
                        {line.product ?? '—'}
                      </span>
                    </MobileCardRow>
                    <MobileCardRow label={t('Quantity')}>
                      <span className="font-mono" dir="ltr">
                        {line.qty}
                      </span>
                    </MobileCardRow>
                    <MobileCardRow label={t('Unit price')}>
                      <Money sar={line.unitPriceHalalas / 100} />
                    </MobileCardRow>
                  </>
                )}
              />
              {linesDisagree ? (
                <p
                  role="status"
                  className="flex flex-wrap items-center gap-1.5 rounded border border-salis-orange/30 bg-salis-orange/[.06] px-3 py-2 text-[13px] text-body"
                >
                  <Icon name="AlertTriangle" size={15} className="flex-shrink-0 text-salis-orange-ink" />
                  {t('The order’s lines total')}{' '}
                  <Money sar={lineSumHalalas / 100} className="font-semibold" />{' '}
                  {t('but the bill holds an untaxed amount of')}{' '}
                  <Money sar={bill.netHalalas / 100} className="font-semibold" />
                  {'. '}
                  {t('The bill’s figure is the bill; the difference is reported, not reconciled here.')}
                </p>
              ) : null}
            </>
          )}
        </div>
      ),
    },
    {
      id: 'journal',
      tab: 'journal',
      title: t('Journal Items'),
      icon: 'BookOpen',
      span: 'full',
      children: <JournalItemsPanel kind="supplier-bill" documentId={bill._id} />,
    },
    {
      id: 'purchase-order',
      tab: 'purchase-order',
      title: t('Purchase Order'),
      icon: 'ShoppingCart',
      span: 'full',
      children: (
        <div className="flex flex-col gap-3">
          {!order ? (
            <EmptyState
              icon="ShoppingCart"
              title={t('This bill is not linked to a purchase order')}
              description={t(
                'Record the bill against the order it settles so the receipt and the bill can be read together.',
              )}
            />
          ) : (
            <>
              <Card className="flex flex-col gap-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="font-mono text-sm font-semibold text-heading" dir="ltr">
                    {order.code}
                  </span>
                  <div className={isMobile ? 'flex w-full flex-col items-start gap-2' : 'flex flex-wrap items-center gap-2'}>
                    <Badge background="var(--tint-blue)" color="var(--salis-blue)">
                      {t(order.status.replace(/_/g, ' '))}
                    </Badge>
                    <Link
                      to={`/purchase-order-detail?id=${encodeURIComponent(order.code)}`}
                      className={
                        isMobile
                          ? 'inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg border border-border font-action text-[13px] font-medium text-salis-blue'
                          : 'inline-flex items-center gap-1.5 font-action text-[13px] font-medium text-salis-blue'
                      }
                    >
                      <Icon name="ArrowUpRight" size={14} />
                      {t('Open the purchase order')}
                    </Link>
                  </div>
                </div>
                <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <Fact label={t('Supplier')} value={order.supplierName} />
                  <Fact
                    label={t('Expected date')}
                    value={order.expectedAt ? order.expectedAt.slice(0, 10) : '—'}
                    code
                  />
                  <Fact label={t('Untaxed amount')} value={<Money sar={order.subtotalHalalas / 100} />} />
                  <Fact label={t('Total')} value={<Money sar={order.totalHalalas / 100} />} />
                </dl>
              </Card>
              <DataTable
                caption={t('Purchase order products')}
                columns={[
                  {
                    header: 'Product',
                    cell: (line) => (
                      <span className="font-mono text-xs text-muted" dir="ltr">
                        {line.product ?? '—'}
                      </span>
                    ),
                  },
                  {
                    header: 'Description',
                    cell: (line) => (
                      <span className="text-[13px] text-body">
                        {rtl && line.descriptionAr ? line.descriptionAr : line.description}
                      </span>
                    ),
                  },
                  {
                    header: 'Ordered',
                    cell: (line) => (
                      <span className="font-mono text-[13px] text-body" dir="ltr">
                        {line.qty}
                      </span>
                    ),
                    className: 'text-end',
                  },
                  {
                    header: 'Received',
                    cell: (line) => (
                      <span className="font-mono text-[13px] text-body" dir="ltr">
                        {line.receivedQty}
                      </span>
                    ),
                    className: 'text-end',
                  },
                  {
                    header: 'Unit price',
                    cell: (line) => <Money sar={line.unitPriceHalalas / 100} />,
                    className: 'text-end',
                  },
                ]}
                rows={orderLines}
                rowKey={(line, index) => `${line.purchaseOrderCode}-${index}`}
                empty={
                  <EmptyState
                    icon="Package"
                    title={t('This order has no products')}
                    description={t('The order records no lines.')}
                  />
                }
                mobileCard={(line) => (
                  <>
                    <MobileCardHeader
                      title={rtl && line.descriptionAr ? line.descriptionAr : line.description}
                      trailing={
                        <span className="font-mono text-[11px] text-muted" dir="ltr">
                          {line.receivedQty}/{line.qty}
                        </span>
                      }
                    />
                    <MobileCardRow label={t('Product')}>
                      <span className="font-mono" dir="ltr">
                        {line.product ?? '—'}
                      </span>
                    </MobileCardRow>
                    <MobileCardRow label={t('Unit price')}>
                      <Money sar={line.unitPriceHalalas / 100} />
                    </MobileCardRow>
                  </>
                )}
              />
            </>
          )}
        </div>
      ),
    },
    {
      id: 'other',
      tab: 'other',
      title: t('Other Information'),
      icon: 'FileText',
      span: 'full',
      children: (
        <div className="flex flex-col gap-4">
          <dl className={isMobile ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-1 gap-3 md:grid-cols-3'}>
            <Fact label={t('Supplier')} value={bill.supplier} />
            <Fact label={t('Supplier bill no.')} value={bill.supplierBillNumber} code />
            <Fact label={t('Supplier VAT number')} value={bill.supplierVatNumber ?? '—'} code />
            <Fact label={t('Bill date')} value={bill.billDate} code />
            <Fact label={t('Due date')} value={bill.dueDate} code />
            <Fact label={t('Expense account')} value={bill.expenseAccountCode} code />
          </dl>
          {bill.accrualClearedHalalas > 0 ? (
            <p className="text-[11px] text-muted">
              {t('The goods receipts on the linked order already put')}{' '}
              <Money sar={bill.accrualClearedHalalas / 100} className="font-semibold" />{' '}
              {t('into accounts payable, so posting this bill clears that accrual instead of crediting payables twice.')}
            </p>
          ) : null}
          {bill.notes ? (
            <p className="text-[13px] text-body">{bill.notes}</p>
          ) : null}
          {bill.voidReason ? (
            <p className="text-[13px] text-salis-orange-ink">
              {t('Voided')}: {bill.voidReason}
            </p>
          ) : null}
          <div className="flex flex-col">
            <p className="font-display text-[14.5px] font-bold text-heading">{t('Payments')}</p>
            {payments.isError ? (
              <ErrorState
                title={t("Couldn't load the payments")}
                description={payments.error?.message}
                onRetry={() => void payments.refetch()}
              />
            ) : (payments.data?.rows.length ?? 0) === 0 ? (
              <p className="mt-2 text-[13px] text-muted">{t('Nothing has been paid against this bill yet.')}</p>
            ) : (
              <ul className="m-0 mt-2 list-none flex flex-col p-0">
                {payments.data?.rows.map((payment) => (
                  <li
                    key={payment._id}
                    className="flex items-center justify-between gap-3 border-b border-border py-2.5 last:border-b-0"
                  >
                    <span className="text-[13px] text-body">
                      {payment.method}
                      {payment.reference ? (
                        <span className="font-mono text-[11px] text-muted" dir="ltr">
                          {' · '}
                          {payment.reference}
                        </span>
                      ) : null}
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="text-[11px] text-muted" dir="ltr">
                        {payment.paidOn}
                      </span>
                      <Money sar={payment.amountHalalas / 100} className="font-semibold text-heading" />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ),
    },
  ]

  return (
    <DetailPage
      back={{ to: '/accounts-payable', label: 'Accounts Payable' }}
      title={bill.code}
      titleCode
      subtitle={bill.supplier}
      avatar={{ icon: 'Receipt' }}
      status={
        <Badge background="var(--tint-blue)" color="var(--salis-blue)">
          {t(STATUS_LABEL[bill.status] ?? bill.status)}
        </Badge>
      }
      meta={[
        { icon: 'FileText', label: t('Supplier bill no.'), value: bill.supplierBillNumber, code: true },
        { icon: 'Calendar', label: t('Bill date'), value: bill.billDate, code: true },
        { icon: 'Clock', label: t('Due date'), value: bill.dueDate, code: true },
      ]}
      actions={
        /* The bill's actions (post, pay, void) live on Accounts payable, with
         * their ceiling and match checks. The way there is offered only to a
         * role that can do at least one of them on this bill. */
        supplierBillRights(can, bill).any ? (
          <Link
            to={`/accounts-payable?bill=${encodeURIComponent(bill.code)}`}
            className={
              isMobile
                ? 'inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg border border-border font-action text-[13px] font-medium text-salis-blue'
                : 'inline-flex items-center gap-1.5 font-action text-[13px] font-medium text-salis-blue'
            }
          >
            <Icon name="ArrowUpRight" size={14} />
            {t('Open in Accounts Payable')}
          </Link>
        ) : null
      }
      summary={stats}
      tabs={[
        { id: 'lines', label: 'Invoice Lines', icon: 'List' },
        { id: 'journal', label: 'Journal Items', icon: 'BookOpen' },
        { id: 'purchase-order', label: 'Purchase Order', icon: 'ShoppingCart' },
        { id: 'other', label: 'Other Information', icon: 'FileText' },
      ]}
      sections={sections}
    />
  )
}

function Fact({
  label,
  value,
  code,
}: {
  label: string
  value: ReactNode
  /** Latin content — pinned LTR and monospaced. */
  code?: boolean
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-[11px] text-muted">{label}</dt>
      <dd dir={code ? 'ltr' : undefined} className={code ? 'm-0 font-mono text-[13px] text-body' : 'm-0 text-[13px] text-body'}>
        {value}
      </dd>
    </div>
  )
}
