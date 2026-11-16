// Design: project/workshop-flow/InvoiceDetail.dc.html
// Design (phone): project/workshop-flow/InvoiceDetail.Mobile.dc.html
/* Also drawn on project/finance-flow/CustomerInvoice.dc.html */
import { useId, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { cn } from '@/lib/cn'
import { DATE_TIME, formatDate, formatDualDate } from '@/lib/format'
import { useIsMobile } from '@/lib/useMediaQuery'
import { BackLink } from '@/components/ui/BackLink'
import { BreadcrumbNav } from '@/components/ui/BreadcrumbNav'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Money, SummaryRow } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { Bilingual } from '@/components/ui/Bilingual'
import { Tab, TabList, TabPanel, Tabs } from '@/components/ui/Tabs'
import { WorkflowStepper } from '@/components/ui/WorkflowStepper'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { AccountingMenu } from '@/screens/accounting/AccountingMenu'
import { BillingPhoneFrame } from './billing-phone-parts'
import { InvoiceStatusBadge, paymentStateOf } from './Invoices'
import { AccountPaymentStateChip } from '@/components/ui/AccountPaymentStateChip'
import { PaymentStateChip } from '@/components/ui/PaymentStateChip'
import { invoiceActionsFor, useInvoiceLifecycle } from './InvoiceActions'
import { InvoiceQr } from './InvoiceQr'
import { RecordPaymentModal, type PayableInvoice } from './RecordPaymentModal'
import { fromHalalas, invoiceMoney, lineUnitHalalas, paymentHalalas, roundHalfUp } from './money'
import { zatcaLabel } from './zatca-label'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, useEntity, MAX_PAGE_SIZE } from '@/data/useCollection'
import { JournalItemsPanel } from '@/screens/accounting/journal-items-panel'

/** The Phase-2 and document-chain columns `GET /invoices/:id` serves beside the
 *  design's fixture shape (`invoiceRow` in packages/contract). All optional: a
 *  fixture row carries none of them, and a Phase-1 invoice has the ZATCA ones
 *  null. */
interface InvoiceExtras {
  _id?: string
  _version?: number
  _createdAt?: string
  _updatedAt?: string
  issuedAt?: string | null
  qrCode?: string | null
  jobCardId?: string | null
  estimateId?: string | null
  creditedHalalas?: number
  zatcaStatus?: string | null
  zatcaProfile?: string | null
  zatcaUuid?: string | null
  icv?: number | null
}

/** The status rail, from the invoice's own columns.
 *
 *  `CustomerInvoice.dc.html` draws Draft → Posted → ZATCA cleared → Partially
 *  paid → Paid. The rail drawn here follows the order the server actually
 *  moves in (`invoiceStatus` in packages/contract):
 *
 *  - a **standard** (B2B) Phase-2 invoice is cleared by ZATCA *before* it is
 *    posted — `pending_clearance` posts nothing until clearance — so its
 *    clearance step sits between draft and posted, and reads «awaiting» until
 *    `zatcaStatus` says cleared;
 *  - a **simplified** (B2C) or Phase-1 invoice has no clearance gate: it is
 *    posted on issue, and its reporting runs beside the money rather than
 *    ahead of it, so it is not a step here (the ZATCA tab reports it).
 *
 *  A rejected, cancelled or credited invoice is off this rail; the status
 *  badge says where it is and no rail is drawn. */
export function invoiceRail(invoice: { status: string; paidHalalas?: number } & InvoiceExtras): {
  stages: string[]
  current: string
} | null {
  const standard =
    invoice.zatcaProfile === 'standard' ||
    invoice.zatcaStatus === 'pending_clearance' ||
    invoice.zatcaStatus === 'cleared'
  const clearance = invoice.zatcaStatus === 'cleared' ? 'ZATCA cleared' : 'Awaiting ZATCA clearance'
  const stages = standard
    ? ['Draft', clearance, 'Posted', 'Partially paid', 'Paid']
    : ['Draft', 'Posted', 'Partially paid', 'Paid']
  const paidSome = (invoice.paidHalalas ?? 0) > 0
  switch (invoice.status) {
    case 'draft':
      return { stages, current: 'Draft' }
    case 'pending_clearance':
      return { stages, current: clearance }
    case 'unpaid':
    case 'overdue':
      return { stages, current: paidSome ? 'Partially paid' : 'Posted' }
    case 'partial':
      return { stages, current: 'Partially paid' }
    case 'paid':
      return { stages, current: 'Paid' }
    default:
      return null
  }
}

/** One customer invoice, Odoo-form style (`CustomerInvoice.dc.html`):
 *  accounting menu, breadcrumb, title with the mono document number, the
 *  status rail, smart buttons, a key/value header, tabs for lines, journal
 *  items, ZATCA and other info, the totals with the amount due, and a chatter
 *  built from what the invoice and its payments record.
 *
 *  **Every figure in the totals is the server's.** `subtotalHalalas`,
 *  `taxHalalas`, `discountHalalas`, `totalHalalas`, `paidHalalas` and
 *  `balanceHalalas` are computed by the API from the invoice's own lines and
 *  its payments, under the ZATCA rate, and rendered here untouched. The earlier
 *  rebuild summed the line table in the browser and applied 15% itself, which
 *  is how a tax document ends up disagreeing with the ledger behind it.
 *
 *  The line sum is still computed — but only to *compare*. When it disagrees
 *  with the subtotal the server holds, the screen says so instead of choosing
 *  one of them. That is the honest answer to two sources of truth, and the
 *  seeded data has exactly that disagreement today.
 *
 *  Drawn on the board, not here: the per-line revenue account and tax code
 *  (an invoice line carries neither — VAT is invoice-level), payment terms
 *  and the analytic branch (no column), the customer statement smart button
 *  (no per-customer statement route yet), and the chatter's log-note and
 *  activity buttons (invoices have no notes endpoint). */
