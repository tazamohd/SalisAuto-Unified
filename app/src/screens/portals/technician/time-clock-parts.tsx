import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { KpiCard, TONES } from '@/components/ui/KpiCard'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading, ReadOnlyNotice, TableSkeleton } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { MobileCardRow } from '@/components/shell/MobileShell'
import { dateLocale } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import {
  RepositoryError,
  type TimeClockCorrectionInput,
  type TimeClockCurrent,
  type TimeClockEntryRow,
  type TimeClockSummary,
} from '@/data/repository'

/** Presentational pieces of the technician time clock (BLK-013, pack T).
 *
 *  Props only: nothing in this file reads the repository. Each screen export
 *  (`TechnicianPortalTimeClock`, `TechnicianAppClock`,
 *  `TechnicianPortalAttendance`, the two profiles) makes its own
 *  `timeClockApi` / `useCollection('timeClockEntries')` calls in its own body —
 *  that is where the data comes from, and it is what the registry reads to
 *  know the screen is wired — and hands the results here to render.
 *
 *  Three rules shape everything below:
 *
 *   - Every time and every total is the server's. A running "in progress"
 *     elapsed time is display-only, anchored to the server's `serverNow`, and
 *     never added into a total; hours come from `GET /time-clock/summary`,
 *     never from summing the rows on screen (§A10).
 *   - Lateness and overtime are "Not configured" until the org sets a shift
 *     start or a standard day — never a `0` that reads as a measurement.
 *   - Brand palette only: blue for open/closed, orange for on-break, late and
 *     needs-correction, neutral for voided. */

/** Cache keys for the bespoke time-clock reads, under one prefix so a punch
 *  can invalidate all of them at once. */
export const TIME_CLOCK_KEYS = {
  all: ['time-clock'] as const,
  current: ['time-clock', 'current'] as const,
  summary: (range: { from?: string; to?: string }) => ['time-clock', 'summary', range] as const,
}

export type PunchAction = 'in' | 'out' | 'break' | 'resume'

/* ---------------------------------------------------------------- formats */

/** Minutes as `H:MM` — digits only, so it reads the same in both languages
 *  and needs no translated unit. */
