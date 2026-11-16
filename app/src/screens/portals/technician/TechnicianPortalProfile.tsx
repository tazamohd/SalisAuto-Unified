// Design: project/workshop-flow/TechnicianProfile.dc.html
// Design (phone): project/workshop-flow/TechnicianProfile.Mobile.dc.html
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { BreadcrumbNav } from '@/components/ui/BreadcrumbNav'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import { useCollection } from '@/data/useCollection'
import { technicianProfileApi, timeClockApi, type TechnicianProfileInput } from '@/data/repository'
import {
  AttendanceStrip,
  CertificationsNote,
  ContactForm,
  IdentityCard,
  identityFields,
} from './technician-profile-parts'
import { DailyHours, ProfileFigures, ProfileHero, TodayLog, addDays, weekRangeOf } from './technician-profile-board-parts'
import { TIME_CLOCK_KEYS, localDate, useClockFormat } from './time-clock-parts'

const PROFILE_KEY = ['technician-profile', 'me'] as const

/** One week of the server's own attendance summary for one technician. */
function useWeekSummary(range: { from: string; to: string } | undefined, technicianId: string | undefined) {
  return useQuery({
    queryKey: [...TIME_CLOCK_KEYS.summary(range ?? {}), technicianId],
    queryFn: () => timeClockApi!.summary({ ...range, technicianId }),
    enabled: timeClockApi !== null && range !== undefined && technicianId !== undefined,
  })
}

/* Technician Portal · My Profile (BLK-013, pack T), on the TechnicianProfile
 * artboard. Was MOCK_ONLY (a fake "Ahmed Al-Farsi, EMP-1042"), then the session
 * identity beside an honest gap.
 *
 * Now, all real:
 *  - `GET /technician-profile/me` (`portaltech:v`) — the technician row this
 *    account is linked to (name, specialty, rating, active jobs) and the
 *    technician's own contact details;
 *  - `PATCH /technician-profile/me` — phone and emergency contact, the only
 *    fields a technician maintains about themselves. The server refuses any
 *    other key, and resolves the row from the session, never from the request;
 *  - `GET /time-clock/summary` for this week and last (the clocked hours and the
 *    daily chart) and the `timeClockEntries` collection for today's punches and
 *    the recent-attendance strip, own-scoped by RLS.
 *
 * Which screen the board draws: the artboard speaks of the technician in the
 * third person («مهامه · His jobs») with a rota link and a suggestion to the
 * assigner — the manager's view of one technician, which `hr/TechnicianProfile`
 * is. This route is the technician's own profile (`/technician-portal-profile`),
 * so it takes the board's layout — hero, week figures, daily hours, today's log
 * — over its own data, and the contact form stays because it is the screen's
 * one write. Left out because nothing serves it: billed hours, efficiency,
 * comebacks, skills and certificate expiry (see `technician-profile-board-parts`).
 *
 * Name edits stay on Profile (`PATCH /auth/me`). Employee ID, department,
 * hire date and certifications still have no source and are said to have none.
 * With no API, the session identity shows and the form is disabled with a
 * notice — no invented phone number. */
export function TechnicianPortalProfile() {
  const { t } = usePreferences()
  const { userName, roleLabel, user, can } = useSession()
  const queryClient = useQueryClient()
  const live = technicianProfileApi !== null
  const clockLive = timeClockApi !== null
  const [week, setWeek] = useState<'this' | 'last'>('this')

  const me = useQuery({
    queryKey: PROFILE_KEY,
    queryFn: () => technicianProfileApi!.me(),
    enabled: live,
  })
  const save = useMutation({
    mutationFn: (input: TechnicianProfileInput) => technicianProfileApi!.update(input),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: PROFILE_KEY }),
  })
  const recent = useCollection('timeClockEntries', { sort: 'clockInAt:desc', pageSize: 7 })

  const technicianId = me.data?.technician?.id
  const current = useQuery({
    queryKey: TIME_CLOCK_KEYS.current,
    queryFn: () => timeClockApi!.current(),
    enabled: clockLive,
  })
  const zone = current.data?.policy.timeZone
  const today = current.data ? localDate(current.data.serverNow, current.data.policy.timeZone) : undefined
  const thisWeek = today ? weekRangeOf(today) : undefined
  const lastWeek = thisWeek ? weekRangeOf(addDays(thisWeek.from, -1)) : undefined
  const thisSummary = useWeekSummary(thisWeek, technicianId)
  const lastSummary = useWeekSummary(lastWeek, technicianId)
  const shown = week === 'this' ? thisSummary : lastSummary
  const fmt = useClockFormat(zone)

  useMobileAppBar({ title: me.data?.technician?.name ?? userName })

  /* An answered read with no punches: this technician has not clocked a
   * shift yet, which is worth saying with where to do it. */
  const noAttendance = (
    <EmptyState
      icon="CalendarCheck"
      title="No time entries recorded"
      description="Your recent shifts appear here once you clock in on the Time Clock."
    />
  )
  const fields = identityFields({ userName, roleLabel, email: user?.email ?? null }, me.data, t)
  const technician = me.data?.technician ?? null
  const name = technician?.name ?? userName
  const openEntry = (recent.data ?? []).find((row) => row.status === 'open' || row.status === 'on_break')
  const status = openEntry ? (openEntry.status === 'on_break' ? 'on_break' : 'open') : null
  const subtitle = [roleLabel, technician?.specialty].filter(Boolean).join(' · ')
  const loadState =
    live && me.isLoading ? (
      <Loading />
    ) : live && me.isError ? (
      <Card className="p-4">
        <ErrorState onRetry={() => void me.refetch()} />
      </Card>
    ) : null

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <BreadcrumbNav
        className="hidden desktop:block"
        items={[{ label: 'Technician Portal', to: '/technician-portal' }, { label: name }]}
      />
      <ProfileHero
        name={name}
        subtitle={subtitle}
        status={status}
        rotaHref={can('technicians', 'v') ? '/staff-scheduling' : null}
        jobsHref="/technician-portal-my-jobs"
      />
      {loadState}
      <ProfileFigures clockedMinutes={thisSummary.data?.totals.workedMinutes ?? null} />
      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-4">
          <DailyHours
            weeks={[
              { key: 'this', label: t('This week') },
              { key: 'last', label: t('Last week') },
            ]}
            selected={week}
            onSelect={(key) => setWeek(key === 'last' ? 'last' : 'this')}
            summary={shown.data}
            loading={shown.isLoading || current.isLoading}
            failed={shown.isError || current.isError}
            onRetry={() => void Promise.all([current.refetch(), shown.refetch()])}
            live={clockLive}
            linked={!live || me.data?.linked !== false}
            weekStart={(week === 'this' ? thisWeek : lastWeek)?.from}
          />
          <TodayLog rows={recent.data ?? []} fmt={fmt} today={today} settled={!recent.isLoading && !recent.isError} />
          <AttendanceStrip
            rows={recent.data ?? []}
            loading={recent.isLoading}
            error={recent.isError}
            onRetry={() => void recent.refetch()}
            empty={noAttendance}
          />
        </div>
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
          <IdentityCard title={t('Personal')} fields={fields} />
          <ContactForm
            me={me.data}
            live={live}
            onSave={(input) => save.mutate(input)}
            busy={save.isPending}
            error={save.error}
            saved={save.isSuccess}
          />
          <CertificationsNote title="Work Details & Certifications" />
        </div>
      </div>
    </div>
  )
}
