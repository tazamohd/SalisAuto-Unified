import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Avatar } from '@/components/ui/Avatar'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import { useIsMobile } from '@/lib/useMediaQuery'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { MAX_PAGE_SIZE, useCollection, type RowOf } from '@/data/useCollection'
import { technicianKpiApi } from '@/data/repository/apis-technician-kpis'
import { todayIso } from '@/screens/portals/portal-data'
import { AppointmentForm } from './AppointmentForm'
import { minuteOf, durationOf, serviceTint, type Appointment } from './schedule'

type Technician = RowOf<'technicians'> & { _id?: string }

/** The technician schedule — today's bookings grouped under each technician,
 *  with a utilization bar.
 *
 *  Utilization is booked minutes over the technician's own day: today's
 *  published shift, else the attendance policy's standard day, both resolved
 *  by the server. With neither it reads "not available"; no day length is
 *  assumed. The roster is the *union* of the `technicians` collection and the
 *  technicians named on appointments — because the seed does not reconcile the
 *  two (appointments carry `technicianName` strings with no `technicianId`, and
 *  those names are not the roster's names), grouping on the roster alone would
 *  show every technician idle while the day's work floated free. The union keeps
 *  the schedule honest until the seed links appointments to technician ids (a
 *  gap noted in `workshop-approval-gaps.test.ts`). "Assign Job" books an
 *  appointment — there is no separate schedule-assignment endpoint, so it reuses
 *  the booking form rather than pretending a different action exists. */
