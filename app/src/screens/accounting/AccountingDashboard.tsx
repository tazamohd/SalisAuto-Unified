// Design: project/finance-flow/Dashboard.dc.html
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { DatePill } from '@/components/ui/DatePill'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { WorkflowStepper } from '@/components/ui/WorkflowStepper'
import { financeReports, isLive, payablesApi } from '@/data/repository'
import { dailyCloseApi, dailyCloseKey } from '@/data/repository/apis-daily-close'
import { usePagedCollection } from '@/data/useCollection'
import { cn } from '@/lib/cn'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { AccountingMenu } from './AccountingMenu'
import { useInvoicesSummary } from './useFinanceReports'

/** The accounting dashboard (board 08): one card per journal — customer
 *  invoices, vendor bills, bank, card clearing, the branch cash box and
 *  miscellaneous entries — over the month-close rail.
 *
 *  Every figure is one the server already computes; the client adds up no
 *  page of rows. Each card reads its own endpoint and carries its own
 *  loading, error and not-configured state, so one unreachable journal does
 *  not blank the other five:
 *
 *  - customer invoices — `GET /invoices/summary` (`outstandingHalalas`, and
 *    the per-status counts with a balance left);
 *  - vendor bills — `GET /accounting/supplier-bills/summary` (open count,
 *    outstanding, overdue, due in the next seven days);
 *  - bank — the `bank-statements` collection, `filter[matched]=false`, whose
 *    page total is the server's count of lines still to reconcile;
 *  - card clearing and cash box — `GET /daily-close` for the active branch:
 *    today's card takings, the expected cash and whether the day is closed;
 *  - miscellaneous — the `journal-entries` collection, `filter[status]=draft`.
 *
 *  What the board draws and the API cannot supply is left out rather than
 *  filled: overdue customer invoices (the summary has no due-date split, see
 *  `AccountsReceivable`), the bank ledger and last-statement balances,
 *  acquirer payouts and fees, other branches' cash boxes, depreciation due,
 *  and month-close progress — there is no period-close record, so the rail
 *  marks no step current and says so. */

/** The month-close steps, in the names Main.dc.html and this board share. */
export const MONTH_CLOSE_STAGES = [
  'Bank rec',
  'AR / AP review',
  'Accruals & depreciation',
  'VAT return',
  'Lock date',
] as const

/** Where each step is done. There is no lock-date screen, so that step is a
 *  named step without a link. */
/** Invoice statuses still owed by a customer (issued, not settled). Drafts,
 *  clearance-pending, rejected, cancelled and credited ones are not. */
const COLLECTIBLE: ReadonlySet<string> = new Set(['unpaid', 'partial', 'overdue'])

const MONTH_CLOSE_HREFS: Partial<Record<string, string>> = {
  'Bank rec': '/bank-reconciliation',
  'AR / AP review': '/accounts-receivable',
  'Accruals & depreciation': '/journal-entries',
  'VAT return': '/tax-management',
}

const LINK_BASE =
  'inline-flex h-11 items-center justify-center rounded-md px-5 text-[14px] font-semibold no-underline ' +
  'transition-colors duration-200 motion-reduce:transition-none ' +
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue'

/** A card action that navigates: a link, drawn as the design's button. */
function CardLink({ to, children, primary }: { to: string; children: ReactNode; primary?: boolean }) {
  return (
    <Link
      to={to}
      className={cn(
        LINK_BASE,
        primary
          ? 'bg-salis-orange text-on-orange hover:brightness-[.96]'
          : 'border border-border bg-card text-body hover:border-salis-blue hover:bg-page'
      )}
    >
      {children}
    </Link>
  )
}

/** One label/value line of a journal card. `attention` is the board's
 *  orange-ink row: the figure that needs someone. */
function Row({ label, children, attention }: { label: string; children: ReactNode; attention?: boolean }) {
  return (
    <dl className="m-0">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <dt className={cn(attention ? 'font-semibold text-orange-ink' : 'text-body')}>{label}</dt>
        <dd className={cn('m-0 font-mono font-semibold', attention ? 'text-orange-ink' : 'text-heading')}>
          {children}
        </dd>
      </div>
    </dl>
  )
}

/** A count, mono and pinned LTR like every figure on the board. A total the
 *  server stopped counting at its ceiling reads "5000+", never as exact. */
function Count({ value, lowerBound }: { value: number; lowerBound?: boolean }) {
  return (
    <span dir="ltr">
      {value}
      {lowerBound ? '+' : null}
    </span>
  )
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <p className="m-0 flex items-start gap-2 text-sm text-body">
      <Icon name="Info" size={16} className="mt-0.5 flex-shrink-0 text-muted" />
      {children}
    </p>
  )
}

interface JournalCardProps {
  title: string
  /** The journal's short code, as the board prints it beside the title. */
  code: string
  kind: string
  attention?: boolean
  actions?: ReactNode
  children: ReactNode
}

