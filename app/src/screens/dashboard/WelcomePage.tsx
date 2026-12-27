import { useNavigate } from 'react-router'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { MobileCard, MobileCardHeader, MobilePageHeader } from '@/components/shell/MobileShell'
import { isLive } from '@/data/repository'
import { usePagedCollection } from '@/data/useCollection'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { PageHeader } from '@/components/ui/PageHeader'
import { activeJobCount, useJobStatusRead } from './role-counts'

function getGreeting(t: (s: string) => string): string {
  const hour = new Date().getHours()
  if (hour < 12) return t('Good Morning')
  if (hour < 17) return t('Good Afternoon')
  return t('Good Evening')
}

const QUICK_ACTIONS = [
  { label: 'New Appointment', icon: 'CalendarPlus', route: '/appointment-calendar' },
  { label: 'Create Job Card', icon: 'ClipboardPlus', route: '/job-cards' },
  { label: 'New Invoice', icon: 'FilePlus', route: '/invoice-create' },
  { label: 'View Reports', icon: 'BarChart3', route: '/reports' },
]

/** Previously every figure here was a hand-typed constant ("5", "12", "8",
 *  "3") that never moved no matter what the collections behind it held, plus
 *  a "Notifications" stat no collection backs at all (BLK-004). `appointments`
 *  and `invoices`/`jobs` are real; counted the same way `Dashboard.tsx`'s own
 *  `ManagerDashboard` already counts them — `st !== 'delivered' &&
 *  st !== 'cancelled'` for an active job, `status === 'unpaid' ||
 *  status === 'overdue'` for a pending invoice — rather than a new,
 *  unverified rule invented for this screen alone. The notifications stat is
 *  dropped rather than re-invented. Each figure is the server's count over every
 *  row, not a tally of the first page (SAL-08).
 *
 *  A read that failed shows "—" for its figure, never 0, and the page carries
 *  an error with a retry (BLK-013 pack U): a zero is a claim about the
 *  workshop, and a failed read supports no claim. `empty` is true only when
 *  every read answered and there is nothing to count. */
export function useQuickStats() {
  const appointments = usePagedCollection('appointments', { pageSize: 1 })
  const jobs = useJobStatusRead()
  const unpaid = usePagedCollection('invoices', { pageSize: 1, filter: { status: 'unpaid' } })
  const overdue = usePagedCollection('invoices', { pageSize: 1, filter: { status: 'overdue' } })
  const invoices = { isLoading: unpaid.isLoading || overdue.isLoading, isError: unpaid.isError || overdue.isError }

  const reads = [appointments, jobs, unpaid, overdue]
  const loading = reads.some((read) => read.isLoading)
  const activeJobs = activeJobCount(jobs.counts) ?? 0
  const pendingInvoices = (unpaid.data?.page.total ?? 0) + (overdue.data?.page.total ?? 0)
  const appointmentCount = appointments.data?.page.total ?? 0

  const figure = (read: { isLoading: boolean; isError: boolean }, value: number) =>
    read.isLoading ? '…' : read.isError ? '—' : String(value)

  const stats = [
    { label: 'Appointments', value: figure(appointments, appointmentCount), icon: 'Calendar', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
    { label: 'Active Jobs', value: figure(jobs, activeJobs), icon: 'Wrench', bg: 'var(--tint-bright)', fg: 'var(--salis-bright-ink)' },
    { label: 'Pending Invoices', value: figure(invoices, pendingInvoices), icon: 'FileText', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
  ]
  const isError = reads.some((read) => read.isError)
  const error = reads.find((read) => read.isError)?.error ?? null
  const refetch = () => {
    for (const read of reads) if (read.isError) void read.refetch()
  }
  const empty = !loading && !isError && appointmentCount === 0 && activeJobs === 0 && pendingInvoices === 0
  return { stats, isError, error, refetch, empty }
}

/** The quick-stats row's failure and empty notices, shared by both layouts. */
function QuickStatsNotice({ quick }: { quick: ReturnType<typeof useQuickStats> }) {
  const { t } = usePreferences()
  if (quick.isError) {
    return (
      <Card className="rounded-xl p-4">
        <ErrorState
          title={t('Some figures could not be loaded')}
          description={quick.error?.message}
          onRetry={quick.refetch}
        />
      </Card>
    )
  }
  if (quick.empty) {
    return (
      <Card className="rounded-xl p-4">
        <EmptyState
          icon="Sparkles"
          title={t('Nothing on the books yet')}
          description={t('No appointments, open jobs or unpaid invoices. Start with a quick action below.')}
        />
      </Card>
    )
  }
  return null
}

export function WelcomePage() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const quick = useQuickStats()
  const QUICK_STATS = quick.stats

  const greeting = getGreeting(t)

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Sparkles" title={greeting} subtitle={t('Welcome to Salis Auto')} />
        <QuickStatsNotice quick={quick} />
        <div className="grid grid-cols-2 gap-3">
          {QUICK_STATS.map((s) => (
            <Card key={s.label} className="rounded-xl p-3 shadow-sm">
              <div className="flex items-center gap-2">
                <span className="flex rounded-lg p-1.5" style={{ background: s.bg, color: s.fg }} aria-hidden><Icon name={s.icon} size={14} /></span>
                <span className="text-[11px] font-medium text-muted">{t(s.label)}</span>
              </div>
              <p className="mt-1.5 font-display text-xl font-black text-heading">{s.value}</p>
            </Card>
          ))}
        </div>
        <h2 className="text-sm font-bold text-heading">{t('Quick Actions')}</h2>
        {QUICK_ACTIONS.map((a) => (
          <MobileCard key={a.label} onClick={() => navigate(a.route)}>
            <MobileCardHeader
              leading={
                <div className="flex items-center gap-2">
                  <span className="flex rounded-lg bg-tint-blue p-1.5 text-salis-blue" aria-hidden><Icon name={a.icon} size={14} /></span>
                  <span className={`text-[13px] font-semibold ${isLive ? 'text-heading' : 'text-muted'}`}>{t(a.label)}</span>
                </div>
              }
              trailing={<Icon name="ChevronRight" size={16} className={isLive ? 'text-muted' : 'text-border'} />}
            />
          </MobileCard>
        ))}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Sparkles" title={greeting} subtitle={t('Welcome to Salis Auto ERP')} />
      <QuickStatsNotice quick={quick} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {QUICK_STATS.map((s) => (
          <Card key={s.label} className="rounded-xl p-4 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="flex rounded-lg p-1.5" style={{ background: s.bg, color: s.fg }} aria-hidden><Icon name={s.icon} size={16} /></span>
              <span className="text-xs font-medium text-muted">{t(s.label)}</span>
            </div>
            <p className="mt-2 font-display text-2xl font-black text-heading">{s.value}</p>
          </Card>
        ))}
      </div>

      <div>
        <h2 className="mb-3 text-base font-bold text-heading">{t('Quick Actions')}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {QUICK_ACTIONS.map((a) => (
            <Card
              key={a.label}
              className={`flex flex-col items-center gap-3 rounded-2xl p-6 shadow-sm transition-shadow ${isLive ? 'cursor-pointer hover:shadow-md' : 'opacity-60'}`}
              onClick={() => navigate(a.route)}
            >
              <span className="flex rounded-xl bg-tint-blue p-3 text-salis-blue" aria-hidden>
                <Icon name={a.icon} size={24} />
              </span>
              <span className="text-sm font-semibold text-heading">{t(a.label)}</span>
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}