export function InvoiceDetail() {
  const { t, rtl, language } = usePreferences()
  const { can, canScreen } = useSession()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [paying, setPaying] = useState<PayableInvoice | null>(null)
  const [tab, setTab] = useState('lines')
  const chatterId = useId()

  const invoiceId = params.get('id')
  /* A direct link names one invoice and is fetched by name — the register may
   * be paginated and not hold it. With no id, the register's first row is the
   * invoice shown, which is what the design's screenshot depicts. */
  const single = useEntity('invoices', invoiceId ?? undefined)
  const list = useCollection('invoices')
  const invoice = invoiceId ? single.data : list.data?.[0]
  const isLoading = invoiceId ? single.isLoading : list.isLoading
  const error = invoiceId ? single.error : list.error
  const extras = (invoice ?? {}) as InvoiceExtras

  /* The API attributes lines and payments to their invoice; the design bundle's
   * fixtures carry one unattributed set of each. Filtering on a column the
   * fixtures do not have would empty both tables, so the filter is applied only
   * where it means something and the fallback says what it is showing. */
  const serverId = extras._id
  const { data: lines = [] } = useCollection(
    'invoiceLines',
    serverId ? { filter: { invoiceId: serverId }, pageSize: MAX_PAGE_SIZE } : undefined
  )
  const { data: payments = [] } = useCollection(
    'invoicePayments',
    serverId ? { filter: { invoiceId: serverId }, pageSize: MAX_PAGE_SIZE } : undefined
  )

  /* The job card this invoice bills, read only to print its code on the smart
   * button; the link itself works on the id alone. */
  const mayViewJobs = can('jobcards', 'v')
  const job = useEntity('jobs', mayViewJobs ? (extras.jobCardId ?? undefined) : undefined)

  /* Journal items: the entries the server posted for this invoice carry its
   * code as their `ref` (`POST /invoices/:id/issue`, DF-001). The journal is
   * searched by that code and the result kept to exact matches, so an entry
   * that merely mentions the code in its narration is not counted. */
  const mayViewLedger = can('accounting', 'v')
  const journal = useCollection(
    'journalEntries',
    { q: invoice?.id ?? '', pageSize: MAX_PAGE_SIZE },
    { enabled: mayViewLedger && Boolean(invoice?.id) }
  )
  const entries = (journal.data ?? []).filter((entry) => entry.ref === invoice?.id)

  const { issue, cancel, busy } = useInvoiceLifecycle()

  /* The phone keeps its own sub-header in the states that have no invoice yet
   * (`/invoice-detail` is in `OWNS_MOBILE_CHROME`). */
  const bare = (node: ReactNode) =>
    isMobile ? (
      <BillingPhoneFrame backTo="/invoices" title="Invoice">
        {node}
      </BillingPhoneFrame>
    ) : (
      node
    )

  if (isLoading) return bare(<Loading label="Loading invoice..." />)

  if (error) {
    return bare(
      <Card className="p-6">
        <ErrorState
          title={t("Couldn't load this invoice")}
          description={error.message}
          onRetry={() => void (invoiceId ? single.refetch() : list.refetch())}
        />
      </Card>,
    )
  }

  if (!invoice) {
    return bare(
      <Card className="p-6">
        <EmptyState
          icon="FileQuestion"
          title={t('Invoice not found')}
          description={t('It may have been deleted, or the link is out of date.')}
          action={
            <Link to="/invoices" className="font-action text-[13px] font-medium">
              {t('Invoices')}
            </Link>
          }
        />
      </Card>,
    )
  }

  const payable = invoice as unknown as PayableInvoice
  const allowed = invoiceActionsFor(payable, can)
  const pending = busy === invoice.id
  /* ZATCA: the issue date is printed in both calendars (MASTER §9); it is
   * stored Gregorian and only the display converts. */
  const issuedAt = extras.issuedAt ?? null
  const issuedPair = issuedAt ? formatDualDate(issuedAt) : null
  const money = invoiceMoney(invoice)
  const qrCode = extras.qrCode ?? null
  const rail = invoiceRail({ ...extras, status: invoice.status, paidHalalas: money.paidHalalas })
  const issued = invoice.status !== 'draft' && invoice.status !== 'cancelled'
  const mayCredit = issued && invoice.status !== 'credited' && canScreen('Refund-Management')

  /* Not a total — a check. Rounded the way the server rounds a subtotal so the
   * comparison cannot fail on a half-halala the server never had. */
  const lineSumHalalas = roundHalfUp(
    lines.reduce((sum, line) => sum + line.qty * lineUnitHalalas(line), 0)
  )
  const paidFromPayments = payments.reduce((sum, payment) => sum + paymentHalalas(payment), 0)
  const subtotalDisagrees =
    money.fromServer && lines.length > 0 && lineSumHalalas !== money.subtotalHalalas
  const paidDisagrees = money.fromServer && paidFromPayments !== money.paidHalalas

  const smartClass =
    'flex min-h-[52px] flex-col justify-center rounded-lg border border-border bg-card px-3.5 py-1.5 text-start ' +
    'text-[13px] font-semibold text-heading no-underline hover:border-salis-blue hover:bg-blue-tint ' +
    'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue'

  const phonePrimary = allowed.pay ? (
    <Button size="lg" disabled={pending} onClick={() => setPaying(payable)}>
      <Icon name="CreditCard" size={15} />
      {t('Record payment')}
    </Button>
  ) : allowed.issue ? (
    <Button size="lg" disabled={pending} onClick={() => void issue(payable)}>
      <Icon name="Send" size={15} />
      {t('Issue invoice')}
    </Button>
  ) : null

  if (isMobile) {
    return (
      <>
        <BillingPhoneFrame
          backTo="/invoices"
          title={invoice.id}
          code
          subtitle={`${t('Tax invoice')} · ${invoice.cust}`}
          primary={phonePrimary}
        >
          <Card
            tint={money.balanceHalalas > 0 ? 'orange' : 'blue'}
            aria-label={t('Payment status')}
            className="flex flex-col gap-2 p-4"
          >
            <InvoiceStatusBadge status={invoice.status} paymentState={paymentStateOf(invoice)} />
            <Money sar={fromHalalas(money.totalHalalas)} className="font-mono text-[32px] font-semibold text-heading" />
          </Card>
          <div className="flex flex-wrap items-center gap-2">
          {/* The page's one orange action is the next step on the rail: take
           * the money on an issued invoice, issue a draft. */}
          {/* An issued invoice is never edited: it is credited (ZATCA type
           * 381) from the credit-note screen, which raises the note. */}
          {mayCredit ? (
            <Button variant="secondary" onClick={() => navigate('/refund-management')}>
              <Icon name="FilePlus" size={15} />
              {t('Credit note')}
            </Button>
          ) : null}
          {/* Chasing payment needs the notification service (Part 4), which is
              not built and has no endpoint in API_ENDPOINTS.md. Shown and
              disabled with the reason, rather than wired to nothing. */}
          <Button
            variant="secondary"
            disabled
            title={t('Reminders need the notification service, which is not built yet.')}
          >
            <Icon name="Bell" size={15} />
            {t('Send reminder')}
          </Button>
          <Button
            variant="secondary"
            onClick={() => window.open(`/invoice-print?id=${encodeURIComponent(invoice.id)}`, '_blank')}
          >
            <Icon name="Printer" size={15} />
            {t('Print')}
          </Button>
          {/* Cancel sits apart from the forward actions: it is the destructive one. */}
          {allowed.cancel ? (
            <Button variant="ghost" disabled={pending} onClick={() => void cancel(payable)}>
              <Icon name="CircleX" size={15} />
              {t('Cancel invoice')}
            </Button>
          ) : null}
        </div>

      <div className="flex flex-wrap gap-2">
        {extras.jobCardId ? (
          <Link
            to={`/job-card-detail?id=${encodeURIComponent(job.data?.id ?? extras.jobCardId)}`}
            className={smartClass}
          >
            <span className="flex items-center gap-1.5">
              <Icon name="Wrench" size={14} className="text-link" />
              {t('Job card')}
            </span>
            {job.data?.id ? (
              <span dir="ltr" className="font-mono text-xs font-medium text-muted">
                {job.data.id}
              </span>
            ) : null}
          </Link>
        ) : null}
        <button
          type="button"
          className={smartClass}
          onClick={() => document.getElementById(chatterId)?.scrollIntoView({ block: 'start' })}
        >
          <span className="flex items-center gap-1.5">
            <Icon name="CreditCard" size={14} className="text-link" />
            {t('Payments')}
          </span>
          <span dir="ltr" className="font-mono text-xs font-medium text-muted">
            {payments.length}
          </span>
        </button>
        {mayViewLedger ? (
          <button type="button" className={smartClass} onClick={() => setTab('journal')}>
            <span className="flex items-center gap-1.5">
              <Icon name="BookOpen" size={14} className="text-link" />
              {t('Journal items')}
            </span>
            {journal.data ? (
              <span dir="ltr" className="font-mono text-xs font-medium text-muted">
                {entries.length}
              </span>
            ) : null}
          </button>
        ) : null}
      </div>

      <div className="flex flex-wrap items-start gap-5">
        <Card className="flex min-w-0 flex-[999_1_560px] flex-col gap-5 p-5 desktop:px-6">
          <dl className={cn('m-0 grid gap-x-8 gap-y-3.5 text-sm', isMobile ? 'grid-cols-1' : 'grid-cols-2')}>
            <KeyValue label={t('Customer')}>{invoice.cust}</KeyValue>
            <KeyValue label={t('Invoice date')}>
              {issuedPair ? (
                <>
                  <span lang="ar" className="block">{issuedPair.hijri}</span>
                  <span lang="en" dir="ltr" className="block text-xs font-normal text-muted">
                    {issuedPair.gregorian}
                  </span>
                </>
              ) : (
                <span className="text-muted">{t('Not yet issued')}</span>
              )}
            </KeyValue>
            <KeyValue label={t('Due date')}>{t(invoice.due)}</KeyValue>
            <KeyValue label={t('ZATCA')}>{t(zatcaLabel(invoice.status, extras.zatcaStatus))}</KeyValue>
          </dl>

          <Tabs value={tab} onChange={setTab}>
            <TabList label="Invoice tabs">
              <Tab id="lines">{t('Line items')}</Tab>
              <Tab id="journal">{t('Journal items')}</Tab>
              <Tab id="zatca">{t('ZATCA')}</Tab>
              <Tab id="other">{t('Other info')}</Tab>
            </TabList>

            <TabPanel id="lines" className="flex flex-col gap-4 pt-4">
              <LinesTable lines={lines} rtl={rtl} isMobile={isMobile} />
              {!serverId && lines.length > 0 ? (
                <p className="m-0 text-xs text-muted">
                  {t(
                    'The design fixtures carry one unattributed set of line items. Set VITE_API_URL to see this invoice’s own lines.'
                  )}
                </p>
              ) : null}

              {subtotalDisagrees ? (
                <Notice>
                  {t('These lines total')}{' '}
                  <Money sar={fromHalalas(lineSumHalalas)} className="font-semibold" />{' '}
                  {t('but the server holds a subtotal of')}{' '}
                  <Money sar={fromHalalas(money.subtotalHalalas)} className="font-semibold" />
                  {'. '}
                  {t('The server’s figure is the invoice; the difference is reported, not reconciled here.')}
                </Notice>
              ) : null}

              <div className="flex w-full max-w-[420px] flex-col gap-2 self-end">
                {money.fromServer ? (
                  <>
                    <SummaryRow label={t('Subtotal')} halalas={money.subtotalHalalas} />
                    {money.discountHalalas > 0 ? (
                      <SummaryRow label={t('Discount')} halalas={-money.discountHalalas} />
                    ) : null}
                    {/* Its own line (MASTER §9), in the same `… SAR` form as
                        every other amount (see `Money`). */}
                    <SummaryRow label={t('VAT 15%')} halalas={money.taxHalalas} />
                  </>
                ) : (
                  <p className="m-0 text-xs text-muted">
                    {t('The subtotal and VAT split is computed by the API. Set VITE_API_URL to see it.')}
                  </p>
                )}
                <div className="flex justify-between border-0 border-t border-solid border-border pt-2 text-base font-bold text-heading">
                  <span>{t('Total')}</span>
                  <Money sar={fromHalalas(money.totalHalalas)} className="font-bold" />
                </div>
                <SummaryRow label={t('Paid')} halalas={-money.paidHalalas} muted />
                <div className="flex justify-between border-0 border-t border-solid border-border pt-2 text-base font-bold">
                  {/* Outstanding money is orange; settled is brand blue. */}
                  <span className={money.balanceHalalas > 0 ? 'text-orange-ink' : 'text-heading'}>
                    {t('Amount due')}
                  </span>
                  <Money
                    sar={fromHalalas(money.balanceHalalas)}
                    className={
                      money.balanceHalalas > 0 ? 'text-lg font-bold text-orange-ink' : 'text-lg font-bold text-salis-blue'
                    }
                  />
                </div>
                {paidDisagrees ? (
                  <p className="m-0 text-xs text-orange-ink">
                    {t('The payments listed do not add up to the paid figure on the invoice.')}
                  </p>
                ) : null}
              </div>
            </TabPanel>

            <TabPanel id="journal" className="pt-4">
              {/* The ledger behind the invoice, read from the server's own
                  document read: the entries the invoice posted and the
                  accounts each one moved — the depth a bookkeeper reads a
                  journal items tab at. */}
              <JournalItemsPanel kind="invoice" documentId={serverId} />
            </TabPanel>

            <TabPanel id="zatca" className="flex flex-col gap-4 pt-4">
              <dl className={cn('m-0 grid gap-x-8 gap-y-3.5 text-sm', isMobile ? 'grid-cols-1' : 'grid-cols-2')}>
                <KeyValue label={t('Status')}>{t(zatcaLabel(invoice.status, extras.zatcaStatus))}</KeyValue>
                <KeyValue label={t('Profile')}>
                  {extras.zatcaProfile ? t(extras.zatcaProfile === 'standard' ? 'Standard (B2B)' : 'Simplified (B2C)') : '—'}
                </KeyValue>
                <KeyValue label={t('UUID')}>
                  {extras.zatcaUuid ? <span dir="ltr" className="break-all font-mono text-xs">{extras.zatcaUuid}</span> : '—'}
                </KeyValue>
                <KeyValue label={t('Invoice counter (ICV)')}>
                  {extras.icv != null ? <span dir="ltr" className="font-mono">{extras.icv}</span> : '—'}
                </KeyValue>
              </dl>
              {extras.zatcaStatus ? null : (
                <p className="m-0 text-xs text-muted">
                  {invoice.status === 'draft'
                    ? t('A draft is not submitted to ZATCA. It is signed and submitted when it is issued.')
                    : t('Issued without a ZATCA Phase 2 certificate: this invoice carries the Phase 1 QR only and was not submitted for clearance or reporting.')}
                </p>
              )}
              <div className="flex items-start gap-3 rounded-lg border border-border p-4">
                {qrCode ? (
                  <InvoiceQr payload={qrCode} size={96} />
                ) : (
                  <span className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded border border-dashed border-border-strong bg-inset text-muted">
                    <Icon name="QrCode" size={28} />
                  </span>
                )}
                <div className="min-w-0">
                  <p className="m-0 text-xs leading-[1.5] text-body">
                    {t('ZATCA-compliant e-invoice. Scan the QR to verify with the tax authority.')}
                  </p>
                  {qrCode ? (
                    <p className="m-0 mt-1.5 truncate font-mono text-xs text-muted" dir="ltr" title={qrCode}>
                      {qrCode}
                    </p>
                  ) : (
                    <p className="m-0 mt-1.5 text-xs text-muted">
                      {t('The QR payload is assigned when the invoice is issued.')}
                    </p>
                  )}
                </div>
              </div>
            </TabPanel>

            <TabPanel id="other" className="pt-4">
              <dl className={cn('m-0 grid gap-x-8 gap-y-3.5 text-sm', isMobile ? 'grid-cols-1' : 'grid-cols-2')}>
                <KeyValue label={t('Estimate')}>
                  {extras.estimateId && canScreen('EstimateDetail') ? (
                    <MonoId id={extras.estimateId} to={`/estimate-detail?id=${encodeURIComponent(extras.estimateId)}`} />
                  ) : extras.estimateId ? (
                    <MonoId id={extras.estimateId} />
                  ) : (
                    '—'
                  )}
                </KeyValue>
                <KeyValue label={t('Credited')}>
                  {money.fromServer ? <Money sar={fromHalalas(extras.creditedHalalas ?? 0)} /> : '—'}
                </KeyValue>
                <KeyValue label={t('Created')}>
                  {extras._createdAt ? (
                    <span dir="ltr" className="font-mono text-xs">{formatDate(extras._createdAt, language, DATE_TIME)}</span>
                  ) : '—'}
                </KeyValue>
                <KeyValue label={t('Last updated')}>
                  {extras._updatedAt ? (
                    <span dir="ltr" className="font-mono text-xs">{formatDate(extras._updatedAt, language, DATE_TIME)}</span>
                  ) : '—'}
                </KeyValue>
              </dl>
            </TabPanel>
          </Tabs>
          <MatchedPayments matched={invoice.matchedPayments ?? []} paymentState={paymentStateOf(invoice)} />
        </Card>

        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          <Card
            tint={money.balanceHalalas > 0 ? 'orange' : 'blue'}
            aria-label={t('Payment status')}
            className="flex flex-col gap-2 p-5"
          >
            <div className="flex items-center justify-between gap-3">
              <InvoiceStatusBadge status={invoice.status} paymentState={paymentStateOf(invoice)} />
              <Money
                sar={fromHalalas(money.balanceHalalas)}
                className={money.balanceHalalas > 0 ? 'text-2xl font-bold text-orange-ink' : 'text-2xl font-bold text-salis-blue'}
              />
            </div>
            <p className="m-0 text-xs text-muted">
              {money.fromServer ? t('Balance on the invoice, as the server holds it.') : t('The balance is computed by the API. Set VITE_API_URL to see it.')}
            </p>
          </Card>
          <Card id={chatterId} className="flex flex-col gap-1 p-5">
            <h2 className="m-0 mb-1.5 font-display text-base font-bold text-heading">
              <Bilingual en="Activity" ar="السجل" />
            </h2>
            <Chatter
              payments={payments}
              invoice={invoice}
              extras={extras}
              rtl={rtl}
              language={language}
            />
          </Card>
        </aside>
      </div>

        </BillingPhoneFrame>
        {paying ? (
          <RecordPaymentModal invoice={paying} open onClose={() => setPaying(null)} />
      ) : null}
      </>
    )
  }

  return (
    <div className="flex max-w-[1280px] flex-col gap-5">
      <AccountingMenu active="customers" />

      {isMobile ? (
        <BackLink to="/invoices" label="Invoices" />
      ) : (
        <BreadcrumbNav
          items={[{ label: 'Invoices', to: '/invoices' }, { label: invoice.id }]}
        />
      )}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1
            className={cn(
              'm-0 flex flex-wrap items-baseline gap-x-3 font-display font-bold text-heading',
              isMobile ? 'text-2xl leading-8' : 'text-[26px] leading-[34px]'
            )}
          >
            <span>{t('Customer invoice')}</span>
            <span dir="ltr" className={cn('font-mono', isMobile ? 'text-xl' : 'text-[22px]')}>
              {invoice.id}
            </span>
          </h1>
          <p className="m-0 flex flex-wrap items-center gap-2 text-sm text-muted">
            <Bilingual en="Tax invoice" ar="فاتورة ضريبية" inline />
            <span aria-hidden="true">·</span>
            <span>{invoice.cust}</span>
            <InvoiceStatusBadge status={invoice.status} paymentState={paymentStateOf(invoice)} />
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* The page's one orange action is the next step on the rail: take
           * the money on an issued invoice, issue a draft. */}
          {allowed.pay ? (
            <Button disabled={pending} onClick={() => setPaying(payable)}>
              <Icon name="CreditCard" size={15} />
              {t('Record payment')}
            </Button>
          ) : null}
          {allowed.issue ? (
            <Button disabled={pending} onClick={() => void issue(payable)}>
              <Icon name="Send" size={15} />
              {t('Issue invoice')}
            </Button>
          ) : null}
          {/* An issued invoice is never edited: it is credited (ZATCA type
           * 381) from the credit-note screen, which raises the note. */}
          {mayCredit ? (
            <Button variant="secondary" onClick={() => navigate('/refund-management')}>
              <Icon name="FilePlus" size={15} />
              {t('Credit note')}
            </Button>
          ) : null}
          {/* Chasing payment needs the notification service (Part 4), which is
              not built and has no endpoint in API_ENDPOINTS.md. Shown and
              disabled with the reason, rather than wired to nothing. */}
          <Button
            variant="secondary"
            disabled
            title={t('Reminders need the notification service, which is not built yet.')}
          >
            <Icon name="Bell" size={15} />
            {t('Send reminder')}
          </Button>
          <Button
            variant="secondary"
            onClick={() => window.open(`/invoice-print?id=${encodeURIComponent(invoice.id)}`, '_blank')}
          >
            <Icon name="Printer" size={15} />
            {t('Print')}
          </Button>
          {/* Cancel sits apart from the forward actions: it is the destructive one. */}
          {allowed.cancel ? (
            <Button variant="ghost" disabled={pending} onClick={() => void cancel(payable)}>
              <Icon name="CircleX" size={15} />
              {t('Cancel invoice')}
            </Button>
          ) : null}
        </div>
      </div>

      {rail && !isMobile ? <WorkflowStepper stages={rail.stages} current={rail.current} /> : null}

      <div className="flex flex-wrap gap-2">
        {extras.jobCardId ? (
          <Link
            to={`/job-card-detail?id=${encodeURIComponent(job.data?.id ?? extras.jobCardId)}`}
            className={smartClass}
          >
            <span className="flex items-center gap-1.5">
              <Icon name="Wrench" size={14} className="text-link" />
              {t('Job card')}
            </span>
            {job.data?.id ? (
              <span dir="ltr" className="font-mono text-xs font-medium text-muted">
                {job.data.id}
              </span>
            ) : null}
          </Link>
        ) : null}
        <button
          type="button"
          className={smartClass}
          onClick={() => document.getElementById(chatterId)?.scrollIntoView({ block: 'start' })}
        >
          <span className="flex items-center gap-1.5">
            <Icon name="CreditCard" size={14} className="text-link" />
            {t('Payments')}
          </span>
          <span dir="ltr" className="font-mono text-xs font-medium text-muted">
            {payments.length}
          </span>
        </button>
        {mayViewLedger ? (
          <button type="button" className={smartClass} onClick={() => setTab('journal')}>
            <span className="flex items-center gap-1.5">
              <Icon name="BookOpen" size={14} className="text-link" />
              {t('Journal items')}
            </span>
            {journal.data ? (
              <span dir="ltr" className="font-mono text-xs font-medium text-muted">
                {entries.length}
              </span>
            ) : null}
          </button>
        ) : null}
      </div>

      <div className="flex flex-wrap items-start gap-5">
        <Card className="flex min-w-0 flex-[999_1_560px] flex-col gap-5 p-5 desktop:px-6">
          <dl className={cn('m-0 grid gap-x-8 gap-y-3.5 text-sm', isMobile ? 'grid-cols-1' : 'grid-cols-2')}>
            <KeyValue label={t('Customer')}>{invoice.cust}</KeyValue>
            <KeyValue label={t('Invoice date')}>
              {issuedPair ? (
                <>
                  <span lang="ar" className="block">{issuedPair.hijri}</span>
                  <span lang="en" dir="ltr" className="block text-xs font-normal text-muted">
                    {issuedPair.gregorian}
                  </span>
                </>
              ) : (
                <span className="text-muted">{t('Not yet issued')}</span>
              )}
            </KeyValue>
            <KeyValue label={t('Due date')}>{t(invoice.due)}</KeyValue>
            <KeyValue label={t('ZATCA')}>{t(zatcaLabel(invoice.status, extras.zatcaStatus))}</KeyValue>
          </dl>

          <Tabs value={tab} onChange={setTab}>
            <TabList label="Invoice tabs">
              <Tab id="lines">{t('Line items')}</Tab>
              <Tab id="journal">{t('Journal items')}</Tab>
              <Tab id="zatca">{t('ZATCA')}</Tab>
              <Tab id="other">{t('Other info')}</Tab>
            </TabList>

            <TabPanel id="lines" className="flex flex-col gap-4 pt-4">
              <LinesTable lines={lines} rtl={rtl} isMobile={isMobile} />
              {!serverId && lines.length > 0 ? (
                <p className="m-0 text-xs text-muted">
                  {t(
                    'The design fixtures carry one unattributed set of line items. Set VITE_API_URL to see this invoice’s own lines.'
                  )}
                </p>
              ) : null}

              {subtotalDisagrees ? (
                <Notice>
                  {t('These lines total')}{' '}
                  <Money sar={fromHalalas(lineSumHalalas)} className="font-semibold" />{' '}
                  {t('but the server holds a subtotal of')}{' '}
                  <Money sar={fromHalalas(money.subtotalHalalas)} className="font-semibold" />
                  {'. '}
                  {t('The server’s figure is the invoice; the difference is reported, not reconciled here.')}
                </Notice>
              ) : null}

              <div className="flex w-full max-w-[420px] flex-col gap-2 self-end">
                {money.fromServer ? (
                  <>
                    <SummaryRow label={t('Subtotal')} halalas={money.subtotalHalalas} />
                    {money.discountHalalas > 0 ? (
                      <SummaryRow label={t('Discount')} halalas={-money.discountHalalas} />
                    ) : null}
                    {/* Its own line (MASTER §9), in the same `… SAR` form as
                        every other amount (see `Money`). */}
                    <SummaryRow label={t('VAT 15%')} halalas={money.taxHalalas} />
                  </>
                ) : (
                  <p className="m-0 text-xs text-muted">
                    {t('The subtotal and VAT split is computed by the API. Set VITE_API_URL to see it.')}
                  </p>
                )}
                <div className="flex justify-between border-0 border-t border-solid border-border pt-2 text-base font-bold text-heading">
                  <span>{t('Total')}</span>
                  <Money sar={fromHalalas(money.totalHalalas)} className="font-bold" />
                </div>
                <SummaryRow label={t('Paid')} halalas={-money.paidHalalas} muted />
                <div className="flex justify-between border-0 border-t border-solid border-border pt-2 text-base font-bold">
                  {/* Outstanding money is orange; settled is brand blue. */}
                  <span className={money.balanceHalalas > 0 ? 'text-orange-ink' : 'text-heading'}>
                    {t('Amount due')}
                  </span>
                  <Money
                    sar={fromHalalas(money.balanceHalalas)}
                    className={
                      money.balanceHalalas > 0 ? 'text-lg font-bold text-orange-ink' : 'text-lg font-bold text-salis-blue'
                    }
                  />
                </div>
                {paidDisagrees ? (
                  <p className="m-0 text-xs text-orange-ink">
                    {t('The payments listed do not add up to the paid figure on the invoice.')}
                  </p>
                ) : null}
              </div>
            </TabPanel>

            <TabPanel id="journal" className="pt-4">
              {/* The ledger behind the invoice, read from the server's own
                  document read: the entries the invoice posted and the
                  accounts each one moved — the depth a bookkeeper reads a
                  journal items tab at. */}
              <JournalItemsPanel kind="invoice" documentId={serverId} />
            </TabPanel>

            <TabPanel id="zatca" className="flex flex-col gap-4 pt-4">
              <dl className={cn('m-0 grid gap-x-8 gap-y-3.5 text-sm', isMobile ? 'grid-cols-1' : 'grid-cols-2')}>
                <KeyValue label={t('Status')}>{t(zatcaLabel(invoice.status, extras.zatcaStatus))}</KeyValue>
                <KeyValue label={t('Profile')}>
                  {extras.zatcaProfile ? t(extras.zatcaProfile === 'standard' ? 'Standard (B2B)' : 'Simplified (B2C)') : '—'}
                </KeyValue>
                <KeyValue label={t('UUID')}>
                  {extras.zatcaUuid ? <span dir="ltr" className="break-all font-mono text-xs">{extras.zatcaUuid}</span> : '—'}
                </KeyValue>
                <KeyValue label={t('Invoice counter (ICV)')}>
                  {extras.icv != null ? <span dir="ltr" className="font-mono">{extras.icv}</span> : '—'}
                </KeyValue>
              </dl>
              {extras.zatcaStatus ? null : (
                <p className="m-0 text-xs text-muted">
                  {invoice.status === 'draft'
                    ? t('A draft is not submitted to ZATCA. It is signed and submitted when it is issued.')
                    : t('Issued without a ZATCA Phase 2 certificate: this invoice carries the Phase 1 QR only and was not submitted for clearance or reporting.')}
                </p>
              )}
              <div className="flex items-start gap-3 rounded-lg border border-border p-4">
                {qrCode ? (
                  <InvoiceQr payload={qrCode} size={96} />
                ) : (
                  <span className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded border border-dashed border-border-strong bg-inset text-muted">
                    <Icon name="QrCode" size={28} />
                  </span>
                )}
                <div className="min-w-0">
                  <p className="m-0 text-xs leading-[1.5] text-body">
                    {t('ZATCA-compliant e-invoice. Scan the QR to verify with the tax authority.')}
                  </p>
                  {qrCode ? (
                    <p className="m-0 mt-1.5 truncate font-mono text-xs text-muted" dir="ltr" title={qrCode}>
                      {qrCode}
                    </p>
                  ) : (
                    <p className="m-0 mt-1.5 text-xs text-muted">
                      {t('The QR payload is assigned when the invoice is issued.')}
                    </p>
                  )}
                </div>
              </div>
            </TabPanel>

            <TabPanel id="other" className="pt-4">
              <dl className={cn('m-0 grid gap-x-8 gap-y-3.5 text-sm', isMobile ? 'grid-cols-1' : 'grid-cols-2')}>
                <KeyValue label={t('Estimate')}>
                  {extras.estimateId && canScreen('EstimateDetail') ? (
                    <MonoId id={extras.estimateId} to={`/estimate-detail?id=${encodeURIComponent(extras.estimateId)}`} />
                  ) : extras.estimateId ? (
                    <MonoId id={extras.estimateId} />
                  ) : (
                    '—'
                  )}
                </KeyValue>
                <KeyValue label={t('Credited')}>
                  {money.fromServer ? <Money sar={fromHalalas(extras.creditedHalalas ?? 0)} /> : '—'}
                </KeyValue>
                <KeyValue label={t('Created')}>
                  {extras._createdAt ? (
                    <span dir="ltr" className="font-mono text-xs">{formatDate(extras._createdAt, language, DATE_TIME)}</span>
                  ) : '—'}
                </KeyValue>
                <KeyValue label={t('Last updated')}>
                  {extras._updatedAt ? (
                    <span dir="ltr" className="font-mono text-xs">{formatDate(extras._updatedAt, language, DATE_TIME)}</span>
                  ) : '—'}
                </KeyValue>
              </dl>
            </TabPanel>
          </Tabs>
          <MatchedPayments matched={invoice.matchedPayments ?? []} paymentState={paymentStateOf(invoice)} />
        </Card>

        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          <Card
            tint={money.balanceHalalas > 0 ? 'orange' : 'blue'}
            aria-label={t('Payment status')}
            className="flex flex-col gap-2 p-5"
          >
            <div className="flex items-center justify-between gap-3">
              <InvoiceStatusBadge status={invoice.status} paymentState={paymentStateOf(invoice)} />
              <Money
                sar={fromHalalas(money.balanceHalalas)}
                className={money.balanceHalalas > 0 ? 'text-2xl font-bold text-orange-ink' : 'text-2xl font-bold text-salis-blue'}
              />
            </div>
            <p className="m-0 text-xs text-muted">
              {money.fromServer ? t('Balance on the invoice, as the server holds it.') : t('The balance is computed by the API. Set VITE_API_URL to see it.')}
            </p>
          </Card>
          <Card id={chatterId} className="flex flex-col gap-1 p-5">
            <h2 className="m-0 mb-1.5 font-display text-base font-bold text-heading">
              <Bilingual en="Activity" ar="السجل" />
            </h2>
            <Chatter
              payments={payments}
              invoice={invoice}
              extras={extras}
              rtl={rtl}
              language={language}
            />
          </Card>
        </aside>
      </div>

      {paying ? (
        <RecordPaymentModal invoice={paying} open onClose={() => setPaying(null)} />
      ) : null}
    </div>
  )
}

