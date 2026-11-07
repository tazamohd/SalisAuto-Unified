import { PriorityBadge, StatusBadge } from '@/components/ui/Badge'
import { PageHeader } from '@/components/shell/AppShell'
import { MobileTabBar, MobileTopHeader } from '@/components/shell/MobileShell'
import { useMobileNav } from '@/components/shell/mobile-chrome'
import { ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { useCollection, usePagedCollection } from '@/data/useCollection'
import type { RoleId } from '@/data/types'
import type { ReactNode } from 'react'
import { useRevenueMetric } from './dashboard/kpis'
import { MainDashboard, WORKSHOP_TABS } from './dashboard/MainDashboard'
import { MiniList, MetricCard } from '@/components/dashboard/DashboardCards'
import { ExpiryAlertsCard } from './dashboard/ExpiryAlertsCard'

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

/** `/dashboard` is in `OWNS_MOBILE_CHROME` since the owner's board was ported,
 *  so on a phone the shell draws no header and does not scroll `main` for any
 *  role. The role dashboards below were not ported — they have no board — so
 *  they get the same column the ported one has: the navy header, one
 *  scroller, and the workshop tab bar whose "More" opens the drawer. The two
 *  workshop tabs are kept only for a role that can use them. */
function RoleMobileFrame({ children }: { children: ReactNode }) {
  const { can } = useSession()
  const openNav = useMobileNav()
  const tabs = WORKSHOP_TABS.filter(
    (tab) =>
      tab.to === '/dashboard' ||
      (tab.to === '/job-cards' && can('jobcards', 'v')) ||
      (tab.to === '/workshop-check-in' && can('jobcards', 'c')),
  )
  return (
    <>
      <MobileTopHeader title="Dashboard" />
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4 pt-4 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
        {children}
      </div>
      <MobileTabBar items={tabs} onOpenNav={openNav} />
    </>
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
 *  already in `RoleMobileFrame`'s navy header, so only the welcome line is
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

/** Branch Manager — floor operations rather than the financial view: what's
 *  running, who's assigned, what's waiting on a decision. */
function ManagerDashboard() {
  const { t } = usePreferences()
  const jobs = useCollection('jobs')
  const appointments = useCollection('appointments')
  const technicians = useCollection('technicians')
  const estimates = useCollection('estimates')

  if (jobs.isLoading) return <Loading label="Loading dashboard..." />
  if (jobs.isError) return <ErrorState description={jobs.error?.message} onRetry={() => void jobs.refetch()} />

  const jobRows = jobs.data ?? []
  const activeJobs = jobRows.filter((j) => j.st !== 'delivered' && j.st !== 'cancelled').length
  const appointmentCount = appointments.data?.length ?? 0
  const technicianCount = technicians.data?.length ?? 0
  const pendingEstimates = (estimates.data ?? []).filter((e) => e.status !== 'approved').length

  return (
    <>
      <RoleHeader />

      <MetricGrid className="sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon="Wrench"
          iconTint="var(--tint-bright)"
          iconColor="var(--salis-blue-bright)"
          label={t('Active Jobs')}
          value={String(activeJobs)}
          orbGradient="linear-gradient(135deg,var(--salis-blue-bright),var(--chart-3))"
          orbIcon="Gauge"
          orbShadow="rgba(11,179,255,.2)"
        />
        <MetricCard
          icon="Calendar"
          iconTint="var(--tint-blue)"
          iconColor="var(--salis-blue)"
          label={t('Scheduled Appointments')}
          value={String(appointmentCount)}
          orbGradient="linear-gradient(135deg,var(--salis-blue),var(--salis-blue-bright))"
          orbIcon="CalendarClock"
          orbShadow="rgba(10,94,215,.2)"
        />
        <MetricCard
          icon="HardHat"
          iconTint="var(--tint-navy)"
          iconColor="var(--salis-navy)"
          label={t('Technicians')}
          value={String(technicianCount)}
          orbGradient="linear-gradient(135deg,var(--salis-navy),var(--navy-dark))"
          orbIcon="Users"
          orbShadow="rgba(11,31,59,.2)"
        />
        <MetricCard
          icon="FileText"
          iconTint="var(--tint-orange)"
          iconColor="var(--salis-orange)"
          label={t('Estimates Awaiting Approval')}
          value={String(pendingEstimates)}
          orbGradient="linear-gradient(135deg,var(--salis-orange),var(--orange-light))"
          orbIcon="AlertTriangle"
          orbShadow="rgba(249,115,22,.2)"
        />
      </MetricGrid>

      <MiniList
        title={t('Active Job Cards')}
        viewAllHref="/job-cards"
        rows={jobRows.slice(0, 6)}
        emptyLabel={t('No job cards yet')}
        renderRow={(job) => (
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-heading">
                {job.cust} · {job.veh}
              </p>
              <p className="font-mono text-xs text-muted">{job.id}</p>
            </div>
            <StatusBadge value={job.st} label={t(job.st.replace(/_/g, ' '))} />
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
  const jobs = useCollection('jobs')
  const estimates = useCollection('estimates')
  const appointments = useCollection('appointments')
  const declinedJobs = useCollection('declinedJobs')

  if (jobs.isLoading) return <Loading label="Loading dashboard..." />
  if (jobs.isError) return <ErrorState description={jobs.error?.message} onRetry={() => void jobs.refetch()} />

  const jobRows = jobs.data ?? []
  const estimateRows = estimates.data ?? []
  const pendingEstimates = estimateRows.filter((e) => e.status !== 'approved')
  const activeJobs = jobRows.filter((j) => j.st !== 'delivered' && j.st !== 'cancelled').length
  const appointmentCount = appointments.data?.length ?? 0
  const followUps = (declinedJobs.data ?? []).filter((d) => d.status === 'declined').length

  return (
    <>
      <RoleHeader />

      <MetricGrid className="sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon="Wrench"
          iconTint="var(--tint-bright)"
          iconColor="var(--salis-blue-bright)"
          label={t('Active Job Cards')}
          value={String(activeJobs)}
          orbGradient="linear-gradient(135deg,var(--salis-blue-bright),var(--chart-3))"
          orbIcon="Gauge"
          orbShadow="rgba(11,179,255,.2)"
        />
        <MetricCard
          icon="FileText"
          iconTint="var(--tint-orange)"
          iconColor="var(--salis-orange)"
          label={t('Pending Estimates')}
          value={String(pendingEstimates.length)}
          orbGradient="linear-gradient(135deg,var(--salis-orange),var(--orange-light))"
          orbIcon="Clock"
          orbShadow="rgba(249,115,22,.2)"
        />
        <MetricCard
          icon="Calendar"
          iconTint="var(--tint-blue)"
          iconColor="var(--salis-blue)"
          label={t('Scheduled Appointments')}
          value={String(appointmentCount)}
          orbGradient="linear-gradient(135deg,var(--salis-blue),var(--salis-blue-bright))"
          orbIcon="CalendarClock"
          orbShadow="rgba(10,94,215,.2)"
        />
        <MetricCard
          icon="AlertTriangle"
          iconTint="var(--tint-navy)"
          iconColor="var(--salis-navy)"
          label={t('Declined — Needs Follow-up')}
          value={String(followUps)}
          orbGradient="linear-gradient(135deg,var(--salis-navy),var(--navy-dark))"
          orbIcon="PhoneCall"
          orbShadow="rgba(11,31,59,.2)"
        />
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
  const { data: jobs = [], isLoading, isError, error, refetch } = useCollection('jobs')

  if (isLoading) return <Loading label="Loading dashboard..." />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  const inProgress = jobs.filter((j) => j.st === 'in_progress').length
  const completed = jobs.filter((j) => j.st === 'completed' || j.st === 'delivered').length

  return (
    <>
      <RoleHeader />

      <MetricGrid className="sm:grid-cols-3">
        <MetricCard
          icon="ClipboardList"
          iconTint="var(--tint-blue)"
          iconColor="var(--salis-blue)"
          label={t('My Jobs')}
          value={String(jobs.length)}
          orbGradient="linear-gradient(135deg,var(--salis-blue),var(--salis-blue-bright))"
          orbIcon="Wrench"
          orbShadow="rgba(10,94,215,.2)"
        />
        <MetricCard
          icon="Wrench"
          iconTint="var(--tint-bright)"
          iconColor="var(--salis-blue-bright)"
          label={t('In Progress')}
          value={String(inProgress)}
          orbGradient="linear-gradient(135deg,var(--salis-blue-bright),var(--chart-3))"
          orbIcon="Gauge"
          orbShadow="rgba(11,179,255,.2)"
        />
        <MetricCard
          icon="CheckCircle"
          iconTint="var(--tint-navy)"
          iconColor="var(--salis-navy)"
          label={t('Completed')}
          value={String(completed)}
          orbGradient="linear-gradient(135deg,var(--salis-navy),var(--navy-dark))"
          orbIcon="CheckCircle"
          orbShadow="rgba(11,31,59,.2)"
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
            <StatusBadge value={job.st} label={t(job.st.replace(/_/g, ' '))} />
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
  const { data: jobs = [], isLoading, isError, error, refetch } = useCollection('jobs')

  if (isLoading) return <Loading label="Loading dashboard..." />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  const inProgress = jobs.filter((j) => j.st === 'in_progress')
  const completed = jobs.filter((j) => j.st === 'completed').length
  const active = jobs.filter((j) => j.st !== 'delivered' && j.st !== 'cancelled').length

  return (
    <>
      <RoleHeader />

      <MetricGrid className="sm:grid-cols-3">
        <MetricCard
          icon="Wrench"
          iconTint="var(--tint-orange)"
          iconColor="var(--salis-orange)"
          label={t('In Progress')}
          value={String(inProgress.length)}
          orbGradient="linear-gradient(135deg,var(--salis-orange),var(--orange-light))"
          orbIcon="ClipboardCheck"
          orbShadow="rgba(249,115,22,.2)"
        />
        <MetricCard
          icon="CheckCircle"
          iconTint="var(--tint-blue)"
          iconColor="var(--salis-blue)"
          label={t('Completed')}
          value={String(completed)}
          orbGradient="linear-gradient(135deg,var(--salis-blue),var(--salis-blue-bright))"
          orbIcon="CheckCircle"
          orbShadow="rgba(10,94,215,.2)"
        />
        <MetricCard
          icon="ClipboardList"
          iconTint="var(--tint-navy)"
          iconColor="var(--salis-navy)"
          label={t('Total Active')}
          value={String(active)}
          orbGradient="linear-gradient(135deg,var(--salis-navy),var(--navy-dark))"
          orbIcon="Activity"
          orbShadow="rgba(11,31,59,.2)"
        />
      </MetricGrid>

      <MiniList
        title={t('Jobs In Progress')}
        viewAllHref="/job-cards"
        rows={inProgress}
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
  const { data: parts = [], isLoading, isError, error, refetch } = useCollection('parts')
  const purchaseOrders = useCollection('purchaseOrders')

  if (isLoading) return <Loading label="Loading dashboard..." />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  const lowStock = parts.filter((p) => p.stock <= p.reorder)
  const openOrders = (purchaseOrders.data ?? []).filter(
    (po) => po.status === 'sent' || po.status === 'receiving'
  ).length

  return (
    <>
      <RoleHeader />

      <MetricGrid className="sm:grid-cols-3">
        <MetricCard
          icon="AlertTriangle"
          iconTint="var(--tint-orange)"
          iconColor="var(--salis-orange)"
          label={t('Low Stock Items')}
          value={String(lowStock.length)}
          orbGradient="linear-gradient(135deg,var(--salis-orange),var(--orange-light))"
          orbIcon="Package"
          orbShadow="rgba(249,115,22,.2)"
        />
        <MetricCard
          icon="Package"
          iconTint="var(--tint-blue)"
          iconColor="var(--salis-blue)"
          label={t('Total Parts')}
          value={String(parts.length)}
          orbGradient="linear-gradient(135deg,var(--salis-blue),var(--salis-blue-bright))"
          orbIcon="ShieldCheck"
          orbShadow="rgba(10,94,215,.2)"
        />
        <MetricCard
          icon="Truck"
          iconTint="var(--tint-navy)"
          iconColor="var(--salis-navy)"
          label={t('Purchase Orders In Transit')}
          value={String(openOrders)}
          orbGradient="linear-gradient(135deg,var(--salis-navy),var(--navy-dark))"
          orbIcon="Truck"
          orbShadow="rgba(11,31,59,.2)"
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
  const invoices = useCollection('invoices')
  const revenue = useRevenueMetric()

  if (invoices.isLoading) return <Loading label="Loading dashboard..." />
  if (invoices.isError) {
    return <ErrorState description={invoices.error?.message} onRetry={() => void invoices.refetch()} />
  }

  const invoiceRows = invoices.data ?? []
  const outstanding = invoiceRows.filter((inv) => inv.status === 'unpaid' || inv.status === 'overdue')
  const overdue = invoiceRows.filter((inv) => inv.status === 'overdue').length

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
          orbGradient="linear-gradient(135deg,var(--salis-blue),var(--salis-blue-bright))"
          orbIcon="TrendingUp"
          orbShadow="rgba(10,94,215,.2)"
          footer={revenue.footer}
        />
        <MetricCard
          icon="FileText"
          iconTint="var(--tint-orange)"
          iconColor="var(--salis-orange)"
          label={t('Outstanding Invoices')}
          value={String(outstanding.length)}
          orbGradient="linear-gradient(135deg,var(--salis-orange),var(--orange-light))"
          orbIcon="Clock"
          orbShadow="rgba(249,115,22,.2)"
        />
        <MetricCard
          icon="AlertTriangle"
          iconTint="var(--tint-navy)"
          iconColor="var(--salis-navy)"
          label={t('Overdue')}
          value={String(overdue)}
          orbGradient="linear-gradient(135deg,var(--salis-navy),var(--navy-dark))"
          orbIcon="AlertTriangle"
          orbShadow="rgba(11,31,59,.2)"
        />
      </MetricGrid>

      <MiniList
        title={t('Outstanding Invoices')}
        viewAllHref="/invoices"
        rows={outstanding}
        emptyLabel={t('Nothing outstanding')}
        renderRow={(inv) => (
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-heading">{inv.cust}</p>
              <p className="font-mono text-xs text-muted">
                {inv.id} · {inv.amount}
              </p>
            </div>
            <StatusBadge value={inv.status} label={t(inv.status)} />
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
  const leaveRows = useCollection('leaveRequests')
  const departments = useCollection('departments')

  if (employees.isLoading) return <Loading label="Loading dashboard..." />
  if (employees.isError) {
    return <ErrorState description={employees.error?.message} onRetry={() => void employees.refetch()} />
  }

  const headcount = employees.data?.page.total
  const pendingCount = pendingLeave.data?.page.total
  const departmentCount = departments.data?.length ?? 0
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
          orbGradient="linear-gradient(135deg,var(--salis-blue),var(--salis-blue-bright))"
          orbIcon="Users"
          orbShadow="rgba(10,94,215,.2)"
        />
        <MetricCard
          icon="Clock"
          iconTint="var(--tint-orange)"
          iconColor="var(--salis-orange)"
          label={t('Pending Leave Requests')}
          value={pendingCount !== undefined ? String(pendingCount) : '—'}
          orbGradient="linear-gradient(135deg,var(--salis-orange),var(--orange-light))"
          orbIcon="AlertTriangle"
          orbShadow="rgba(249,115,22,.2)"
        />
        <MetricCard
          icon="Building2"
          iconTint="var(--tint-navy)"
          iconColor="var(--salis-navy)"
          label={t('Departments')}
          value={String(departmentCount)}
          orbGradient="linear-gradient(135deg,var(--salis-navy),var(--navy-dark))"
          orbIcon="Building2"
          orbShadow="rgba(11,31,59,.2)"
        />
      </MetricGrid>

      <MiniList
        title={t('Pending Leave Requests')}
        viewAllHref="/hr-payroll"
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
  const { t } = usePreferences()
  const appointments = useCollection('appointments')
  const jobs = useCollection('jobs')
  const customers = usePagedCollection('customers', { pageSize: 1 })

  if (appointments.isLoading) return <Loading label="Loading dashboard..." />
  if (appointments.isError) {
    return <ErrorState description={appointments.error?.message} onRetry={() => void appointments.refetch()} />
  }

  const appointmentRows = appointments.data ?? []
  const pendingCheckIns = (jobs.data ?? []).filter((j) => j.st === 'pending').length
  const customerCount = customers.data?.page.total

  return (
    <>
      <RoleHeader />

      <MetricGrid className="sm:grid-cols-3">
        <MetricCard
          icon="Calendar"
          iconTint="var(--tint-blue)"
          iconColor="var(--salis-blue)"
          label={t('Scheduled Appointments')}
          value={String(appointmentRows.length)}
          orbGradient="linear-gradient(135deg,var(--salis-blue),var(--salis-blue-bright))"
          orbIcon="CalendarClock"
          orbShadow="rgba(10,94,215,.2)"
        />
        <MetricCard
          icon="Clock"
          iconTint="var(--tint-orange)"
          iconColor="var(--salis-orange)"
          label={t('Awaiting Check-In')}
          value={String(pendingCheckIns)}
          orbGradient="linear-gradient(135deg,var(--salis-orange),var(--orange-light))"
          orbIcon="Clock"
          orbShadow="rgba(249,115,22,.2)"
        />
        <MetricCard
          icon="Users"
          iconTint="var(--tint-navy)"
          iconColor="var(--salis-navy)"
          label={t('Customers')}
          value={customerCount !== undefined ? String(customerCount) : '—'}
          orbGradient="linear-gradient(135deg,var(--salis-navy),var(--navy-dark))"
          orbIcon="Target"
          orbShadow="rgba(11,31,59,.2)"
        />
      </MetricGrid>

      <MiniList
        title={t('Appointments')}
        viewAllHref="/appointments"
        rows={appointmentRows}
        emptyLabel={t('No appointments scheduled')}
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
  const leads = useCollection('leads')
  const opportunities = useCollection('opportunities')

  if (leads.isLoading) return <Loading label="Loading dashboard..." />
  if (leads.isError) return <ErrorState description={leads.error?.message} onRetry={() => void leads.refetch()} />

  const leadRows = leads.data ?? []
  const newLeads = leadRows.filter((l) => l.stage === 'new')
  const opportunityCount = opportunities.data?.length ?? 0

  return (
    <>
      <RoleHeader />

      <MetricGrid className="sm:grid-cols-3">
        <MetricCard
          icon="Target"
          iconTint="var(--tint-blue)"
          iconColor="var(--salis-blue)"
          label={t('New Leads')}
          value={String(newLeads.length)}
          orbGradient="linear-gradient(135deg,var(--salis-blue),var(--salis-blue-bright))"
          orbIcon="PhoneCall"
          orbShadow="rgba(10,94,215,.2)"
        />
        <MetricCard
          icon="Users"
          iconTint="var(--tint-orange)"
          iconColor="var(--salis-orange)"
          label={t('Total Leads')}
          value={String(leadRows.length)}
          orbGradient="linear-gradient(135deg,var(--salis-orange),var(--orange-light))"
          orbIcon="Target"
          orbShadow="rgba(249,115,22,.2)"
        />
        <MetricCard
          icon="TrendingUp"
          iconTint="var(--tint-navy)"
          iconColor="var(--salis-navy)"
          label={t('Open Opportunities')}
          value={String(opportunityCount)}
          orbGradient="linear-gradient(135deg,var(--salis-navy),var(--navy-dark))"
          orbIcon="TrendingUp"
          orbShadow="rgba(11,31,59,.2)"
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
  const requisitions = useCollection('requisitions')
  const purchaseOrders = useCollection('purchaseOrders')
  const suppliers = useCollection('suppliers')

  if (requisitions.isLoading) return <Loading label="Loading dashboard..." />
  if (requisitions.isError) {
    return <ErrorState description={requisitions.error?.message} onRetry={() => void requisitions.refetch()} />
  }

  const openRequisitions = (requisitions.data ?? []).filter((r) => r.status === 'submitted')
  const pendingOrders = (purchaseOrders.data ?? []).filter(
    (po) => po.status === 'sent' || po.status === 'receiving'
  ).length
  const supplierCount = suppliers.data?.length ?? 0

  return (
    <>
      <RoleHeader />

      <MetricGrid className="sm:grid-cols-3">
        <MetricCard
          icon="FileText"
          iconTint="var(--tint-blue)"
          iconColor="var(--salis-blue)"
          label={t('Open Requisitions')}
          value={String(openRequisitions.length)}
          orbGradient="linear-gradient(135deg,var(--salis-blue),var(--salis-blue-bright))"
          orbIcon="Clock"
          orbShadow="rgba(10,94,215,.2)"
        />
        <MetricCard
          icon="Truck"
          iconTint="var(--tint-orange)"
          iconColor="var(--salis-orange)"
          label={t('Purchase Orders In Transit')}
          value={String(pendingOrders)}
          orbGradient="linear-gradient(135deg,var(--salis-orange),var(--orange-light))"
          orbIcon="Truck"
          orbShadow="rgba(249,115,22,.2)"
        />
        <MetricCard
          icon="ShoppingCart"
          iconTint="var(--tint-navy)"
          iconColor="var(--salis-navy)"
          label={t('Suppliers')}
          value={String(supplierCount)}
          orbGradient="linear-gradient(135deg,var(--salis-navy),var(--navy-dark))"
          orbIcon="ShoppingCart"
          orbShadow="rgba(11,31,59,.2)"
        />
      </MetricGrid>

      <MiniList
        title={t('Open Requisitions')}
        viewAllHref="/parts-network"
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
