import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { KpiCard, TONES } from '@/components/ui/KpiCard'
import { Select } from '@/components/ui/Select'
import { StatusBadge } from '@/components/ui/Badge'
import { Toggle } from '@/components/ui/Toggle'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { EmptyState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { usePreferences } from '@/providers/PreferencesProvider'
import type { PortalProfilePatch, PortalTimesheet, TechnicianProfile, TechnicianTimesheets } from '@/data/repository'
import { NotConfiguredNotice, NotTrackedNote, hoursFrom, writeErrorMessage } from '../portal-live'

/** Presentational pieces shared by the technician portal's desktop screens and
 *  the technician app's mobile ones (BLK-013 wave 2, pack AE). Each screen
 *  reads and writes `portalApi` itself and hands the result here. */

/** An employee record the login is not linked to — nothing to clock into. */
function NotLinked() {
  const { t } = usePreferences()
  return (
    <Card className="p-6">
      <EmptyState
        icon="UserMinus"
        title={t('Your login is not linked to an employee record')}
        description={t('HR links your login to your employee record. Until then there is no timesheet of yours to show or clock into.')}
      />
    </Card>
  )
}

export function ClockPanel({
  data,
  onClockIn,
  onClockOut,
  pending,
  error,
}: {
  data: TechnicianTimesheets
  onClockIn: () => void
  onClockOut: () => void
  pending: boolean
  error: unknown
}) {
  const { t } = usePreferences()
  if (!data.employeeLinked) return <NotLinked />

  const totals = data.totals
  const kpis = totals
    ? [
        { label: t('Hours today'), value: hoursFrom(totals.todayMinutes), icon: 'Clock', tone: TONES.blue },
        { label: t('Last 7 days'), value: hoursFrom(totals.last7DaysMinutes), icon: 'CalendarDays', tone: TONES.bright },
        { label: t('Days recorded'), value: String(totals.last7DaysDays), icon: 'CalendarCheck', tone: TONES.navy },
        ...(totals.overtimeMinutesLast7Days !== null
          ? [{ label: t('Overtime (7 days)'), value: hoursFrom(totals.overtimeMinutesLast7Days), icon: 'Timer', tone: TONES.orange }]
          : []),
      ]
    : []

  return (
    <>
      {data.timeZone === null ? (
        <NotConfiguredNotice title={t('The workshop time zone is not configured, so the clock cannot punch')} decision={data.timeZoneDecision} />
      ) : null}

      <Card className="rounded-2xl p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className={'flex h-12 w-12 items-center justify-center rounded-full ' + (data.open ? 'bg-tint-orange text-salis-orange' : 'bg-tint-blue text-salis-blue')} aria-hidden>
              <Icon name={data.open ? 'Timer' : 'Clock'} size={22} />
            </span>
            <div>
              <p className="m-0 text-[15px] font-bold text-heading" role="status">
                {data.open ? t('Clocked in') : t('Not clocked in')}
              </p>
              {data.open ? (
                <p className="m-0 text-[13px] text-muted">
                  {t('Since')} <span dir="ltr" className="font-mono">{data.open.workDate} {data.open.clockIn}</span>
                </p>
              ) : null}
            </div>
          </div>
          {data.open ? (
            <Button onClick={onClockOut} disabled={pending || data.timeZone === null}>
              <Icon name="LogOut" size={15} />
              {t('Clock Out')}
            </Button>
          ) : (
            <Button onClick={onClockIn} disabled={pending || data.timeZone === null}>
              <Icon name="Play" size={15} />
              {t('Clock In')}
            </Button>
          )}
        </div>
        {error ? (
          <p role="alert" className="mb-0 mt-3 text-[13px] text-salis-orange">{writeErrorMessage(error, t('The clock could not record that.'))}</p>
        ) : null}
        <p className="mb-0 mt-3 text-[12.5px] text-muted">
          {t('Clocking out submits the shift to HR for approval. You cannot edit or approve your own time.')}
        </p>
      </Card>

      {kpis.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {kpis.map((k) => (
            <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg={k.tone.bg} fg={k.tone.fg} mono />
          ))}
        </div>
      ) : null}
      {totals && totals.overtimeMinutesLast7Days === null ? (
        <NotConfiguredNotice title={t('Overtime is not shown until a standard working day is configured')} decision={data.standardDailyMinutesDecision} />
      ) : null}

      <AttendanceTable rows={data.rows.slice(0, 14)} caption="Recent time entries" />
      <NotTrackedNote>
        {t('Billable hours are not shown: a time entry records the shift, not the job it was spent on.')}
      </NotTrackedNote>
    </>
  )
}