export function formatHm(minutes: number | null | undefined): string {
  if (minutes == null) return '—'
  const whole = Math.max(0, Math.round(minutes))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

/** A calendar date (`YYYY-MM-DD`) of an instant in a named time zone. */
export function localDate(iso: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(iso))
  const pick = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${pick('year')}-${pick('month')}-${pick('day')}`
}

/** The first and last day of the month an ISO date falls in. */
export function monthRange(isoDate: string): { from: string; to: string } {
  const [y, m] = isoDate.split('-').map(Number) as [number, number]
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const mm = String(m).padStart(2, '0')
  return { from: `${y}-${mm}-01`, to: `${y}-${mm}-${String(last).padStart(2, '0')}` }
}

/** Time and date formatters in the ORG's time zone (the policy's), so a
 *  technician travelling with a phone set to another zone still sees the
 *  workshop's clock. */
export function useClockFormat(timeZone: string | undefined) {
  const { rtl } = usePreferences()
  return useMemo(() => {
    const locale = dateLocale(rtl ? 'ar' : 'en')
    const zone = timeZone ?? 'Asia/Riyadh'
    const time = new Intl.DateTimeFormat(locale, { timeZone: zone, hour: 'numeric', minute: '2-digit' })
    const date = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' })
    return {
      zone,
      time: (iso: string | null) => (iso ? time.format(new Date(iso)) : '—'),
      /** A `YYYY-MM-DD` work date, formatted without any zone shifting it. */
      day: (isoDate: string) => date.format(new Date(`${isoDate}T00:00:00Z`)),
    }
  }, [rtl, timeZone])
}

export type ClockFormat = ReturnType<typeof useClockFormat>

/** The server's clock, ticking locally for display only. The offset between
 *  `serverNow` and this device's clock is taken once per read, so a device
 *  clock that is wrong by an hour still shows the right elapsed time. */
export function useServerClock(serverNow: string | undefined): number {
  const [tick, setTick] = useState(() => Date.now())
  const [offset, setOffset] = useState(0)
  useEffect(() => {
    if (serverNow) setOffset(Date.parse(serverNow) - Date.now())
  }, [serverNow])
  useEffect(() => {
    const id = window.setInterval(() => setTick(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])
  return tick + offset
}

/** The message an API refusal carries, for inline display beside the field
 *  it names. */
export function errorText(error: unknown): { message: string; field?: string } | null {
  if (!error) return null
  if (error instanceof RepositoryError) return { message: error.message, field: error.field }
  return { message: error instanceof Error ? error.message : String(error) }
}

/* ----------------------------------------------------------------- badges */

const TONE_BADGE = {
  blue: ['var(--tint-blue)', 'var(--salis-blue)'],
  orange: ['var(--tint-orange)', 'var(--salis-orange-ink)'],
  neutral: ['var(--tint-neutral)', 'var(--text-muted)'],
} as const

const STATUS_LABEL: Record<TimeClockEntryRow['status'], string> = {
  open: 'On shift',
  on_break: 'On break',
  closed: 'Closed',
  voided: 'Voided',
}

const STATUS_TONE: Record<TimeClockEntryRow['status'], keyof typeof TONE_BADGE> = {
  open: 'blue',
  on_break: 'orange',
  closed: 'blue',
  voided: 'neutral',
}

function Pill({ tone, children }: { tone: keyof typeof TONE_BADGE; children: ReactNode }) {
  const [bg, fg] = TONE_BADGE[tone]
  return (
    <Badge background={bg} color={fg}>
      {children}
    </Badge>
  )
}

/** Is this live shift older than the policy allows? Flagged, never closed. */
export function isStale(row: TimeClockEntryRow, nowMs: number, maxShiftMinutes: number): boolean {
  return (row.status === 'open' || row.status === 'on_break') && nowMs - Date.parse(row.clockInAt) > maxShiftMinutes * 60_000
}

export function EntryStatus({ row, stale }: { row: TimeClockEntryRow; stale?: boolean }) {
  const { t } = usePreferences()
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <Pill tone={STATUS_TONE[row.status]}>{t(STATUS_LABEL[row.status])}</Pill>
      {stale ? <Pill tone="orange">{t('Needs correction')}</Pill> : null}
      {row.corrected ? (
        <span title={row.correctionReason ?? undefined}>
          <Pill tone="orange">{t('Corrected')}</Pill>
        </span>
      ) : null}
    </span>
  )
}

/* ---------------------------------------------------------------- notices */

export function DemoClockNotice() {
  const { t } = usePreferences()
  return <ReadOnlyNotice message={t('Clocking in needs a live server')} />
}

export function NotLinkedNotice() {
  const { t } = usePreferences()
  return (
    <div className="flex items-start gap-3 rounded-lg border border-border bg-tint-orange px-4 py-3 text-[13px]">
      <Icon name="Info" size={16} className="mt-0.5 flex-shrink-0 text-salis-orange-ink" />
      <div>
        <p className="font-semibold text-heading">{t('Your account is not linked to a technician record')}</p>
        <p className="mt-0.5 text-muted">{t('Ask a manager to link your user to your technician record before clocking in.')}</p>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------ status card */

export function ClockStatusCard({
  current,
  canPunch,
  onPunch,
  busy,
  error,
  fmt,
  nowMs,
  compact,
}: {
  current: TimeClockCurrent
  canPunch: boolean
  onPunch: (action: PunchAction) => void
  busy: boolean
  error: unknown
  fmt: ClockFormat
  nowMs: number
  compact?: boolean
}) {
  const { t } = usePreferences()
  const entry = current.entry
  const elapsed = entry ? Math.max(0, Math.floor((nowMs - Date.parse(entry.clockInAt)) / 60_000)) : 0
  const breakRunning = entry?.onBreakSince
    ? Math.max(0, Math.floor((nowMs - Date.parse(entry.onBreakSince)) / 60_000))
    : 0
  const failure = errorText(error)

  const headline = !entry
    ? t('Not clocked in')
    : entry.status === 'on_break'
      ? t('On break')
      : t('On shift')

  return (
    <Card className={compact ? 'rounded-xl p-4 shadow-sm' : 'rounded-2xl p-6 shadow-sm'}>
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className={`flex h-12 w-12 items-center justify-center rounded-full ${
              entry?.status === 'on_break' ? 'bg-tint-orange text-salis-orange-ink' : 'bg-tint-blue text-salis-blue'
            }`}
          >
            <Icon name={entry?.status === 'on_break' ? 'Coffee' : 'Clock'} size={22} />
          </span>
          <div>
            <p className="text-[15px] font-bold text-heading" role="status" aria-live="polite">
              {headline}
            </p>
            {entry ? (
              <p className="text-[13px] text-muted">
                {t('Since')}{' '}
                <span dir="ltr" className="font-mono">{fmt.time(entry.clockInAt)}</span>
                {' · '}
                <span dir="ltr" className="font-mono">{formatHm(elapsed)}</span>{' '}
                {t('in progress')}
                {entry.status === 'on_break' ? (
                  <>
                    {' · '}
                    {t('Break')} <span dir="ltr" className="font-mono">{formatHm(entry.breakMinutes + breakRunning)}</span>
                  </>
                ) : null}
              </p>
            ) : null}
            {current.needsCorrection ? (
              <p className="mt-1 text-[12.5px] font-semibold text-salis-orange-ink">{t('Needs correction')}</p>
            ) : null}
          </div>
        </div>

        {canPunch && current.linked ? (
          <div className="flex flex-wrap gap-2">
            {!entry ? (
              <Button size={compact ? 'lg' : 'md'} disabled={busy} onClick={() => onPunch('in')}>
                <Icon name="LogIn" size={16} />
                {t('Clock In')}
              </Button>
            ) : (
              <>
                {entry.status === 'open' ? (
                  <Button variant="outline" size={compact ? 'lg' : 'md'} disabled={busy} onClick={() => onPunch('break')}>
                    <Icon name="Coffee" size={16} />
                    {t('Start Break')}
                  </Button>
                ) : (
                  <Button variant="outline" size={compact ? 'lg' : 'md'} disabled={busy} onClick={() => onPunch('resume')}>
                    <Icon name="Play" size={16} />
                    {t('End Break')}
                  </Button>
                )}
                <Button size={compact ? 'lg' : 'md'} disabled={busy} onClick={() => onPunch('out')}>
                  <Icon name="LogOut" size={16} />
                  {t('Clock Out')}
                </Button>
              </>
            )}
          </div>
        ) : null}
      </div>
      {failure ? (
        <p role="alert" className="mt-3 text-[13px] font-medium text-salis-orange-ink">
          {failure.message}
        </p>
      ) : null}
    </Card>
  )
}

/* ------------------------------------------------------------------- KPIs */

/** The four tiles, all from the server's summary. `null` overtime renders
 *  "Not configured", never `0:00`. */
export function ClockKpis({
  today,
  week,
}: {
  today: UseQueryResult<TimeClockSummary>
  week: UseQueryResult<TimeClockSummary>
}) {
  const { t } = usePreferences()
  if (today.isLoading || week.isLoading) return <Loading inline label="Loading" />
  if (!today.data || !week.data) return null
  const overtime = week.data.totals.overtimeMinutes
  const tiles = [
    { label: t('Hours Today'), value: formatHm(today.data.totals.workedMinutes), icon: 'Clock', tone: TONES.blue, mono: true },
    { label: t('This Week'), value: formatHm(week.data.totals.workedMinutes), icon: 'CalendarDays', tone: TONES.bright, mono: true },
    { label: t('Break Time Today'), value: formatHm(today.data.totals.breakMinutes), icon: 'Coffee', tone: TONES.orange, mono: true },
    {
      label: t('Overtime'),
      value: overtime === null ? t('Not configured') : formatHm(overtime),
      icon: 'TrendingUp',
      tone: TONES.navy,
      mono: overtime !== null,
    },
  ]
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map((k) => (
        <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg={k.tone.bg} fg={k.tone.fg} mono={k.mono} />
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ table */

export function EntriesTable({
  rows,
  loading,
  error,
  onRetry,
  fmt,
  nowMs,
  maxShiftMinutes,
  showTechnician,
  onCorrect,
  onVoid,
  caption,
  empty,
}: {
  rows: readonly TimeClockEntryRow[]
  loading: boolean
  error: boolean
  onRetry: () => void
  fmt: ClockFormat
  nowMs: number
  maxShiftMinutes: number
  showTechnician: boolean
  onCorrect?: (row: TimeClockEntryRow) => void
  onVoid?: (row: TimeClockEntryRow) => void
  caption: string
  /** What an answered read with no rows says. Each screen passes its own:
   *  a technician's "you have not clocked in" is not a manager's "no one on
   *  this filter has". Falls back to the neutral wording below. */
  empty?: ReactNode
}) {
  const { t } = usePreferences()
  if (error) return <ErrorState onRetry={onRetry} />
  if (loading) return <TableSkeleton rows={4} cols={6} />

  const columns: Column<TimeClockEntryRow>[] = [
    ...(showTechnician ? [{ header: 'Technician', cell: (r: TimeClockEntryRow) => r.technicianName }] : []),
    { header: 'Date', cell: (r) => fmt.day(r.workDate) },
    { header: 'Clock In', cell: (r) => <span dir="ltr" className="font-mono">{fmt.time(r.clockInAt)}</span> },
    { header: 'Clock Out', cell: (r) => <span dir="ltr" className="font-mono">{fmt.time(r.clockOutAt)}</span> },
    { header: 'Break', cell: (r) => <span dir="ltr" className="font-mono">{formatHm(r.breakMinutes)}</span> },
    { header: 'Worked', cell: (r) => <span dir="ltr" className="font-mono">{formatHm(r.workedMinutes)}</span> },
    { header: 'Status', cell: (r) => <EntryStatus row={r} stale={isStale(r, nowMs, maxShiftMinutes)} /> },
    ...(onCorrect || onVoid
      ? [
          {
            header: 'Actions',
            cell: (r: TimeClockEntryRow) =>
              r.status === 'voided' ? null : (
                <span className="inline-flex gap-1">
                  {onCorrect ? (
                    <Button variant="ghost" size="sm" aria-label={t('Correct entry')} onClick={() => onCorrect(r)}>
                      <Icon name="Pencil" size={14} />
                    </Button>
                  ) : null}
                  {onVoid ? (
                    <Button variant="ghost" size="sm" aria-label={t('Void')} onClick={() => onVoid(r)}>
                      <Icon name="CircleX" size={14} />
                    </Button>
                  ) : null}
                </span>
              ),
          },
        ]
      : []),
  ]

  return (
    <DataTable
      caption={caption}
      columns={columns}
      rows={rows}
      rowKey={(r) => r._id ?? r.clockInAt}
      empty={empty ?? <EmptyState icon="Clock" title="No time entries recorded" description="Punches appear here once a shift is clocked in." />}
      mobileCard={(r) => (
        <>
          <MobileCardRow label={t('Date')} value={fmt.day(r.workDate)} />
          {showTechnician ? <MobileCardRow label={t('Technician')} value={r.technicianName} /> : null}
          <MobileCardRow label={t('Clock In')} value={fmt.time(r.clockInAt)} />
          <MobileCardRow label={t('Clock Out')} value={fmt.time(r.clockOutAt)} />
          <MobileCardRow label={t('Worked')} value={formatHm(r.workedMinutes)} />
          <div className="pt-1">
            <EntryStatus row={r} stale={isStale(r, nowMs, maxShiftMinutes)} />
          </div>
        </>
      )}
    />
  )
}

/** Distinct technicians in the rows a manager can see, for the filter. */
export function TechnicianFilter({
  rows,
  value,
  onChange,
}: {
  rows: readonly TimeClockEntryRow[]
  value: string
  onChange: (technicianId: string) => void
}) {
  const { t } = usePreferences()
  const options = useMemo(() => {
    const seen = new Map<string, string>()
    for (const r of rows) seen.set(r.technicianId, r.technicianName)
    return [...seen].sort((a, b) => a[1].localeCompare(b[1]))
  }, [rows])
  return (
    <Select aria-label={t('Technician')} value={value} onChange={(e) => onChange(e.target.value)} className="max-w-xs">
      <option value="">{t('All technicians')}</option>
      {options.map(([id, name]) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </Select>
  )
}

/* ------------------------------------------------------ correction modals */

/** An ISO instant as a `datetime-local` value in THIS DEVICE's zone — what
 *  the input shows and edits. */
function toLocalInput(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function CorrectionModal({
  entry,
  onClose,
  onSubmit,
  busy,
  error,
  orgTimeZone,
}: {
  entry: TimeClockEntryRow | null
  onClose: () => void
  onSubmit: (input: TimeClockCorrectionInput) => void
  busy: boolean
  error: unknown
  orgTimeZone: string
}) {
  const { t } = usePreferences()
  const [clockIn, setClockIn] = useState('')
  const [clockOut, setClockOut] = useState('')
  const [breakMinutes, setBreakMinutes] = useState('')
  const [reason, setReason] = useState('')
  useEffect(() => {
    setClockIn(toLocalInput(entry?.clockInAt ?? null))
    setClockOut(toLocalInput(entry?.clockOutAt ?? null))
    setBreakMinutes(entry ? String(entry.breakMinutes) : '')
    setReason('')
  }, [entry])

  const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const failure = errorText(error)
  const fieldError = (field: string) => (failure?.field === field ? failure.message : null)

  const submit = () => {
    if (!entry) return
    const input: TimeClockCorrectionInput = { reason: reason.trim() }
    if (clockIn && clockIn !== toLocalInput(entry.clockInAt)) input.clockInAt = new Date(clockIn).toISOString()
    if (clockOut && clockOut !== toLocalInput(entry.clockOutAt)) input.clockOutAt = new Date(clockOut).toISOString()
    if (breakMinutes !== '' && Number(breakMinutes) !== entry.breakMinutes) input.breakMinutes = Number(breakMinutes)
    onSubmit(input)
  }

  return (
    <Modal
      open={entry !== null}
      onClose={onClose}
      title="Correct entry"
      icon="Pencil"
      description={entry ? `${entry.technicianName}` : undefined}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button disabled={busy || reason.trim().length === 0} onClick={submit}>
            <Icon name="Save" size={15} />
            {t('Save correction')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-[12.5px] text-muted">
          {t('Times are entered in this device’s time zone:')}{' '}
          <span dir="ltr" className="font-mono">{deviceZone}</span>
          {deviceZone !== orgTimeZone ? (
            <>
              {' · '}
              {t('Workshop time zone:')} <span dir="ltr" className="font-mono">{orgTimeZone}</span>
            </>
          ) : null}
        </p>
        <FieldRow id="tc-in" label={t('Clock In')} error={fieldError('clockInAt')}>
          <Input id="tc-in" type="datetime-local" value={clockIn} onChange={(e) => setClockIn(e.target.value)} />
        </FieldRow>
        <FieldRow id="tc-out" label={t('Clock Out')} error={fieldError('clockOutAt')}>
          <Input id="tc-out" type="datetime-local" value={clockOut} onChange={(e) => setClockOut(e.target.value)} />
        </FieldRow>
        <FieldRow id="tc-break" label={t('Break minutes')} error={fieldError('breakMinutes')}>
          <Input
            id="tc-break"
            type="number"
            min={0}
            max={1440}
            value={breakMinutes}
            onChange={(e) => setBreakMinutes(e.target.value)}
          />
        </FieldRow>
        <FieldRow id="tc-reason" label={t('Reason')} error={fieldError('reason')}>
          <Textarea id="tc-reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} />
        </FieldRow>
        {failure && !['clockInAt', 'clockOutAt', 'breakMinutes', 'reason'].includes(failure.field ?? '') ? (
          <p role="alert" className="text-[13px] font-medium text-salis-orange-ink">{failure.message}</p>
        ) : null}
      </div>
    </Modal>
  )
}

export function VoidModal({
  entry,
  onClose,
  onSubmit,
  busy,
  error,
}: {
  entry: TimeClockEntryRow | null
  onClose: () => void
  onSubmit: (reason: string) => void
  busy: boolean
  error: unknown
}) {
  const { t } = usePreferences()
  const [reason, setReason] = useState('')
  useEffect(() => setReason(''), [entry])
  const failure = errorText(error)
  return (
    <Modal
      open={entry !== null}
      onClose={onClose}
      title="Void entry"
      icon="CircleX"
      destructive
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button disabled={busy || reason.trim().length === 0} onClick={() => onSubmit(reason.trim())}>
            {t('Void')}
          </Button>
        </>
      }
    >
      <FieldRow id="tc-void-reason" label={t('Reason')} error={failure?.message ?? null}>
        <Textarea id="tc-void-reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} />
      </FieldRow>
    </Modal>
  )
}

function FieldRow({
  id,
  label,
  error,
  children,
}: {
  id: string
  label: string
  error: string | null
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[12.5px] font-semibold text-heading">
        {label}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-[12.5px] font-medium text-salis-orange-ink">
          {error}
        </p>
      ) : null}
    </div>
  )
}
