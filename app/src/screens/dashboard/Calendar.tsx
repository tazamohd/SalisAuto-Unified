import { useMemo, useState } from 'react'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { Bilingual } from '@/components/ui/Bilingual'
import { DatePill } from '@/components/ui/DatePill'
import { CalendarView, type CalendarEvent } from '@/components/ui/CalendarView'
import { useIsMobile } from '@/lib/useMediaQuery'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCollection } from '@/data/useCollection'
import { MobileCard, MobileCardHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const

export function Calendar() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { data: rawAppts = [], isLoading, isError, error, refetch } = useCollection('appointments')
  const rows = rawAppts as unknown as readonly Record<string, string>[]
  const [selectedDay, setSelectedDay] = useState<Date | null>(null)
  /* The month the calendar opens on is the current one: a fixed month would
   * show an empty grid for every booking made since. */
  const [today] = useState(() => new Date())

  const events: CalendarEvent[] = useMemo(() => {
    return rows
      .map((a, i) => {
        const d = a.scheduledDate ?? a.date ?? ''
        if (!d) return null
        return {
          id: `appt-${i}`,
          date: d,
          label: a.customerName ?? t('Appointment'),
          data: a,
        }
      })
      .filter(Boolean) as CalendarEvent[]
  }, [rows, t])

  const selectedAppointments = useMemo(() => {
    if (!selectedDay) return []
    const y = selectedDay.getFullYear()
    const m = selectedDay.getMonth()
    const d = selectedDay.getDate()
    return events.filter((ev) => {
      const date = new Date(ev.date)
      return date.getFullYear() === y && date.getMonth() === m && date.getDate() === d
    })
  }, [selectedDay, events])

  const handleDateClick = (date: Date) => {
    setSelectedDay(date)
  }

  const renderDay = (date: Date, dayEvents: readonly CalendarEvent[]) => {
    const day = date.getDate()
    const isSelected = selectedDay && selectedDay.getDate() === day &&
      selectedDay.getMonth() === date.getMonth() && selectedDay.getFullYear() === date.getFullYear()
    const hasAppts = dayEvents.length > 0
    return (
      <div
        className={
          'relative flex h-9 w-full items-center justify-center rounded-lg text-sm transition-colors ' +
          (isSelected
            ? 'bg-salis-blue font-bold text-white'
            : hasAppts
              ? 'bg-blue-tint font-semibold text-blue-ink hover:bg-row-hover'
              : 'bg-transparent text-body hover:bg-inset')
        }
      >
        {day}
        {hasAppts && !isSelected && (
          <span aria-hidden className="absolute bottom-1 h-1 w-1 rounded-full bg-salis-blue" />
        )}
      </div>
    )
  }

  const monthLabel = selectedDay
    ? `${t(MONTHS[selectedDay.getMonth()])} ${selectedDay.getDate()}, ${selectedDay.getFullYear()}`
    : null

  const header = <PageHeader title="Calendar" titleEn="Calendar" subtitle={t('Schedule')}><DatePill date={today} /></PageHeader>

  if (isLoading) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <Card padded aria-busy="true" className="flex flex-col gap-3">
          <Skeleton className="h-5 w-1/3" />
          <Skeleton className="h-48" />
          <span className="sr-only" role="status">{t('Loading calendar...')}</span>
        </Card>
      </div>
    )
  }
  if (isError) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <Card>
          <ErrorState description={error?.message} onRetry={() => void refetch()} />
        </Card>
      </div>
    )
  }

  const apptRow = (a: Record<string, string>) => (
    <>
      <p className="m-0 text-[13px] font-semibold text-heading">{a.customerName ?? t('Appointment')}</p>
      <p className="m-0 text-xs text-muted">
        <span dir="ltr" className="font-mono">{a.scheduledTime ?? a.time ?? '—'}</span>
        {a.serviceType ?? a.type ? ` · ${a.serviceType ?? a.type}` : ''}
      </p>
    </>
  )

  /* The read answered with no appointments at all. "Click a day" would send
   * the reader hunting through a month in which every day is empty, so the
   * panel says so up front; the calendar itself stays navigable. */
  const noneBooked = rows.length === 0
  const noneBookedState = (
    <EmptyState
      icon="CalendarX"
      title="No appointments booked yet"
      description="Appointments appear on this calendar as soon as one is booked."
    />
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <MobileCard>
          <CalendarView
            events={events}
            initialDate={today}
            onDateClick={handleDateClick}
            renderDay={renderDay}
          />
        </MobileCard>
        {noneBooked ? noneBookedState : null}
        {selectedDay && !noneBooked && (
          <div className="flex flex-col gap-2">
            <h2 className="m-0 font-display text-base font-bold text-heading">{monthLabel}</h2>
            {selectedAppointments.length === 0 ? (
              <EmptyState icon="CalendarX" title={t('No appointments')} description={t('Nothing is booked on this day.')} />
            ) : (
              selectedAppointments.map((ev) => {
                const a = ev.data as Record<string, string>
                return (
                  <MobileCard key={ev.id}>
                    <MobileCardHeader
                      leading={
                        <div className="flex items-center gap-2">
                          <span className="flex rounded-lg bg-blue-tint p-1.5 text-blue-ink" aria-hidden><Icon name="Clock" size={14} /></span>
                          <div>{apptRow(a)}</div>
                        </div>
                      }
                      trailing={a.status ? <StatusChip tone={toneOf(a.status)}>{t(a.status)}</StatusChip> : undefined}
                    />
                  </MobileCard>
                )
              })
            )}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}

      <div className="grid grid-cols-[minmax(0,1fr)_340px] items-start gap-6">
        <Card padded>
          <CalendarView
            events={events}
            initialDate={today}
            onDateClick={handleDateClick}
            renderDay={renderDay}
          />
        </Card>
        <Card padded>
          <h2 className="m-0 mb-3 font-display text-base font-bold text-heading">
            {monthLabel ?? <Bilingual inline en="Select a day" />}
          </h2>
          {noneBooked ? (
            noneBookedState
          ) : !selectedDay ? (
            <p className="text-sm text-muted">{t('Click a day to see appointments')}</p>
          ) : selectedAppointments.length === 0 ? (
            <EmptyState icon="CalendarX" title={t('No appointments')} description={t('Nothing is booked on this day.')} />
          ) : (
            <div className="flex flex-col gap-2.5">
              {selectedAppointments.map((ev) => {
                const a = ev.data as Record<string, string>
                return (
                  <div key={ev.id} className="flex items-center gap-2.5 rounded-lg border border-border p-3">
                    <span className="flex rounded-lg bg-blue-tint p-1.5 text-blue-ink" aria-hidden><Icon name="Clock" size={14} /></span>
                    <div className="min-w-0 flex-1">{apptRow(a)}</div>
                    <StatusChip tone={a.status ? toneOf(a.status) : 'progress'}>{t(a.status ?? 'Scheduled')}</StatusChip>
                  </div>
                )
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