export function TechnicianSchedule() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const technicians = useCollection('technicians')
  /* "Today's assignments": the server filters to today's date and returns the
   * whole day (up to the page ceiling), so another day's bookings never count
   * toward today's list or utilisation. */
  /* Audit RH2: HR opens this page with technicians:v but no appointments:v,
   * and the read used to 403 the whole page. Without the right we skip the
   * read and show the roster alone, with a line saying why the day is empty. */
  const canSeeAppointments = can('appointments', 'v')
  const appointments = useCollection(
    'appointments',
    {
      filter: { scheduledDate: todayIso() },
      sort: 'startMinute:asc',
      pageSize: MAX_PAGE_SIZE,
    },
    { enabled: canSeeAppointments },
  )
  const dayLengths = useQuery({
    queryKey: ['technician-kpis', 'day-lengths', todayIso()],
    queryFn: () => technicianKpiApi!.dayLengths(todayIso()),
    enabled: technicianKpiApi !== null,
  })
  const dayMinutes = new Map(dayLengths.data?.technicians.map((row) => [row.technicianId, row.minutes]))
  const [assigning, setAssigning] = useState(false)
  useMobileAppBar({ title: t('Technician Schedule') })

  const techRows = (technicians.data ?? []) as readonly Technician[]
  const apptRows = (appointments.data ?? []) as readonly Appointment[]

  const byTech = useMemo(() => {
    const map = new Map<string, Appointment[]>()
    for (const appt of apptRows) {
      const key = (appt.tech ?? '').trim()
      if (!key) continue
      const list = map.get(key) ?? []
      list.push(appt)
      map.set(key, list)
    }
    for (const list of map.values()) {
      list.sort((a, b) => (minuteOf(a) ?? 0) - (minuteOf(b) ?? 0))
    }
    return map
  }, [apptRows])

  /** Roster ∪ technicians-with-work. The roster carries specialty and rating; a
   *  technician who only appears on appointments is added as a name-only row so
   *  their day is not lost. */
  const roster = useMemo(() => {
    type Row = { name: string; specialty?: string; _id?: string }
    const rows: Row[] = techRows.map((tech) => ({ name: tech.name, specialty: tech.specialty, _id: tech._id }))
    const known = new Set(rows.map((row) => row.name.trim()))
    for (const name of byTech.keys()) {
      if (!known.has(name)) {
        rows.push({ name })
        known.add(name)
      }
    }
    return rows
  }, [techRows, byTech])

  const isLoading = technicians.isLoading || appointments.isLoading
  const isError = technicians.isError || appointments.isError

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Technician Schedule"
        titleEn="Rota"
        subtitle="Today's assignments and utilization"
        compact={isMobile}
        breadcrumb={isMobile ? undefined : [{ label: 'Dashboard', to: '/dashboard' }, { label: 'Technician Schedule' }]}
        primaryAction={
          can('appointments', 'c') ? (
            <Button onClick={() => setAssigning(true)}>
              <Icon name="Plus" size={18} />
              {t('Assign Job')}
            </Button>
          ) : undefined
        }
      />

      {!canSeeAppointments ? (
        <p className="m-0 text-sm text-muted">
          {t("Bookings are hidden because your role can't view appointments.")}
        </p>
      ) : null}

      {isError ? (
        <Card>
        <ErrorState
          title={t("Couldn't load this")}
          description={technicians.error?.message ?? appointments.error?.message}
          onRetry={() => {
            void technicians.refetch()
            void appointments.refetch()
          }}
        />
        </Card>
      ) : isLoading ? (
        <Card>
          <Loading label="Loading schedule..." />
        </Card>
      ) : roster.length === 0 ? (
        <Card>
          <EmptyState
            icon="Users"
            title={t('No technicians yet')}
            description={t('Add a technician to start assigning work.')}
          />
        </Card>
      ) : (
        <div className={isMobile ? 'flex flex-col gap-4' : 'grid grid-cols-1 gap-5 md:grid-cols-2'}>
          {roster.map((tech) => {
            const jobs = byTech.get(tech.name.trim()) ?? []
            const bookedMinutes = jobs.reduce((sum, appt) => sum + durationOf(appt), 0)
            const length = tech._id ? dayMinutes.get(tech._id) : undefined
            const utilization = length ? Math.min(100, Math.round((bookedMinutes / length) * 100)) : null
            return (
              <Card key={tech._id ?? tech.name} padded className="flex flex-col gap-4">
                <div className="flex items-center gap-3">
                  <Avatar name={tech.name} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="m-0 text-sm font-bold text-heading">{tech.name}</p>
                    <p className="m-0 mt-0.5 text-xs text-muted">{tech.specialty ? t(tech.specialty) : t('Technician')}</p>
                  </div>
                  <div className="text-end">
                    <span dir="ltr" className="font-mono text-base font-semibold text-heading">
                      {utilization === null ? '—' : `${utilization}%`}
                    </span>
                    <p className="m-0 text-xs text-muted">{t('Utilization')}</p>
                    {utilization === null ? <p className="m-0 text-xs text-muted">{t('Not available')}</p> : null}
                  </div>
                </div>

                {utilization === null ? null : (
                  <div
                    className="h-2 overflow-hidden rounded-full bg-chip"
                    role="progressbar"
                    aria-valuenow={utilization}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={t('Utilization')}
                  >
                    <div className="h-full rounded-full bg-salis-blue" style={{ width: `${utilization}%` }} />
                  </div>
                )}

                {jobs.length === 0 ? (
                  <p className="m-0 py-2 text-center text-xs text-muted">
                    {t('No jobs scheduled today')}
                  </p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {jobs.map((appt) => {
                      const tint = serviceTint(appt.svc)
                      return (
                        <div
                          key={appt._id ?? `${appt.cust}-${t(appt.time)}`}
                          className="flex items-center gap-2.5 rounded-lg px-2.5 py-2"
                          style={{ background: tint.bg, color: tint.fg }}
                        >
                          <span className="flex-shrink-0 font-mono text-xs font-semibold" dir="ltr">
                            {t(appt.time)}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="m-0 truncate text-sm font-semibold">{appt.cust}</p>
                            <p className="m-0 mt-0.5 truncate text-xs">
                              {t(appt.svc)} — {appt.veh}
                            </p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}

      <AppointmentForm open={assigning} onClose={() => setAssigning(false)} />
    </div>
  )
}