export function AttendanceTable({ rows, caption }: { rows: PortalTimesheet[]; caption: string }) {
  const { t } = usePreferences()
  const columns: Column<PortalTimesheet>[] = [
    { header: 'Date', cell: (r) => <span dir="ltr" className="font-mono">{r.workDate}</span> },
    { header: 'Start', cell: (r) => <span dir="ltr" className="font-mono">{r.clockIn ?? '—'}</span> },
    { header: 'End', cell: (r) => <span dir="ltr" className="font-mono">{r.clockOut ?? '—'}</span> },
    { header: 'Hours', cell: (r) => <span dir="ltr" className="font-mono">{r.status === 'open' ? '—' : hoursFrom(r.minutes)}</span> },
    { header: 'Status', cell: (r) => <StatusBadge value={r.status} label={t(r.status)} /> },
  ]
  if (rows.length === 0) {
    return (
      <Card className="p-6">
        <EmptyState icon="Clock" title={t('No time entries recorded')} description={t('Your clock-ins and the shifts HR records for you appear here.')} />
      </Card>
    )
  }
  return (
    <Card className="rounded-2xl p-4 shadow-sm">
      <DataTable
        caption={caption}
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        mobileCard={(r) => (
          <>
            <MobileCardHeader title={r.workDate} trailing={<StatusBadge value={r.status} label={t(r.status)} />} />
            <MobileCardRow label={t('Start')} value={r.clockIn ?? '—'} />
            <MobileCardRow label={t('End')} value={r.clockOut ?? '—'} />
            <MobileCardRow label={t('Hours')} value={r.status === 'open' ? '—' : hoursFrom(r.minutes)} />
          </>
        )}
      />
    </Card>
  )
}

export { NotLinked as TechnicianNotLinked }

