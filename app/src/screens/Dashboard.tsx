import { PriorityBadge, StatusBadge } from '@/components/ui/Badge'
import { PageHeader } from '@/components/shell/AppShell'
import { PageHeader as CompactHeader } from '@/components/ui/PageHeader'
import { ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { invoiceStatusLabel } from '@/screens/finance/invoice-status'
import { useIsMobile } from '@/lib/useMediaQuery'
import { useCollection, usePagedCollection, useWholeCollection } from '@/data/useCollection'
import { isLive } from '@/data/repository'
import { formatDate } from '@/lib/format'
import { useWorkshopTimeZone, workshopToday } from '@/lib/workshopTimeZone'
import { minuteOf } from '@/screens/workshop/schedule'
import type { RoleId } from '@/data/types'
import type { ReactNode } from 'react'
import { useRevenueMetric } from './dashboard/kpis'
import { useInvoicesSummary } from '@/screens/accounting/useFinanceReports'
import { StatusChip } from '@/components/ui/StatusChip'
import { mergeOwed, owedQuery, useIsLate } from './dashboard/outstanding-invoices'
import { MainDashboard } from './dashboard/MainDashboard'
import { MiniList, MetricCard } from '@/components/dashboard/DashboardCards'
import { ExpiryAlertsCard } from './dashboard/ExpiryAlertsCard'
import {
  ACTIVE_STATUSES,
  activeJobCount,
  jobStatusCount,
  useJobsInStatus,
  useJobStatusCounts,
  useLowStockCount,
  useOpenPurchaseOrderCount,
  useServerCount,
  WORKING_STATUSES,
} from './dashboard/role-counts'
import { StageBadge, useStuckJobs } from './workshop/StageBadge'
import { assignedFigure, useTechnicianJobSummary } from './portals/technician/technician-job-summary'

/** How many rows a role board's own glance list reads.
 *
 *  The figures above the list are the server's counts (see
 *  dashboard/role-counts.ts), so the list may be one page without making the
 *  figure a page's worth. The page size is named rather than left to the
 *  default so that the two can never be the same thing: a list read that
 *  asked for everything would let a figure computed from those rows pass for
 *  the server's count, which is exactly the bug this file had. */
const LIST_PAGE = 25
const GLANCE_ROWS = 6

/** A count, or a dash when the server has not answered with one.
 *
 *  A figure that is still loading, or that no aggregate could answer, shows a
 *  dash rather than a zero: "no records" and "not counted yet" are different
 *  facts, and a zero would claim the first. */
const figure = (value: number | undefined) => (value === undefined ? '—' : String(value))

/** Every internal staff role reaches this route (`PERMS.dashboard`); customer
 *  and supplier land on their own portal instead and never do. What each of
 *  them needs here is not the same screen with different words on it — a
 *  technician has no reason to see Total Revenue, and an accountant has no
 *  reason to see the repair bay queue. This dispatches on the signed-in
 *  role, and every branch below reads only real collections (`useCollection`
 *  / `usePagedCollection`), the same seam every other screen reads through —
 *  never a fixture number restated as if it were live. */
export function Dashboard() {
  const { role } = useSession()
  const isMobile = useIsMobile()
  const body = roleDashboard(role as RoleId)
  if (body === null) return <MainDashboard />
  return isMobile ? <RoleMobileFrame>{body}</RoleMobileFrame> : body
}

/** On a phone every role's dashboard sits under the shell's app bar and over
 *  its tab bar, as the owner's board does. The role dashboards below were not
 *  ported — they have no board — so they get the same frame the ported one
 *  has: the compact title, the page's one `h1`, over the role's content. */
function RoleMobileFrame({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-4">
      <CompactHeader title="Dashboard" titleEn="Dashboard" variant="compact" />
      {children}
    </div>
  )
}

/** The dashboard for a role that has its own, or null for the three roles
 *  with unrestricted visibility (owner, superadmin, test) — PERMS grants
 *  every other module at most a slice of this — which get the full board. */
function roleDashboard(role: RoleId): ReactNode {
  switch (role) {
    case 'manager':
      return <ManagerDashboard />
    case 'advisor':
      return <AdvisorDashboard />
    case 'technician':
      return <TechnicianDashboard />
    case 'qc':
      return <QCDashboard />
    case 'parts':
      return <PartsDashboard />
    case 'accountant':
      return <AccountantDashboard />
    case 'hr':
      return <HRDashboard />
    case 'frontdesk':
      return <FrontdeskDashboard />
    case 'callcenter':
      return <CallCenterDashboard />
    case 'procurement':
      return <ProcurementDashboard />
    default:
      return null
  }
}


/** The heading every role dashboard opens with. On a phone the title is
 *  already `RoleMobileFrame`'s compact header, so only the welcome line is
 *  left; on a desktop it is the full `PageHeader`. */
function RoleHeader() {
  const { t } = usePreferences()
  const { userName, roleMeta } = useSession()
  const isMobile = useIsMobile()
  const subtitle = (
    <>
      {t('Welcome back,')} <span className="font-semibold text-heading">{userName}</span>
    </>
  )
  return isMobile ? (
    <p className="m-0 text-copy text-muted">{subtitle}</p>
  ) : (
    <PageHeader icon={roleMeta.icon} title={t('Dashboard')} subtitle={subtitle} />
  )
}

/** The metric cards of a role dashboard. Desktop keeps the grid; a phone gets
 *  the design's horizontal strip — one card ~78% of the viewport so the next
 *  one peeks in and says the row scrolls — bleeding to the screen edge across
 *  the 16px gutter. The list under it is already a card list (`MiniList`). */
function MetricGrid({ className, children }: { className: string; children: ReactNode }) {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  if (isMobile) {
    return (
      <div
        role="region"
        aria-label={t('Metrics')}
        tabIndex={0}
        className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue [&>*]:flex-[0_0_78%] [&>*]:snap-start"
      >
        {children}
      </div>
    )
  }
  return <div className={`grid grid-cols-1 gap-6 ${className}`}>{children}</div>
}

/** The estimates staff can still decide on — the approvals inbox's own set
 *  (SAL-D2): a draft as well as one sent to the customer. The list filter is
 *  exact-match on one status, so the figure is the sum of two counts, and it
 *  stays unknown until both have answered. */
const AWAITING_APPROVAL: readonly string[] = ['draft', 'sent']

function useAwaitingApprovalCount(): number | undefined {
  const drafts = useServerCount('estimates', { filter: { status: 'draft' } })
  const sent = useServerCount('estimates', { filter: { status: 'sent' } })
  return drafts !== undefined && sent !== undefined ? drafts + sent : undefined
}

/** The cards that have waited too long at their stage, opening Blocked work,
 *  where they are listed. Not drawn for a role that cannot open that page. */
function StuckJobsCard() {
  const { t } = usePreferences()
  const { canScreen } = useSession()
  const { count } = useStuckJobs()
  if (!canScreen('Blocked-Work')) return null
  return (
    <MetricCard
      icon="AlertTriangle"
      iconTint="var(--tint-orange)"
      iconColor="var(--salis-orange)"
      label={t('Stuck jobs')}
      value={figure(count)}
      to="/blocked-work"
    />
  )
}

/** Branch Manager — floor operations rather than the financial view: what's
 *  running, who's assigned, what's waiting on a decision. */
function ManagerDashboard() {
  const { t } = usePreferences()
  const jobs = useJobsInStatus(ACTIVE_STATUSES, GLANCE_ROWS)

  /* The figures are the server's counts — every job card, every appointment,
   * every technician, every estimate awaiting a decision — not the rows this
   * browser happens to be holding. */
  const jobCounts = useJobStatusCounts()
  const appointmentCount = useServerCount('appointments')
  const technicianCount = useServerCount('technicians')
  const pendingEstimates = useAwaitingApprovalCount()

  if (jobs.isLoading) return <Loading label="Loading dashboard..." />
  if (jobs.isError) return <ErrorState description={jobs.error?.message} onRetry={() => void jobs.refetch()} />

  const activeJobs = activeJobCount(jobCounts)

  return (
    <>
      <RoleHeader />

      <MetricGrid className="sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard
          icon="Wrench"
          iconTint="var(--tint-bright)"
          iconColor="var(--salis-blue-bright)"
          label={t('Active Jobs')}
          value={figure(activeJobs)}
        />
        <MetricCard
          icon="Calendar"
          iconTint="var(--tint-blue)"
          iconColor="var(--salis-blue)"
          label={t('Scheduled Appointments')}
          value={figure(appointmentCount)}
        />
        <MetricCard
          icon="HardHat"
          iconTint="var(--tint-navy)"
          iconColor="var(--salis-navy)"
          label={t('Technicians')}
          value={figure(technicianCount)}
        />
        <MetricCard
          icon="FileText"
          iconTint="var(--tint-orange)"
          iconColor="var(--salis-orange)"
          label={t('Estimates Awaiting Approval')}
          value={figure(pendingEstimates)}
        />
        <StuckJobsCard />
      </MetricGrid>

      <MiniList
        title={t('Active Job Cards')}
        viewAllHref="/job-cards"
        rows={jobs.rows}
        emptyLabel={t('No active job cards')}
        renderRow={(job) => (
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-heading">
                {job.cust} · {job.veh}
              </p>
              <p className="font-mono text-xs text-muted">{job.id}</p>
            </div>
            <StageBadge job={job} />
          </div>
        )}
      />
    </>
  )
}

/** Service Advisor — the customer-facing queue: today's schedule, estimates
 *  waiting on a decision, and the declined lines that need a follow-up call. */
function AdvisorDashboard() {
  const { t } = usePreferences()
  const jobs = useCollection('jobs', { pageSize: LIST_PAGE })
  const estimates = useCollection('estimates', { pageSize: LIST_PAGE })

  /* The figures are the server's counts; the pending-estimate list below is
   * this page of them, which is a glance and not a worklist. */
  const jobCounts = useJobStatusCounts()
  const pendingEstimateCount = useAwaitingApprovalCount()
  const appointmentCount = useServerCount('appointments')
  const followUps = useServerCount('declinedJobs', { filter: { status: 'declined' } })

  if (jobs.isLoading) return <Loading label="Loading dashboard..." />
  if (jobs.isError) return <ErrorState description={jobs.error?.message} onRetry={() => void jobs.refetch()} />

  const pendingEstimates = (estimates.data ?? []).filter((e) => AWAITING_APPROVAL.includes(e.status))
  const activeJobs = activeJobCount(jobCounts)

  return (
    <>
      <RoleHeader />

      <MetricGrid className="sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard
          icon="Wrench"
          iconTint="var(--tint-bright)"
          iconColor="var(--salis-blue-bright)"
          label={t('Active Job Cards')}
          value={figure(activeJobs)}
        />
        <MetricCard
          icon="FileText"
          iconTint="var(--tint-orange)"
          iconColor="var(--salis-orange)"
          label={t('Pending Estimates')}
          value={figure(pendingEstimateCount)}
        />
        <MetricCard
          icon="Calendar"
          iconTint="var(--tint-blue)"
          iconColor="var(--salis-blue)"
          label={t('Scheduled Appointments')}
          value={figure(appointmentCount)}
        />
        <MetricCard
          icon="AlertTriangle"
          iconTint="var(--tint-navy)"
          iconColor="var(--salis-navy)"
          label={t('Declined — Needs Follow-up')}
          value={figure(followUps)}
        />
        <StuckJobsCard />
      </MetricGrid>

      <MiniList
        title={t('Pending Estimates')}
        viewAllHref="/estimates"
        rows={pendingEstimates}
        emptyLabel={t('No estimates awaiting a decision')}
        renderRow={(est) => (
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-heading">
                {est.cust} · {est.veh}
              </p>
              <p className="font-mono text-xs text-muted">
                {est.id} · {est.amount}
              </p>
            </div>
            <StatusBadge value={est.status} label={t(est.status)} />
          </div>
        )}
      />

      {/* The documents coming up for expiry — the daily job's list, read as
       * it stands. The manager is the one who has to act on it, so it sits
       * here and not on a screen only the owner can open. */}
      <ExpiryAlertsCard />
    </>
  )
}

/** Technician — the row-scoped feed of the jobs assigned to them (the server
 *  narrows `jobs` to `scope: 'own'` for this role; there is no client-side
 *  "my jobs" filter to write, per `TechnicianPortalMyJobs.tsx`). No revenue,
 *  no customer roster — this role holds neither. */
function TechnicianDashboard() {
  const { t } = usePreferences()
  const { rows: jobs, isLoading, isError, error, refetch } = useJobsInStatus(WORKING_STATUSES, LIST_PAGE)

  /* The server counts the technician's own job cards — the row-level security
   * leaves them only their own — so the figure is their own count, not the
   * page the browser happens to hold.
   *
   *  "My Jobs" is the *assigned* count (4.3.1): the job cards assigned to this
   *  technician that are still open, counted in SQL over every row the
   *  technician may see. It is the same figure the technician's portal board
   *  shows, from the same server answer, so the two cannot disagree. */
  const jobCounts = useJobStatusCounts()
  const summary = useTechnicianJobSummary()

  if (isLoading) return <Loading label="Loading dashboard..." />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  const inProgress = jobStatusCount(jobCounts, 'in_progress')
  const completed = jobStatusCount(jobCounts, 'completed', 'delivered')

  return (
    <>
      <RoleHeader />

      <MetricGrid className="sm:grid-cols-3">
        <MetricCard
          icon="ClipboardList"
          iconTint="var(--tint-blue)"
          iconColor="var(--salis-blue)"
          label={t('My Jobs')}
          value={assignedFigure(summary)}
        />
        <MetricCard
          icon="Wrench"
          iconTint="var(--tint-bright)"
          iconColor="var(--salis-blue-bright)"
          label={t('In Progress')}
          value={figure(inProgress)}
        />
        <MetricCard
          icon="CheckCircle"
          iconTint="var(--tint-navy)"
          iconColor="var(--salis-navy)"
          label={t('Completed')}
          value={figure(completed)}
        />
      </MetricGrid>

      <MiniList
        title={t('My Jobs')}
        viewAllHref="/technician-portal"
        rows={jobs}
        emptyLabel={t('No jobs assigned')}
        renderRow={(job) => (
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-heading">
                {job.cust} · {job.veh}
              </p>
              <p className="font-mono text-xs text-muted">{job.id}</p>
            </div>
            <StageBadge job={job} />
          </div>
        )}
      />
    </>
  )
}

/** QC Inspector — a read+approve view of the same job list (`jobcards: "va"`).
 *  The design's `stage: 'qc'` workflow value lives on the job-detail API, not
 *  on the `jobs` list row (`workshop/stages.ts`), so "awaiting QC" cannot be
 *  counted from this collection without inventing a mapping. In Progress is
 *  the honest proxy for "not yet signed off." */
function QCDashboard() {
  const { t } = usePreferences()
  const { rows: inProgressRows, isLoading, isError, error, refetch } = useJobsInStatus(['in_progress'], LIST_PAGE)

  const jobCounts = useJobStatusCounts()

  if (isLoading) return <Loading label="Loading dashboard..." />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  const inProgress = jobStatusCount(jobCounts, 'in_progress')
  const completed = jobStatusCount(jobCounts, 'completed')
  const active = activeJobCount(jobCounts)

  return (
    <>
      <RoleHeader />

      <MetricGrid className="sm:grid-cols-3">
        <MetricCard
          icon="Wrench"
          iconTint="var(--tint-orange)"
          iconColor="var(--salis-orange)"
          label={t('In Progress')}
          value={figure(inProgress)}
        />
        <MetricCard
          icon="CheckCircle"
          iconTint="var(--tint-blue)"
          iconColor="var(--salis-blue)"
          label={t('Completed')}
          value={figure(completed)}
        />
        <MetricCard
          icon="ClipboardList"
          iconTint="var(--tint-navy)"
          iconColor="var(--salis-navy)"
          label={t('Total Active')}
          value={figure(active)}
        />
      </MetricGrid>

      <MiniList
        title={t('Jobs In Progress')}
        viewAllHref="/job-cards"
        rows={inProgressRows}
        emptyLabel={t('Nothing in progress')}
        renderRow={(job) => (
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-heading">
                {job.cust} · {job.veh}
              </p>
              <p className="font-mono text-xs text-muted">{job.id}</p>
            </div>
            <PriorityBadge value={job.pr} label={t(job.pr)} />
          </div>
        )}
      />
    </>
  )
}

/** Storekeeper — stock health and the procurement documents already raised
 *  against it. */
function PartsDashboard() {
  const { t } = usePreferences()
  const { data: parts = [], isLoading, isError, error, refetch } = useCollection('parts', { pageSize: LIST_PAGE })

  /* The low-stock figure is the server's own low-stock report, and the open
   * orders are the server's counts of the open purchase orders — the ones
   * whose goods have not all arrived, on the one list in the contract. The
   * board used to count the sent and receiving orders only and call them
   * "in transit", so an approved order that had not been issued yet was
   * missing from the figure. */
  const lowStockCount = useLowStockCount()
  const totalParts = useServerCount('parts')
  const openOrders = useOpenPurchaseOrderCount()

  if (isLoading) return <Loading label="Loading dashboard..." />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  const lowStock = parts.filter((p) => p.stock <= p.reorder)

  return (
    <>
      <RoleHeader />

      <MetricGrid className="sm:grid-cols-3">
        <MetricCard
          icon="AlertTriangle"
          iconTint="var(--tint-orange)"
          iconColor="var(--salis-orange)"
          label={t('Low Stock Items')}
          value={figure(lowStockCount)}
        />
        <MetricCard
          icon="Package"
          iconTint="var(--tint-blue)"
          iconColor="var(--salis-blue)"
          label={t('Total Parts')}
          value={figure(totalParts)}
        />
        <MetricCard
          icon="Truck"
          iconTint="var(--tint-navy)"
          iconColor="var(--salis-navy)"
          label={t('Open purchase orders')}
          value={figure(openOrders)}
        />
      </MetricGrid>

      <MiniList
        title={t('Low Stock')}
        viewAllHref="/inventory"
        rows={lowStock}
        emptyLabel={t('Nothing below its reorder level')}
        renderRow={(part) => (
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-heading">{part.name}</p>
              <p className="font-mono text-xs text-muted">{part.sku}</p>
            </div>
            <span className="text-sm text-salis-orange-ink">
              {part.stock} / {part.reorder}
            </span>
          </div>
        )}
      />
    </>
  )
}

/** Accountant — receivables and revenue, the two things this role actually
 *  carries (`accounting: "vcedax"`, `invoices: "vcedax"`). */
function AccountantDashboard() {
  const { t } = usePreferences()
  const unpaid = useCollection('invoices', owedQuery('unpaid', LIST_PAGE))
  const partial = useCollection('invoices', owedQuery('partial', LIST_PAGE))
  const overdue = useCollection('invoices', owedQuery('overdue', LIST_PAGE))
  const outstanding = mergeOwed([unpaid, partial, overdue], LIST_PAGE)
  const isLate = useIsLate()
  const revenue = useRevenueMetric()

  /* What is still owed and how much of it is late, as the server counts them.
   * Late means the due date has passed: nothing writes the stored `overdue`
   * status when a day goes by, so counting that status misses the invoices
   * that fell due last night. */
  const summary = useInvoicesSummary({})
  const outstandingCount = summary.data?.payableCount
  const overdueCount = summary.data?.overdueCount

  if (outstanding.isLoading) return <Loading label="Loading dashboard..." />
  if (outstanding.isError) {
    return <ErrorState description={outstanding.error?.message} onRetry={outstanding.refetch} />
  }

  return (
    <>
      <RoleHeader />

      <MetricGrid className="sm:grid-cols-3">
        <MetricCard
          icon="DollarSign"
          iconTint="var(--tint-blue)"
          iconColor="var(--salis-blue)"
          label={t('Total Revenue')}
          value={revenue.value}
          footer={revenue.footer}
        />
        <MetricCard
          icon="FileText"
          iconTint="var(--tint-orange)"
          iconColor="var(--salis-orange)"
          label={t('Outstanding Invoices')}
          value={figure(outstandingCount)}
        />
        <MetricCard
          icon="AlertTriangle"
          iconTint="var(--tint-navy)"
          iconColor="var(--salis-navy)"
          label={t('Overdue')}
          value={figure(overdueCount)}
        />
      </MetricGrid>

      <MiniList
        title={t('Outstanding Invoices')}
        viewAllHref="/invoices"
        rows={outstanding.rows}
        emptyLabel={t('Nothing outstanding')}
        renderRow={(inv) => (
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-heading">{inv.cust}</p>
              <p className="font-mono text-xs text-muted">
                {inv.id} · {inv.amount}
              </p>
            </div>
            <div className="flex flex-shrink-0 flex-wrap items-center justify-end gap-1.5">
              <StatusBadge value={inv.status} label={t(invoiceStatusLabel(inv.status))} />
              {inv.status !== 'overdue' && isLate(inv) ? (
                <StatusChip tone="attention">{t('Overdue')}</StatusChip>
              ) : null}
            </div>
          </div>
        )}
      />
    </>
  )
}

/** HR Manager — headcount and the requests waiting on a decision. Pay figures
 *  are deliberately absent: this role's grant is on `hr`, not payroll money. */
function HRDashboard() {
  const { t } = usePreferences()
  const employees = usePagedCollection('employees', { pageSize: 1 })
  const pendingLeave = usePagedCollection('leaveRequests', { pageSize: 1, filter: { status: 'submitted' } })
  const leaveRows = useCollection('leaveRequests', { pageSize: LIST_PAGE })
  const departmentCount = useServerCount('departments')

  if (employees.isLoading) return <Loading label="Loading dashboard..." />
  if (employees.isError) {
    return <ErrorState description={employees.error?.message} onRetry={() => void employees.refetch()} />
  }

  const headcount = employees.data?.page.total
  const pendingCount = pendingLeave.data?.page.total
  const pendingRequests = (leaveRows.data ?? []).filter((r) => r.status === 'submitted')

  return (
    <>
      <RoleHeader />

      <MetricGrid className="sm:grid-cols-3">
        <MetricCard
          icon="Users"
          iconTint="var(--tint-blue)"
          iconColor="var(--salis-blue)"
          label={t('Headcount')}
          value={headcount !== undefined ? String(headcount) : '—'}
        />
        <MetricCard
          icon="Clock"
          iconTint="var(--tint-orange)"
          iconColor="var(--salis-orange)"
          label={t('Pending Leave Requests')}
          value={pendingCount !== undefined ? String(pendingCount) : '—'}
        />
        <MetricCard
          icon="Building2"
          iconTint="var(--tint-navy)"
          iconColor="var(--salis-navy)"
          label={t('Departments')}
          value={figure(departmentCount)}
        />
      </MetricGrid>

      <MiniList
        title={t('Pending Leave Requests')}
        viewAllHref="/hrpayroll"
        rows={pendingRequests}
        emptyLabel={t('No leave requests awaiting a decision')}
        renderRow={(req) => (
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-heading">{req.employeeName}</p>
              <p className="text-xs text-muted">
                {t(req.type)} · {req.days} {t('days')}
              </p>
            </div>
            <StatusBadge value={req.status} label={t(req.status)} />
          </div>
        )}
      />
    </>
  )
}

/** Receptionist — the front-of-house queue: who's booked, who's arriving. */
function FrontdeskDashboard() {
  const { t, language } = usePreferences()
  /* Today's bookings by the workshop's clock, every one of them, in the order
   * they arrive. Fixture rows carry no date, so the demo shows its whole book. */
  const today = workshopToday(useWorkshopTimeZone())
  const appointments = useWholeCollection('appointments', {
    sort: 'startMinute:asc',
    ...(isLive ? { filter: { scheduledDate: today } } : {}),
  })
  const customers = usePagedCollection('customers', { pageSize: 1 })

  /* The server's counts: every appointment, every job card waiting to be
   * checked in, every customer. */
  const appointmentCount = useServerCount('appointments')
  const jobCounts = useJobStatusCounts()
  const customerCount = customers.data?.page.total

  if (appointments.isLoading) return <Loading label="Loading dashboard..." />
  if (appointments.isError) {
    return <ErrorState description={appointments.error?.message} onRetry={() => void appointments.refetch()} />
  }

  const appointmentRows = (appointments.data ?? [])
    .filter((appt) => !appt.scheduledDate || appt.scheduledDate === today)
    .sort((a, b) => (minuteOf(a) ?? Infinity) - (minuteOf(b) ?? Infinity))
  const pendingCheckIns = jobStatusCount(jobCounts, 'pending')

  return (
    <>
      <RoleHeader />

      <MetricGrid className="sm:grid-cols-3">
        <MetricCard
          icon="Calendar"
          iconTint="var(--tint-blue)"
          iconColor="var(--salis-blue)"
          label={t('Scheduled Appointments')}
          value={figure(appointmentCount)}
        />
        <MetricCard
          icon="Clock"
          iconTint="var(--tint-orange)"
          iconColor="var(--salis-orange)"
          label={t('Awaiting Check-In')}
          value={figure(pendingCheckIns)}
        />
        <MetricCard
          icon="Users"
          iconTint="var(--tint-navy)"
          iconColor="var(--salis-navy)"
          label={t('Customers')}
          value={customerCount !== undefined ? String(customerCount) : '—'}
        />
      </MetricGrid>

      <MiniList
        title={`${t("Today's appointments")} · ${formatDate(new Date(`${today}T09:00:00Z`), language, {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
        })}`}
        viewAllHref="/appointments"
        rows={appointmentRows}
        emptyLabel={t('No appointments today')}
        renderRow={(appt) => (
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-heading">
                {appt.cust} · {appt.veh}
              </p>
              <p className="text-xs text-muted">
                {t(appt.time)} · {t(appt.svc)}
              </p>
            </div>
            <StatusBadge value={appt.status} label={t(appt.status)} />
          </div>
        )}
      />
    </>
  )
}

/** Call Center Agent — this role's real grant is on CRM (`crm: "vced"`), not
 *  a call-log aggregate no collection backs yet: leads and opportunities are
 *  what it can honestly report. */
function CallCenterDashboard() {
  const { t } = usePreferences()
  const leads = useCollection('leads', { pageSize: LIST_PAGE })

  /* The server's counts: the new leads it holds, every lead, every
   * opportunity. */
  const newLeadCount = useServerCount('leads', { filter: { stage: 'new' } })
  const totalLeads = useServerCount('leads')
  const opportunityCount = useServerCount('opportunities')

  if (leads.isLoading) return <Loading label="Loading dashboard..." />
  if (leads.isError) return <ErrorState description={leads.error?.message} onRetry={() => void leads.refetch()} />

  const leadRows = leads.data ?? []
  const newLeads = leadRows.filter((l) => l.stage === 'new')

  return (
    <>
      <RoleHeader />

      <MetricGrid className="sm:grid-cols-3">
        <MetricCard
          icon="Target"
          iconTint="var(--tint-blue)"
          iconColor="var(--salis-blue)"
          label={t('New Leads')}
          value={figure(newLeadCount)}
        />
        <MetricCard
          icon="Users"
          iconTint="var(--tint-orange)"
          iconColor="var(--salis-orange)"
          label={t('Total Leads')}
          value={figure(totalLeads)}
        />
        <MetricCard
          icon="TrendingUp"
          iconTint="var(--tint-navy)"
          iconColor="var(--salis-navy)"
          label={t('Open Opportunities')}
          value={figure(opportunityCount)}
        />
      </MetricGrid>

      <MiniList
        title={t('New Leads')}
        viewAllHref="/lead-pipeline"
        rows={newLeads}
        emptyLabel={t('No new leads')}
        renderRow={(lead) => (
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-heading">{lead.name}</p>
              <p className="text-xs text-muted">
                {lead.company} · {t(lead.source)}
              </p>
            </div>
            <span className="font-mono text-xs text-muted">{lead.value}</span>
          </div>
        )}
      />
    </>
  )
}

/** Procurement Agent — the documents this role raises and tracks
 *  (`procurement: "vcedax"`). */
function ProcurementDashboard() {
  const { t } = usePreferences()
  const requisitions = useCollection('requisitions', { pageSize: LIST_PAGE })

  /* The server's counts: the open requisitions, the open purchase orders on
   * the contract's one list (the same figure the parts dashboard and the
   * procurement portal show; this board used to count sent and receiving
   * only and call them "in transit"), every supplier. */
  const openRequisitionCount = useServerCount('requisitions', { filter: { status: 'submitted' } })
  const openOrders = useOpenPurchaseOrderCount()
  const supplierCount = useServerCount('suppliers')

  if (requisitions.isLoading) return <Loading label="Loading dashboard..." />
  if (requisitions.isError) {
    return <ErrorState description={requisitions.error?.message} onRetry={() => void requisitions.refetch()} />
  }

  const openRequisitions = (requisitions.data ?? []).filter((r) => r.status === 'submitted')

  return (
    <>
      <RoleHeader />

      <MetricGrid className="sm:grid-cols-3">
        <MetricCard
          icon="FileText"
          iconTint="var(--tint-blue)"
          iconColor="var(--salis-blue)"
          label={t('Open Requisitions')}
          value={figure(openRequisitionCount)}
        />
        <MetricCard
          icon="Truck"
          iconTint="var(--tint-orange)"
          iconColor="var(--salis-orange)"
          label={t('Open purchase orders')}
          value={figure(openOrders)}
        />
        <MetricCard
          icon="ShoppingCart"
          iconTint="var(--tint-navy)"
          iconColor="var(--salis-navy)"
          label={t('Suppliers')}
          value={figure(supplierCount)}
        />
      </MetricGrid>

      <MiniList
        title={t('Open Requisitions')}
        viewAllHref="/procurement-portal/requisitions"
        rows={openRequisitions}
        emptyLabel={t('No requisitions awaiting action')}
        renderRow={(req) => (
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-heading">{req.requester}</p>
              <p className="font-mono text-xs text-muted">
                {req.code} · {req.amount}
              </p>
            </div>
            <PriorityBadge value={req.priority} label={t(req.priority)} />
          </div>
        )}
      />
    </>
  )
}
