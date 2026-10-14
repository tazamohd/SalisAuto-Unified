import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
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

/* Technician App · Profile (BLK-013, pack T). The app-density twin of
 * `TechnicianPortalProfile.tsx`. Was MOCK_ONLY — the same fake identity plus
 * invented performance stats (42 jobs, 4.8 rating, 96% on-time) — then the
 * session identity beside an honest gap.
 *
 * It now reads `GET /technician-profile/me` for the linked technician row's
 * real specialty, rating and active-job count, saves the technician's own
 * phone and emergency contact through `PATCH /technician-profile/me` (the only
 * self-editable fields; any other key is a 400 at the server), and shows the
 * last few punches from `timeClockEntries`, own-scoped by RLS. On-time rate,
 * efficiency and skill ratings have no source and are not shown. With no API
 * the form is disabled with a notice rather than pretending to save. */
export function TechnicianAppProfile() {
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

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="User" title={t('Profile')} subtitle={t('Your details')} />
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
          <MobileCardHeader leading={<p className="text-[13px] font-semibold text-heading">{t('Details')}</p>} />
          {fields.map((f) => (
            <MobileCardRow key={f.label} label={t(f.label)} value={f.value} />
          ))}
        </MobileCard>
        {form}
        <AttendanceStrip
          rows={recent.data ?? []}
          loading={recent.isLoading}
          error={recent.isError}
          onRetry={() => void recent.refetch()}
          empty={noAttendance}
        />
        <CertificationsNote title="Performance & Skills" />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="User" title={t('Profile')} subtitle={t('Technician profile and performance')} />
      {status}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <IdentityCard title={t('Details')} fields={fields} />
        {form}
        <AttendanceStrip
          rows={recent.data ?? []}
          loading={recent.isLoading}
          error={recent.isError}
          onRetry={() => void recent.refetch()}
          empty={noAttendance}
        />
        <CertificationsNote title="Performance & Skills" />
      </div>
    </div>
  )
}
