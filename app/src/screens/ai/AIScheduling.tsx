import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { usePreferences } from '@/providers/PreferencesProvider'
import { predictiveApi, type SchedulingSuggestions } from '@/data/repository'
import { LiveOnlyNotice } from '@/screens/portals/purchase/insights'
import { Pill, todayIso } from '@/screens/compliance/shared'
import { MethodNote, Num, PredictivePage, SERVICE_LABELS, SettingsPanel, clock, pct } from './predictive-kit'

/** AI Scheduling (BLK-013 wave 2, pack AJ; feature-map 016). Rendered the
 *  kit's all-zero tiles ("Slots Suggested", "Conflicts Avoided").
 *
 *  No model: `GET /predictive/scheduling` lists, for a date and a job length,
 *  every gap in each bay's day between the recorded appointments that is long
 *  enough, earliest first, within the working day — checked with the same
 *  overlap rule the booking route enforces, so a suggestion is never one the
 *  booking would refuse. Beside each slot, the technicians with no appointment
 *  overlapping it, ranked like Smart Assignment. Which bays exist and when the
 *  day opens and closes are the organization's to say (D-209..D-211); nothing
 *  records a bay list. Booking stays on the appointments calendar. "Accepted"
 *  and "conflicts avoided" are dropped: nothing records either. */
type Suggestion = SchedulingSuggestions['suggestions'][number]