function JournalCard({ title, code, kind, attention, actions, children }: JournalCardProps) {
  const { t } = usePreferences()
  return (
    <Card
      padded
      className={cn('flex flex-col gap-4', attention && 'border-salis-orange')}
      role="region"
      aria-label={t(title)}
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="m-0 flex flex-col text-base font-bold text-heading">
          {t(title)}
          <span dir="ltr" className="font-mono text-xs font-semibold text-muted">
            {code}
          </span>
        </h2>
        <StatusChip tone="neutral">{t(kind)}</StatusChip>
      </div>
      <div className="m-0 flex flex-1 flex-col gap-3">{children}</div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </Card>
  )
}

/** The three non-figure states a card body can be in, or null when the
 *  figures are ready. A plain function (it takes `t`), not a component, so a
 *  card can fall through to its figures with `??`. */
function cardState(
  t: (key: string) => string,
  { loading, error, onRetry, live }: { loading: boolean; error: unknown; onRetry: () => void; live: boolean },
): ReactNode | null {
  if (!live) return <Notice>{t('This journal is read from the live API. Set VITE_API_URL to run it against the API.')}</Notice>
  if (loading) return <Loading rows={2} />
  if (error) return <ErrorState title={t("Couldn't load this")} onRetry={onRetry} />
  return null
}

function CustomerInvoicesCard() {
  const { t } = usePreferences()
  const summary = useInvoicesSummary({})
  const state = cardState(t, {
    loading: summary.isLoading,
    error: summary.error,
    onRetry: () => void summary.refetch(),
    live: financeReports !== null,
  })
  const data = summary.data
  /* Only issued invoices are collectible: the headline `outstandingHalalas`
   * sums every status, drafts and cancelled ones included. */
  const collectible = data ? data.byStatus.filter((s) => COLLECTIBLE.has(s.status) && s.outstandingHalalas > 0) : []
  const openCount = collectible.reduce((n, s) => n + s.count, 0)
  const toCollect = collectible.reduce((sum, s) => sum + s.outstandingHalalas, 0)
  return (
    <JournalCard
      title="Customer invoices"
      code="INV"
      kind="Sales"
      actions={
        <>
          <CardLink to="/invoices">{t('Invoices')}</CardLink>
          <CardLink to="/accounts-receivable">{t('Aging')}</CardLink>
        </>
      }
    >
      {state ??
        (data ? (
          <>
            <Row label={`${t('To collect')} (${openCount})`}>
              <Money halalas={toCollect} />
            </Row>
            <Row label={t('Collected')}>
              <Money halalas={data.paidHalalas} />
            </Row>
          </>
        ) : null)}
    </JournalCard>
  )
}

function VendorBillsCard() {
  const { t } = usePreferences()
  const live = isLive && payablesApi !== null
  const summary = useQuery({
    queryKey: ['payables-summary'],
    queryFn: () => payablesApi!.summary(),
    enabled: live,
    retry: false,
  })
  const data = summary.data
  const state = cardState(t, {
    loading: summary.isLoading,
    error: summary.error,
    onRetry: () => void summary.refetch(),
    live,
  })
  return (
    <JournalCard
      title="Vendor bills"
      code="BILL"
      kind="Purchase"
      attention={Boolean(data && data.overdueHalalas > 0)}
      actions={<CardLink to="/accounts-payable">{t('Bills')}</CardLink>}
    >
      {state ??
        (data ? (
          <>
            <Row label={`${t('To pay')} (${data.openCount})`}>
              <Money halalas={data.outstandingHalalas} />
            </Row>
            <Row label={t('Overdue')} attention={data.overdueHalalas > 0}>
              <Money halalas={data.overdueHalalas} />
            </Row>
            <Row label={t('Due this week')}>
              <Money halalas={data.dueNext7DaysHalalas} />
            </Row>
          </>
        ) : null)}
    </JournalCard>
  )
}

function BankCard() {
  const { t } = usePreferences()
  const all = usePagedCollection('bankStatements', { page: 1, pageSize: 1 })
  const open = usePagedCollection('bankStatements', { page: 1, pageSize: 1, filter: { matched: false } })
  const toReconcile = open.data?.page.total ?? 0
  const state = cardState(t, {
    loading: all.isLoading || open.isLoading,
    error: all.error ?? open.error,
    onRetry: () => {
      void all.refetch()
      void open.refetch()
    },
    live: true,
  })
  return (
    <JournalCard
      title="Bank"
      code="BNK"
      kind="Bank"
      attention={toReconcile > 0}
      actions={
        <CardLink to="/bank-reconciliation" primary>
          {t('Reconcile')}
        </CardLink>
      }
    >
      {state ??
        (all.data && open.data ? (
          all.data.page.total === 0 ? (
            <EmptyState
              icon="Landmark"
              title="No bank statements yet"
              description="No bank statement lines have been imported yet."
            />
          ) : (
            <>
              <Row label={t('Statement lines')}>
                <Count value={all.data.page.total} lowerBound={all.data.page.totalIsLowerBound} />
              </Row>
              <Row label={t('To reconcile')} attention={toReconcile > 0}>
                <Count value={toReconcile} lowerBound={open.data.page.totalIsLowerBound} />
              </Row>
            </>
          )
        ) : null)}
    </JournalCard>
  )
}

