import { useMemo } from 'react'
import { useNavigate } from 'react-router'
import { PageHeader } from '@/components/ui/PageHeader'
import { DatePill } from '@/components/ui/DatePill'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { SectionTitle } from '@/components/dashboard/DashboardCards'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { formatSar, parseSar } from '@/components/ui/Money'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection } from '@/data/useCollection'
import { isLive } from '@/data/repository'

export function DashboardHome() {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const { data: jobs = [], isLoading: jL, isError: jE, error: jErr, refetch: jR } = useCollection('jobs')
  const { data: appointments = [], isLoading: aL } = useCollection('appointments')
  const { data: customers = [], isLoading: cL } = useCollection('customers')

  const revenue = useMemo(
    () => jobs.reduce((sum, j) => sum + parseSar((j as unknown as Record<string, string>).total ?? '0'), 0),
    [jobs]
  )
  const todayJobs = useMemo(
    () => jobs.filter((j) => j.st !== 'completed' && j.st !== 'delivered' && j.st !== 'cancelled').length,
    [jobs]
  )

  const recentJobs = useMemo(() => jobs.slice(0, 5), [jobs])
  const upcomingAppointments = useMemo(() => appointments.slice(0, 5), [appointments])

  const jobColumns: Column<(typeof recentJobs)[number]>[] = [
    { header: 'Job', kind: 'id', cell: (job) => job.id, to: (job) => `/job-card-detail?id=${job.id}` },
    { header: 'Customer', cell: (job) => <span className="font-medium text-heading">{job.cust}</span> },
    { header: 'Vehicle', cell: (job) => job.veh },
    { header: 'Status', cell: (job) => <StatusChip tone={toneOf(job.st)}>{t(job.st.replace(/_/g, ' '))}</StatusChip> },
  ]

  const apptColumns: Column<(typeof upcomingAppointments)[number]>[] = [
    { header: 'Customer', cell: (appt) => <span className="font-medium text-heading">{appt.cust}</span> },
    { header: 'Time', cell: (appt) => appt.time, code: true },
    { header: 'Vehicle', cell: (appt) => appt.veh },
  ]

  if (jL || aL || cL) return <Loading label={t('Loading dashboard...')} />
  if (jE) return <ErrorState description={jErr?.message} onRetry={() => void jR()} />

  const mayCreate = isLive && can('jobcards', 'c')
  const newJob = mayCreate ? (
    <Button onClick={() => navigate('/job-cards')} className={isMobile ? 'col-span-2' : undefined}>
      <Icon name="Plus" size={18} />
      {t('New Job')}
    </Button>
  ) : undefined
  const shortcuts = mayCreate ? (
    <>
      <Button variant="secondary" onClick={() => navigate('/customers')}>
        <Icon name="UserPlus" size={18} />
        {t('New Customer')}
      </Button>
      <Button variant="secondary" onClick={() => navigate('/appointment-calendar')}>
        <Icon name="CalendarPlus" size={18} />
        {t('New Appointment')}
      </Button>
    </>
  ) : undefined

  return (
    <div className={isMobile ? 'flex min-w-0 flex-col gap-4' : 'flex flex-col gap-6'}>
      {isMobile ? (
        <>
          <MobilePageHeader icon="LayoutDashboard" title="Dashboard" subtitle="Welcome back" />
          <DatePill className="self-start" />
          {mayCreate ? (
            <div className="grid grid-cols-2 gap-2 [&>button]:whitespace-normal">
              {newJob}
              {shortcuts}
            </div>
          ) : null}
        </>
      ) : (
        <PageHeader
          title="Dashboard"
          titleEn="Dashboard"
          subtitle="Welcome back"
          primaryAction={newJob}
          secondaryActions={shortcuts}
        >
          <DatePill />
        </PageHeader>
      )}

      <KpiGrid label="Key figures" className={isMobile ? 'grid-cols-2 gap-3' : undefined}>
        <KpiCard dense={isMobile} label={t('Revenue')} labelEn="Revenue" value={formatSar(revenue)} context={t('All time')} />
        <KpiCard dense={isMobile} label={t('Jobs Today')} labelEn="Jobs Today" value={String(todayJobs)} context={t('Active')} to="/job-cards" />
        <KpiCard dense={isMobile} label={t('Appointments')} labelEn="Appointments" value={String(appointments.length)} context={t('Scheduled')} />
        <KpiCard dense={isMobile} label={t('Customers')} labelEn="Customers" value={String(customers.length)} context={t('Total registered')} />
      </KpiGrid>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-3">
          <div>
            <SectionTitle title={t('Recent Jobs')} titleEn={rtl ? 'Recent Jobs' : undefined} />
            <p className="m-0 mt-0.5 text-[13px] text-muted">{t('Last 5 job cards')}</p>
          </div>
          <DataTable
            caption="Recent jobs"
            columns={jobColumns}
            rows={recentJobs}
            rowKey={(job) => job.id}
            empty={t('No job cards yet')}
            onRowClick={isMobile ? (job) => navigate(`/job-card-detail?id=${job.id}`) : undefined}
            mobileCard={(job) => (
              <>
                <MobileCardHeader
                  title={job.id}
                  code
                  trailing={<StatusChip tone={toneOf(job.st)}>{t(job.st.replace(/_/g, ' '))}</StatusChip>}
                />
                <MobileCardRow>{job.cust}</MobileCardRow>
                <MobileCardRow>{job.veh}</MobileCardRow>
              </>
            )}
          />
        </div>

        <div className="flex flex-col gap-3">
          <div>
            <SectionTitle title={t('Upcoming Appointments')} titleEn={rtl ? 'Upcoming Appointments' : undefined} />
            <p className="m-0 mt-0.5 text-[13px] text-muted">{t('Next 5 appointments')}</p>
          </div>
          <DataTable
            caption="Upcoming appointments"
            columns={apptColumns}
            rows={upcomingAppointments}
            rowKey={(_, i) => `row-${i}`}
            empty={t('No upcoming appointments')}
            mobileCard={(appt) => (
              <>
                <MobileCardHeader title={appt.cust} />
                <MobileCardRow label={t('Time')}>{t(appt.time)}</MobileCardRow>
                <MobileCardRow label={t('Vehicle')}>{appt.veh}</MobileCardRow>
              </>
            )}
          />
        </div>
      </div>
    </div>
  )
}