export function TechnicianProfileView({
  data,
  onSave,
  saving,
  error,
  saved,
}: {
  data: TechnicianProfile
  onSave: (patch: PortalProfilePatch) => void
  saving: boolean
  error: unknown
  saved: boolean
}) {
  const { t } = usePreferences()
  const [phone, setPhone] = useState('')
  const [language, setLanguage] = useState<'' | 'ar' | 'en'>('')
  const [sms, setSms] = useState(false)
  const [email, setEmail] = useState(false)
  const [whatsapp, setWhatsapp] = useState(false)

  useEffect(() => {
    setPhone(data.prefs.phone ?? '')
    setLanguage(data.prefs.preferredLanguage ?? '')
    setSms(data.prefs.notifySms)
    setEmail(data.prefs.notifyEmail)
    setWhatsapp(data.prefs.notifyWhatsapp)
  }, [data])

  const details = [
    { label: t('Name'), value: data.technician?.name ?? '—' },
    { label: t('Specialty'), value: data.technician?.specialty ?? '—' },
    { label: t('Employee number'), value: data.employee?.employeeNumber ?? '—', ltr: true },
    { label: t('Title'), value: data.employee?.title ?? '—' },
    { label: t('Department'), value: data.employee?.department ?? '—' },
    { label: t('Hire date'), value: data.employee?.hireDate ?? '—', ltr: true },
  ]
  const rating = data.stats.averageRatingTenths
  const kpis = [
    { label: t('Open jobs'), value: String(data.stats.openJobs), icon: 'Wrench', tone: TONES.blue },
    { label: t('Finished jobs'), value: String(data.stats.finishedJobs), icon: 'CheckCircle', tone: TONES.bright },
    { label: t('Customer reviews'), value: String(data.stats.reviews), icon: 'MessageSquare', tone: TONES.navy },
    { label: t('Average rating'), value: rating === null ? '—' : (rating / 10).toFixed(1), icon: 'Star', tone: TONES.orange },
  ]

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {kpis.map((k) => (
          <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg={k.tone.bg} fg={k.tone.fg} />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="rounded-2xl p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <span className="flex rounded-lg bg-tint-blue p-1.5 text-salis-blue" aria-hidden><Icon name="User" size={16} /></span>
            <h2 className="text-sm font-semibold text-heading">{t('Details')}</h2>
          </div>
          <dl className="grid gap-3">
            {details.map((f) => (
              <div key={f.label} className="flex items-center justify-between gap-3 border-b border-border/50 pb-3 last:border-0 last:pb-0">
                <dt className="text-sm text-muted">{f.label}</dt>
                <dd className="m-0 text-sm font-medium text-heading" dir={f.ltr ? 'ltr' : undefined}>{f.value}</dd>
              </div>
            ))}
          </dl>
          {!data.employee ? (
            <p className="mb-0 mt-3 text-[12.5px] text-muted">{t('Your login is not linked to an employee record, so HR details are not shown.')}</p>
          ) : null}
        </Card>

        <Card className="rounded-2xl p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <span className="flex rounded-lg bg-tint-blue p-1.5 text-salis-blue" aria-hidden><Icon name="SlidersHorizontal" size={16} /></span>
            <h2 className="text-sm font-semibold text-heading">{t('Contact preferences')}</h2>
          </div>
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault()
              const patch: PortalProfilePatch = {
                preferredLanguage: language === '' ? null : language,
                notifySms: sms,
                notifyEmail: email,
                notifyWhatsapp: whatsapp,
              }
              if (phone.trim()) patch.phone = phone.trim()
              onSave(patch)
            }}
          >
            <label className="grid gap-1.5 text-sm text-muted">
              {t('Phone')}
              <Input dir="ltr" inputMode="tel" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} aria-label={t('Phone')} />
            </label>
            <label className="grid gap-1.5 text-sm text-muted">
              {t('Preferred language')}
              <Select value={language} onChange={(event) => setLanguage(event.target.value as '' | 'ar' | 'en')} aria-label={t('Preferred language')}>
                <option value="">{t('Not stated')}</option>
                <option value="ar">{t('Arabic')}</option>
                <option value="en">{t('English')}</option>
              </Select>
            </label>
            <div className="grid gap-3">
              <p className="m-0 text-sm text-muted">{t('The workshop may contact me by')}</p>
              <div className="flex items-center justify-between gap-3 text-sm text-heading">
                <span>{t('SMS')}</span>
                <Toggle on={sms} onToggle={() => setSms((v) => !v)} label={t('SMS')} />
              </div>
              <div className="flex items-center justify-between gap-3 text-sm text-heading">
                <span>{t('Email')}</span>
                <Toggle on={email} onToggle={() => setEmail((v) => !v)} label={t('Email')} />
              </div>
              <div className="flex items-center justify-between gap-3 text-sm text-heading">
                <span>{t('WhatsApp')}</span>
                <Toggle on={whatsapp} onToggle={() => setWhatsapp((v) => !v)} label={t('WhatsApp')} />
              </div>
            </div>
            {error ? (
              <p role="alert" className="m-0 text-[13px] text-salis-orange">{writeErrorMessage(error, t('Your changes could not be saved.'))}</p>
            ) : null}
            {saved && !saving ? <p role="status" className="m-0 text-[13px] text-salis-blue">{t('Your preferences were saved.')}</p> : null}
            <div className="flex justify-end">
              <Button type="submit" disabled={saving}>
                <Icon name="Save" size={15} />
                {t('Save changes')}
              </Button>
            </div>
          </form>
        </Card>
      </div>
      <NotTrackedNote>
        {t('Certifications and skill ratings are not shown: nothing records them yet.')}
      </NotTrackedNote>
    </>
  )
}