type LineRow = { desc: string; ar?: string; qty: number; part?: string; unit?: number; unitPriceHalalas?: number; kind?: string }

function LinesTable({ lines, rtl, isMobile }: { lines: readonly LineRow[]; rtl: boolean; isMobile: boolean }) {
  const { t } = usePreferences()
  if (lines.length === 0) {
    return (
      <EmptyState
        icon="List"
        title={t('No line items')}
        description={t('This invoice carries no priced lines.')}
      />
    )
  }
  if (isMobile) {
    /* Five columns in 358px wrap every word of the item name, so on a phone
     * each line reads as a small card: item and amount on top, code and
     * qty × unit price beneath. */
    return (
      <ul className="m-0 flex list-none flex-col p-0">
        {lines.map((line, index) => (
          <li key={`${line.part || line.desc}-${index}`} className="flex flex-col gap-1 border-0 border-t border-solid border-border py-3">
            <div className="flex items-start justify-between gap-3">
              <span className="min-w-0 text-sm text-body">{rtl && line.ar ? line.ar : line.desc}</span>
              <Money
                sar={fromHalalas(roundHalfUp(line.qty * lineUnitHalalas(line)))}
                className="flex-shrink-0 font-semibold text-heading"
              />
            </div>
            <div className="flex items-center justify-between gap-3 text-xs text-muted">
              <span className="font-mono" dir="ltr">{line.part || '—'}</span>
              <span className="flex items-center gap-1" dir="ltr">
                <span className="font-mono">{line.qty} ×</span>
                <Money sar={fromHalalas(lineUnitHalalas(line))} />
              </span>
            </div>
          </li>
        ))}
      </ul>
    )
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr>
            <Th align="start">{t('Item')}</Th>
            <Th align="start">{t('Code')}</Th>
            <Th align="end">{t('Qty')}</Th>
            <Th align="end">{t('Unit price')}</Th>
            <Th align="end">{t('Amount')}</Th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line, index) => (
            <tr key={`${line.part || line.desc}-${index}`}>
              <td className="border-0 border-b border-solid border-border px-2.5 py-2.5 align-top text-body">
                {rtl && line.ar ? line.ar : line.desc}
              </td>
              <td className="border-0 border-b border-solid border-border px-2.5 py-2.5 align-top">
                <span className="font-mono text-xs text-muted" dir="ltr">{line.part || '—'}</span>
              </td>
              <td className="border-0 border-b border-solid border-border px-2.5 py-2.5 text-end align-top text-body">
                <span dir="ltr" className="font-mono">{line.qty}</span>
              </td>
              <td className="border-0 border-b border-solid border-border px-2.5 py-2.5 text-end align-top">
                <Money sar={fromHalalas(lineUnitHalalas(line))} className="text-body" />
              </td>
              <td className="border-0 border-b border-solid border-border px-2.5 py-2.5 text-end align-top">
                <Money
                  sar={fromHalalas(roundHalfUp(line.qty * lineUnitHalalas(line)))}
                  className="font-semibold text-heading"
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

type PaymentRow = { date: string; method: string; ar_method?: string; ref?: string; amount?: number; amountHalalas?: number }

/** The chatter, from what the records hold: each payment, the ZATCA state,
 *  the issue and the draft's creation — newest first. Nothing here is a
 *  message a person wrote; invoices have no notes endpoint, so the board's
 *  log-note and activity buttons are not drawn. */
function Chatter({
  payments,
  invoice,
  extras,
  rtl,
  language,
}: {
  payments: readonly PaymentRow[]
  invoice: { id: string; status: string }
  extras: InvoiceExtras
  rtl: boolean
  language: Parameters<typeof formatDate>[1]
}) {
  const { t } = usePreferences()
  const stamp = (value: string) => (
    <span dir="ltr" className="font-mono">{formatDate(value, language, DATE_TIME)}</span>
  )
  return (
    <ol className="m-0 flex list-none flex-col p-0">
      {payments.length === 0 ? (
        <LogEntry title={t('No payments yet')} muted>
          {t('Record one from the actions above.')}
        </LogEntry>
      ) : (
        payments.map((payment, index) => (
          <LogEntry
            key={`${payment.ref || 'payment'}-${index}`}
            title={
              <>
                {t('Payment recorded')}{' '}
                {payment.ref ? <span dir="ltr" className="font-mono">{payment.ref}</span> : null}
              </>
            }
          >
            <Money sar={fromHalalas(paymentHalalas(payment))} className="font-semibold text-heading" />
            {' · '}
            {rtl && payment.ar_method ? payment.ar_method : t(payment.method)}
            {' · '}
            <span dir="ltr" className="font-mono">{t(payment.date)}</span>
          </LogEntry>
        ))
      )}
      {extras.zatcaStatus ? (
        <LogEntry title={t(zatcaLabel(invoice.status, extras.zatcaStatus))}>
          {extras.zatcaUuid ? (
            <>
              UUID <span dir="ltr" className="font-mono">{extras.zatcaUuid}</span>
            </>
          ) : null}
        </LogEntry>
      ) : null}
      {extras.issuedAt ? (
        <LogEntry
          title={invoice.status === 'pending_clearance' ? t('Issued, awaiting ZATCA clearance') : t('Issued and posted')}
        >
          {stamp(extras.issuedAt)}
        </LogEntry>
      ) : null}
      {extras._createdAt ? <LogEntry title={t('Draft created')}>{stamp(extras._createdAt)}</LogEntry> : null}
    </ol>
  )
}

function LogEntry({ title, children, muted }: { title: ReactNode; children?: ReactNode; muted?: boolean }) {
  return (
    <li className="flex flex-col gap-0.5 border-0 border-b border-solid border-border py-2.5 text-[13px] last:border-b-0">
      <strong className={muted ? 'font-semibold text-muted' : 'font-semibold text-heading'}>{title}</strong>
      {children ? <span className="text-muted">{children}</span> : null}
    </li>
  )
}

function KeyValue({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold text-muted">{label}</dt>
      <dd className="m-0 mt-0.5 font-semibold text-heading">{children}</dd>
    </div>
  )
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <p
      role="status"
      className="m-0 flex flex-wrap items-center gap-1.5 rounded-lg border border-orange-tint-border bg-orange-tint px-3 py-2 text-[13px] text-orange-ink"
    >
      <Icon name="AlertTriangle" size={15} className="flex-shrink-0 text-salis-orange-ink" />
      {children}
    </p>
  )
}

function Th({ children, align }: { children: ReactNode; align: 'start' | 'end' }) {
  return (
    <th
      scope="col"
      className={cn(
        'border-0 border-b border-solid border-border px-2.5 py-2.5 text-xs font-semibold text-muted',
        align === 'end' ? 'text-end' : 'text-start'
      )}
    >
      {children}
    </th>
  )
}

/** The payments matched against this invoice's move in Accounting (finance
 *  F1-07): each with the amount it settled, its journal and its own state,
 *  under the invoice's payment state. Renders nothing for an invoice with no
 *  move yet or no match — the chatter above still lists every payment taken. */
function MatchedPayments({
  matched,
  paymentState,
}: {
  matched: readonly { paymentId: string; amountHalalas: number; paymentDate: string; state: string; journalCode: string | null }[]
  paymentState: string | null
}) {
  const { t } = usePreferences()
  if (matched.length === 0) return null
  return (
    <div className="border-t border-border">
      <div className="flex items-center justify-between gap-3 px-[18px] py-[13px]">
        <p className="font-display text-sm font-bold text-heading">{t('Matched in Accounting')}</p>
        <PaymentStateChip state={paymentState} />
      </div>
      <div className="flex flex-col">
        {matched.map((payment) => (
          <div key={payment.paymentId} className="flex items-center gap-3 border-t border-border px-[18px] py-3">
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[12px] text-heading" dir="ltr">
                {payment.journalCode ?? '—'} · {payment.paymentDate}
              </p>
            </div>
            <AccountPaymentStateChip state={payment.state} />
            <Money sar={fromHalalas(payment.amountHalalas)} className="font-semibold text-heading" />
          </div>
        ))}
      </div>
    </div>
  )
}
