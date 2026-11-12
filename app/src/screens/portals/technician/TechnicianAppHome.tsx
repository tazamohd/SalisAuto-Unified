import { Card } from '@/components/ui/Card'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection } from '@/data/useCollection'
import { DatePill } from '@/components/ui/DatePill'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { isDone, todayIso, type AppointmentRow } from '../portal-data'
import type { JobRow } from '@/screens/workshop/stages'

/* This screen was MOCK_ONLY (BLK-004): every KPI (5 jobs today, "6.5h
 * logged" — the exact invented figure TechnicianPortal.tsx's own comment
 * says was deliberately dropped — 2 unread) and every notification row was
 * hardcoded fixture data, and the greeting hardcoded "Ahmed" instead of the
 * signed-in technician.
 *
 * Jobs Today and Completed are now real, from the same `jobs`/`appointments`
 * collections and the same `isDone`/`todayIso` helpers TechnicianPortal.tsx
 * uses. Hours Logged has no time-clock collection — shown as "Not
 * connected", the same honest placeholder TechnicianMobile.tsx already uses,
 * rather than an invented figure. There is no notifications collection in
 * Repository (app/src/data/repository.ts) or API_REGISTRY.json, so the
 * notification feed is an honest GAP note instead of invented messages. */
export function TechnicianAppHome() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const { userName } = useSession()

  const jobs = useCollection('jobs')
  const appointments = useCollection('appointments')

  const rows = (jobs.data ?? []) as readonly JobRow[]
  const today = todayIso()
  const schedule = ((appointments.data ?? []) as readonly AppointmentRow[]).filter(
    (row) => !row.scheduledDate || row.scheduledDate === today
  )
  /* A failed read shows "—", never a 0 the technician would plan their day
   * around, and the page says so with a retry (BLK-013 pack U). */
  const failed = [jobs, appointments].filter((read) => read.isError)
  const figure = (read: { isLoading: boolean; isError: boolean }, value: number) =>
    read.isLoading ? '…' : read.isError ? '—' : String(value)

  const kpis = [
    { label: 'Jobs Today', value: figure(appointments, schedule.length) },
    { label: 'Completed', value: figure(jobs, rows.filter(isDone).length) },
    { label: 'Hours Logged', value: t('Not connected') },
  ]

  const loadError =
    failed.length > 0 ? (
      <Card>
        <ErrorState
          title={t('Your figures could not be loaded')}
          description={failed[0]?.error?.message}
          onRetry={() => {
            for (const read of failed) void read.refetch()
          }}
        />
      </Card>
    ) : null

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Home"
        titleEn="Home"
        subtitle={`${t(isMobile ? 'Welcome' : 'Welcome back')}${rtl ? '، ' : ', '}${userName}`}
        compact={isMobile}
      >
        {isMobile ? null : <DatePill />}
      </PageHeader>
      {loadError}

      <KpiGrid label="Key figures" className={isMobile ? 'grid-cols-3 gap-3' : 'xl:grid-cols-3'}>
        {kpis.map((k) => (
          <KpiCard key={k.label} label={t(k.label)} labelEn={k.label} value={k.value} />
        ))}
      </KpiGrid>

      <Card padded>
        <h2 className="m-0 mb-4 font-display text-base font-bold text-heading desktop:text-xl">{t('Notifications')}</h2>
        <EmptyState
          icon="Bell"
          title={t('Notifications has no data source yet')}
          description={t('Job assignments, parts updates and schedule changes are not recorded by any system this API exposes.')}
        />
      </Card>
    </div>
  )
}
