import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { TechnicianKpis } from '@/components/workforce/TechnicianKpis'
import { technicianKpiApi } from '@/data/repository/apis-technician-kpis'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { MobileCard, MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useCollection } from '@/data/useCollection'
import { technicianProfileApi, type TechnicianProfileInput } from '@/data/repository'
import {
  AttendanceStrip,
  CertificationsNote,
  ContactForm,
  IdentityCard,
  identityFields,
} from './technician-profile-parts'

const PROFILE_KEY = ['technician-profile', 'me'] as const

/* Technician Portal · My Profile (BLK-013, pack T). Was MOCK_ONLY (a fake
 * "Ahmed Al-Farsi, EMP-1042"), then the session identity beside an honest gap.
 *
 * Now, all real:
 *  - `GET /technician-profile/me` (`portaltech:v`) — the technician row this
 *    account is linked to (name, specialty, rating, active jobs) and the
 *    technician's own contact details;
 *  - `PATCH /technician-profile/me` — phone and emergency contact, the only
 *    fields a technician maintains about themselves. The server refuses any
 *    other key, and resolves the row from the session, never from the request;
 *  - the `timeClockEntries` collection for a small recent-attendance strip,
 *    own-scoped by RLS;
 *  - `GET /technician-profile/me/kpis` for the technician's own hours and
 *    utilisation, never a colleague's.
 *
 * Name edits stay on Profile (`PATCH /auth/me`). Employee ID, department,
 * hire date and certifications still have no source and are said to have none.
 * With no API, the session identity shows and the form is disabled with a
 * notice — no invented phone number. */
export function TechnicianPortalProfile() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { userName, roleLabel, user } = useSession()
  const queryClient = useQueryClient()
  const live = technicianProfileApi !== null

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
  const form = (
    <ContactForm
      me={me.data}
      live={live}
      onSave={(input) => save.mutate(input)}
      busy={save.isPending}
      error={save.error}
      saved={save.isSuccess}
    />
  )
  const status =
    live && me.isLoading ? (
      <Loading />
    ) : live && me.isError ? (
      <Card className="p-4">
        <ErrorState onRetry={() => void me.refetch()} />
      </Card>
    ) : null

  const kpis = technicianKpiApi ? (
    <TechnicianKpis
      queryKey={[...PROFILE_KEY, 'kpis']}
      load={async (bucket) => (await technicianKpiApi!.own(bucket)).series}
    />
  ) : (
    <NotAvailable title="Hours and utilisation" reason="Your hours need a live server." />
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="User" title={t('My Profile')} subtitle={t('Technician details')} />
        <Card className="rounded-xl p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-tint-blue text-salis-blue">
              <Icon name="User" size={24} />
            </span>
            <div>
              <p className="text-[15px] font-bold text-heading">{me.data?.technician?.name ?? userName}</p>
              <p className="text-xs text-muted">{roleLabel}</p>
            </div>
          </div>
        </Card>
        {status}
        <MobileCard>
          <MobileCardHeader leading={<p className="text-[13px] font-semibold text-heading">{t('Personal')}</p>} />
          {fields.map((f) => (
            <MobileCardRow key={f.label} label={t(f.label)} value={f.value} />
          ))}
        </MobileCard>
        {form}
        {kpis}
        <AttendanceStrip
          rows={recent.data ?? []}
          loading={recent.isLoading}
          error={recent.isError}
          onRetry={() => void recent.refetch()}
          empty={noAttendance}
        />
        <CertificationsNote title="Work Details & Certifications" />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="User" title={t('My Profile')} subtitle={t('Technician profile and certifications')} />
      {status}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <IdentityCard title={t('Personal')} fields={fields} />
        {form}
        <AttendanceStrip
          rows={recent.data ?? []}
          loading={recent.isLoading}
          error={recent.isError}
          onRetry={() => void recent.refetch()}
          empty={noAttendance}
        />
        <CertificationsNote title="Work Details & Certifications" />
      </div>
      {kpis}
    </div>
  )
}