export function AIScheduling() {
  const { t } = usePreferences()
  const [date, setDate] = useState(todayIso())
  const [duration, setDuration] = useState('60')
  const [service, setService] = useState('')
  const minutes = Number(duration)
  const validDuration = /^\d+$/.test(duration) && minutes >= 5 && minutes <= 1440
  const scheduling = useQuery({
    queryKey: ['predictive', 'scheduling', date, minutes, service],
    queryFn: () => predictiveApi!.scheduling({ date, durationMins: minutes, service: service || undefined }),
    enabled: predictiveApi !== null && validDuration && /^\d{4}-\d{2}-\d{2}$/.test(date),
  })

  const page = (children: ReactNode) => (
    <PredictivePage icon="Sparkles" title="AI Scheduling" subtitle="Free bay slots from recorded appointments">
      {children}
    </PredictivePage>
  )
  if (predictiveApi === null) return page(<LiveOnlyNotice endpoint="predictive/scheduling" />)
  const data = scheduling.data

  const columns: Column<Suggestion>[] = [
    { header: 'Bay', cell: (s) => s.bay, code: true },
    { header: 'Suggested slot', cell: (s) => <Num>{clock(s.startMinute)}–{clock(s.endMinute)}</Num> },
    { header: 'Free until', cell: (s) => <Num>{clock(s.gapEndMinute)}</Num> },
    {
      header: 'Free technicians',
      cell: (s) =>
        s.freeTechnicians === null ? (
          <span className="text-muted">—</span>
        ) : s.freeTechnicians.length === 0 ? (
          <span className="text-muted">{t('None free')}</span>
        ) : (
          <span className="flex flex-wrap items-center gap-1">
            {s.freeTechnicians.map((tech) => (
              <Pill key={tech.id} tone={tech.skillMatch ? 'blue' : 'neutral'}>
                {tech.rank}. {tech.name}
              </Pill>
            ))}
            {s.freeTechnicianCount !== null && s.freeTechnicianCount > s.freeTechnicians.length ? (
              <span className="text-[12px] text-muted">
                +{s.freeTechnicianCount - s.freeTechnicians.length}
              </span>
            ) : null}
          </span>
        ),
    },
  ]

  return page(
    <>
      <MethodNote>
        {t('Earliest-fit gaps in each configured bay between the appointments recorded for the date (cancelled and no-show ones free their slot), within the working day, checked with the same overlap rule the booking uses. Free technicians have no appointment overlapping the slot, ranked by qualifying specialty, open jobs and same-service experience. Book a slot on the appointments calendar.')}
      </MethodNote>

      <Card className="flex flex-wrap items-end gap-3 p-4">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-muted">{t('Date')}</span>
          <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} aria-label={t('Date')} dir="ltr" inputSize="sm" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-muted">{t('Job length (minutes)')}</span>
          <Input
            value={duration}
            onChange={(event) => setDuration(event.target.value)}
            inputMode="numeric"
            dir="ltr"
            inputSize="sm"
            aria-label={t('Job length (minutes)')}
            className="w-28 font-mono"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-muted">{t('Service')}</span>
          <Select value={service} onChange={(event) => setService(event.target.value)} aria-label={t('Service')}>
            <option value="">{t('Any service')}</option>
            {Object.entries(SERVICE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {t(label)}
              </option>
            ))}
          </Select>
        </label>
        {!validDuration ? <p className="m-0 text-[12.5px] text-salis-orange">{t('Enter a job length between 5 and 1440 minutes.')}</p> : null}
      </Card>

      {scheduling.isError ? <ErrorState description={scheduling.error?.message} onRetry={() => void scheduling.refetch()} /> : null}

      {data ? (
        <SettingsPanel
          title="Scheduling parameters"
          refresh={['predictive', 'scheduling']}
          specs={[
            { setting: data.settings.bays, label: 'Bays (comma-separated)', module: 'appointments', kind: 'list' },
            { setting: data.settings.start, label: 'Day opens (minutes past midnight, 480 = 08:00)', module: 'appointments', kind: 'number', min: 0, max: 1439 },
            { setting: data.settings.end, label: 'Day closes (minutes past midnight, 1020 = 17:00)', module: 'appointments', kind: 'number', min: 1, max: 1440 },
            {
              setting: data.settings.specialties,
              label: 'Qualifying specialties',
              module: 'technicians',
              kind: 'readonly',
              display: () => t('Set on Smart Assignment'),
            },
          ]}
        />
      ) : null}

      {data?.invertedHours ? <p className="m-0 text-[12.5px] text-salis-orange">{t('The working day closes before it opens; correct the hours to see slots.')}</p> : null}

      {data ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          <KpiCard label={t('Appointments on the date')} value={String(data.appointmentsOnDate)} icon="CalendarDays" bg="var(--tint-blue)" fg="var(--salis-blue)" />
          <KpiCard
            label={t('Bay utilisation')}
            value={data.utilisationBps === null ? t('Not configured') : pct(data.utilisationBps)}
            icon="Gauge"
            bg="var(--tint-neutral)"
            fg="var(--text-muted)"
          />
          <KpiCard
            label={t('Free slots')}
            value={data.configured ? String(data.totalSuggestions ?? 0) : '—'}
            icon="Sparkles"
            bg="var(--tint-bright)"
            fg="var(--salis-blue-bright)"
          />
        </div>
      ) : null}

      {data && !data.configured ? (
        <EmptyState icon="Sparkles" title={t('No slots until the bays and working hours are configured')} />
      ) : (
        <DataTable
          caption="Suggested slots"
          columns={columns}
          rows={data?.suggestions ?? []}
          loading={scheduling.isLoading}
          rowKey={(s) => `${s.bay}@${s.startMinute}`}
          empty={<EmptyState icon="Sparkles" title={t('No gap long enough on this date')} />}
          mobileCard={(s) => (
            <>
              <MobileCardHeader title={`${s.bay} · ${clock(s.startMinute)}–${clock(s.endMinute)}`} />
              <MobileCardRow label={t('Free until')}>{clock(s.gapEndMinute)}</MobileCardRow>
              <MobileCardRow label={t('Free technicians')}>
                {s.freeTechnicians === null ? '—' : s.freeTechnicians.map((tech) => tech.name).join(', ') || t('None free')}
              </MobileCardRow>
            </>
          )}
        />
      )}
      {data && !data.techniciansIncluded ? (
        <p className="m-0 text-[12.5px] text-muted">{t('Free technicians are not shown: they need access to the technician roster.')}</p>
      ) : null}
    </>,
  )
}
