import { useMemo, useState } from 'react'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, type RowOf } from '@/data/useCollection'
import { MobileCard, MobileCardHeader, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { OpsNote } from './ops-notes'
import { durationOf, minuteOf, type Appointment } from './schedule'

type BayRow = RowOf<'serviceBays'>

/** Open bookings only — a cancelled or no-show slot does not occupy a bay. */
const OPEN_STATUSES = new Set(['confirmed', 'awaiting'])

interface BaySlot {
  bay: string
  hour: string
  vehicle: string | null
  customer: string | null
  timeLabel: string | null
  status: 'occupied'
}

function hourKey(minute: number): string {
  const h = Math.floor(minute / 60) % 24
  return `${String(h).padStart(2, '0')}:00`
}

/** The bay grid is the real `appointments` collection (bay + time), not a
 *  literal. Job cards carry a bay on the server but no scheduled minute, so
 *  they back the Active Jobs KPI only. Bays come from `serviceBays` when the
 *  tenant has configured them; otherwise from bay labels the appointments
 *  themselves name. With neither, the screen says so instead of inventing a
 *  floor plan (DEF-090). */
export function WorkshopCalendar() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const maySeeAppointments = can('appointments', 'v')
  const appointments = useCollection('appointments', undefined, { enabled: maySeeAppointments })
  const bays = useCollection('serviceBays')
  const jobs = useCollection('jobs')
  const [selectedBay, setSelectedBay] = useState<string | null>(null)

  const appointmentRows = (appointments.data ?? []) as readonly Appointment[]
  const bayRows = (bays.data ?? []) as readonly BayRow[]
  const jobRows = jobs.data ?? []

  const openAppointments = useMemo(
    () =>
      appointmentRows.filter(
        (appt) =>
          OPEN_STATUSES.has(appt.status) &&
          Boolean((appt.bay ?? '').trim()) &&
          minuteOf(appt) !== null,
      ),
    [appointmentRows],
  )

  const bayLabels = useMemo(() => {
    const fromRepo = bayRows
      .filter((bay) => bay.status === 'active')
      .map((bay) => bay.name || bay.code)
      .filter(Boolean)
    if (fromRepo.length > 0) return fromRepo
    const fromAppointments = [...new Set(openAppointments.map((appt) => appt.bay.trim()))]
    return fromAppointments.sort((a, b) => a.localeCompare(b))
  }, [bayRows, openAppointments])

  const hourLabels = useMemo(() => {
    const hours = new Set<string>()
    for (const appt of openAppointments) {
      const start = minuteOf(appt)
      if (start === null) continue
      const mins = durationOf(appt)
      for (let offset = 0; offset < mins; offset += 60) {
        hours.add(hourKey(start + offset))
      }
    }
    return [...hours].sort((a, b) => Number(a.slice(0, 2)) - Number(b.slice(0, 2)))
  }, [openAppointments])

  const slots = useMemo(() => {
    const map = new Map<string, BaySlot>()
    for (const appt of openAppointments) {
      const bay = appt.bay.trim()
      const start = minuteOf(appt)
      if (start === null) continue
      const mins = durationOf(appt)
      for (let offset = 0; offset < mins; offset += 60) {
        const hour = hourKey(start + offset)
        const key = `${bay}|${hour}`
        if (map.has(key)) continue
        map.set(key, {
          bay,
          hour,
          vehicle: appt.veh || null,
          customer: appt.cust || null,
          timeLabel: appt.time || null,
          status: 'occupied',
        })
      }
    }
    return map
  }, [openAppointments])

  const isLoading = appointments.isLoading || bays.isLoading || jobs.isLoading
  const isError = appointments.isError || bays.isError || jobs.isError
  const firstError = appointments.error ?? bays.error ?? jobs.error

  if (isLoading) return <Loading label="Loading calendar..." />
  if (isError) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="CalendarDays" title={t('Workshop Calendar')} subtitle={t('Workshop')} />
        <ErrorState
          description={firstError?.message}
          onRetry={() => {
            void appointments.refetch()
            void bays.refetch()
            void jobs.refetch()
          }}
        />
      </div>
    )
  }

  const hasGrid = bayLabels.length > 0 && hourLabels.length > 0
  const occupiedSlots = hasGrid ? slots.size : 0
  const availableSlots = hasGrid ? bayLabels.length * hourLabels.length - occupiedSlots : 0
  const activeJobs = jobRows.length
  const showSchedule = maySeeAppointments && hasGrid

  const kpis = [
    { label: t('Active Jobs'), value: String(activeJobs), icon: 'Wrench', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
    {
      label: t('Occupied Slots'),
      value: hasGrid ? String(occupiedSlots) : '—',
      icon: 'Clock',
      bg: 'var(--tint-orange)',
      fg: 'var(--salis-orange)',
    },
    {
      label: t('Available Slots'),
      value: hasGrid ? String(availableSlots) : '—',
      icon: 'CheckCircle',
      bg: 'var(--tint-bright)',
      fg: 'var(--salis-blue-bright)',
    },
    { label: t('Bays'), value: String(bayLabels.length), icon: 'LayoutGrid', bg: 'var(--tint-navy)', fg: 'var(--text-heading)' },
  ]

  const filteredSlots = selectedBay
    ? [...slots.values()].filter((slot) => slot.bay === selectedBay)
    : [...slots.values()]

  const bayColumns: Column<string>[] = showSchedule
    ? [
        { header: 'Time', cell: (h) => h, code: true },
        ...bayLabels.map((bay) => ({
          header: bay,
          cell: (hour: string) => {
            const slot = slots.get(`${bay}|${hour}`)
            if (slot) {
              return (
                <div className="rounded-lg bg-salis-blue/[.06] p-2">
                  <p className="text-xs font-semibold text-heading">{slot.vehicle}</p>
                  <p className="text-[10px] text-muted">
                    {slot.customer}
                    {slot.timeLabel ? ` · ${slot.timeLabel}` : ''}
                  </p>
                </div>
              )
            }
            return <span className="text-xs text-faint">—</span>
          },
        })),
      ]
    : []

  const gapBody = !maySeeAppointments ? (
    <OpsNote title={t('Schedule not shown for this role')}>
      {t('This screen maps to the job-cards module. Your role can open it but cannot view appointments, so the bay time grid is not rendered.')}
    </OpsNote>
  ) : bayLabels.length === 0 ? (
    <EmptyState
      icon="LayoutGrid"
      title={t('No service bays yet')}
      description={t('Add a bay, or book an appointment that names one. The grid is never invented.')}
    />
  ) : (
    <EmptyState
      icon="CalendarX"
      title={t('No appointments scheduled')}
      description={t('Booked appointments place themselves on the bay grid. Nothing is scheduled here yet.')}
    />
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="CalendarDays" title={t('Workshop Calendar')} subtitle={t('Workshop')} />
        <div className="grid grid-cols-2 gap-3">
          {kpis.map((k) => (
            <MobileCard key={k.label}>
              <span className="flex rounded-lg p-1.5" style={{ background: k.bg, color: k.fg }} aria-hidden><Icon name={k.icon} size={14} /></span>
              <p className="mt-1.5 text-[11px] text-muted">{k.label}</p>
              <p className="font-mono text-sm font-bold text-heading">{k.value}</p>
            </MobileCard>
          ))}
        </div>
        {showSchedule ? (
          <>
            <ChipGroup label={t('Bay')}>
              <Chip label={t('All Bays')} selected={!selectedBay} onToggle={() => setSelectedBay(null)} />
              {bayLabels.map((bay) => (
                <Chip key={bay} label={t(bay)} selected={selectedBay === bay} onToggle={() => setSelectedBay(bay)} />
              ))}
            </ChipGroup>
            {filteredSlots.length === 0 ? (
              <EmptyState
                icon="CalendarX"
                title={t('No bookings on this bay')}
                description={t('Nothing is scheduled here. Pick another bay or All Bays.')}
              />
            ) : null}
            {filteredSlots.map((slot) => (
              <MobileCard key={`${slot.bay}-${slot.hour}`}>
                <MobileCardHeader
                  leading={
                    <div className="flex items-center gap-2">
                      <span className="flex rounded-lg p-1.5 bg-tint-blue text-salis-blue" aria-hidden><Icon name="Wrench" size={14} /></span>
                      <div>
                        <p className="text-[13px] font-semibold text-heading">{slot.vehicle}</p>
                        <p className="text-xs text-muted">
                          {t(slot.bay)} · {slot.hour}
                          {slot.timeLabel ? ` · ${slot.timeLabel}` : ''}
                          {slot.customer ? ` · ${slot.customer}` : ''}
                        </p>
                      </div>
                    </div>
                  }
                />
              </MobileCard>
            ))}
          </>
        ) : (
          gapBody
        )}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="CalendarDays" title={t('Workshop Calendar')} subtitle={t('Workshop')} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {kpis.map((k) => (
          <Card key={k.label} className="rounded-xl p-4 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="flex rounded-lg p-1.5" style={{ background: k.bg, color: k.fg }} aria-hidden><Icon name={k.icon} size={16} /></span>
              <span className="text-xs font-medium text-muted">{k.label}</span>
            </div>
            <p className="mt-2 font-display text-xl font-black text-heading">{k.value}</p>
          </Card>
        ))}
      </div>

      {showSchedule ? (
        <DataTable
          caption={t('Bay schedule')}
          columns={bayColumns}
          rows={[...hourLabels]}
          rowKey={(h) => h}
        />
      ) : (
        <Card className="p-4">{gapBody}</Card>
      )}

      {!maySeeAppointments ? null : (
        <OpsNote title={t('Where this grid comes from')} icon="Database">
          {t('Bay columns are service bays (or bay labels on bookings). Occupied cells are open appointments with a bay and a time. Job cards count under Active Jobs; they carry no scheduled minute.')}
        </OpsNote>
      )}
    </div>
  )
}