/** Today's cash-up for the active branch, shared by the card-clearing and
 *  cash-box cards (one request: the query key is the daily-close screen's). */
function useTodaysClose() {
  return useQuery({
    queryKey: dailyCloseKey('today'),
    queryFn: () => dailyCloseApi!.get(),
    enabled: dailyCloseApi !== null,
  })
}

function CardClearingCard() {
  const { t } = usePreferences()
  const day = useTodaysClose()
  const state = cardState(t, {
    loading: day.isLoading,
    error: day.error,
    onRetry: () => void day.refetch(),
    live: dailyCloseApi !== null,
  })
  return (
    <JournalCard title="Mada & cards" code="CARD" kind="Bank">
      {state ??
        (day.data ? (
          <Row label={t('Card takings today · this branch')}>
            <Money halalas={day.data.expected.cardHalalas} />
          </Row>
        ) : null)}
    </JournalCard>
  )
}

function CashBoxCard() {
  const { t } = usePreferences()
  const day = useTodaysClose()
  const state = cardState(t, {
    loading: day.isLoading,
    error: day.error,
    onRetry: () => void day.refetch(),
    live: dailyCloseApi !== null,
  })
  const closed = day.data?.close?.status === 'closed'
  return (
    <JournalCard
      title="Branch cash box"
      code="CSH"
      kind="Cash"
      actions={<CardLink to="/daily-close">{t('Daily close')}</CardLink>}
    >
      {state ??
        (day.data ? (
          <>
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-body">{t('This branch today')}</span>
              {closed ? (
                <StatusChip tone="done">{t('Closed')}</StatusChip>
              ) : (
                <StatusChip tone="attention">{t('Open')}</StatusChip>
              )}
            </div>
            <Row label={t('Expected cash')}>
              <Money halalas={closed && day.data.close ? day.data.close.expectedCashHalalas : day.data.expected.cashHalalas} />
            </Row>
            {day.data.close?.countedCashHalalas != null ? (
              <Row label={t('Counted cash')}>
                <Money halalas={day.data.close.countedCashHalalas} />
              </Row>
            ) : null}
          </>
        ) : null)}
    </JournalCard>
  )
}

function MiscCard() {
  const { t } = usePreferences()
  const drafts = usePagedCollection('journalEntries', { page: 1, pageSize: 1, filter: { status: 'draft' } })
  const state = cardState(t, {
    loading: drafts.isLoading,
    error: drafts.error,
    onRetry: () => void drafts.refetch(),
    live: true,
  })
  const count = drafts.data?.page.total ?? 0
  return (
    <JournalCard
      title="Miscellaneous"
      code="MISC"
      kind="General"
      actions={<CardLink to="/journal-entries">{t('Entries')}</CardLink>}
    >
      {state ??
        (drafts.data ? (
          <Row label={t('Draft entries')} attention={count > 0}>
            <Count value={count} lowerBound={drafts.data.page.totalIsLowerBound} />
          </Row>
        ) : null)}
    </JournalCard>
  )
}

/** The month whose close is due: the one before today's. */
function closingMonth(): Date {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth() - 1, 1)
}

function MonthCloseCard() {
  const { t, language } = usePreferences()
  return (
    <Card padded className="flex flex-col gap-4">
      <h2 className="m-0 flex flex-wrap items-baseline gap-2 text-base font-bold text-heading">
        {t('Month close')}
        <span className="text-sm font-semibold text-muted">{formatDate(closingMonth(), language, { month: 'long', year: 'numeric' })}</span>
      </h2>
      <WorkflowStepper stages={MONTH_CLOSE_STAGES} current="" hrefs={MONTH_CLOSE_HREFS} className="border-0 px-0 py-0" />
      <Notice>{t('Month-close progress is not recorded yet, so no step is marked done. Each step opens the screen where it is done.')}</Notice>
    </Card>
  )
}

export function AccountingDashboard() {
  const { canScreen } = useSession()
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  return (
    <div className={`flex flex-col ${isMobile ? 'gap-4' : 'gap-6'}`}>
      <AccountingMenu active="dashboard" />
      {/* The date pill is the header's trailing content on desktop; at 390px
          it would take half the title line, so on a phone it sits on its own
          line under the compact title and the journal cards follow. */}
      {isMobile ? (
        <>
          <MobilePageHeader
            icon="Calculator"
            title="Accounting dashboard"
            subtitle={t('One card per journal')}
          />
          <DatePill />
        </>
      ) : (
        <PageHeader
          title="Accounting dashboard"
          titleEn="Accounting dashboard"
          subtitle="One card per journal"
        >
          <DatePill />
        </PageHeader>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {canScreen('Invoices') ? <CustomerInvoicesCard /> : null}
        {canScreen('Accounts-Payable') ? <VendorBillsCard /> : null}
        {canScreen('BankReconciliation') ? <BankCard /> : null}
        {canScreen('Daily-Close') ? <CardClearingCard /> : null}
        {canScreen('Daily-Close') ? <CashBoxCard /> : null}
        {canScreen('JournalEntries') ? <MiscCard /> : null}
      </div>
      <MonthCloseCard />
    </div>
  )
}
