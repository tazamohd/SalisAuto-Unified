import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { portalApi, type PortalProfilePatch, type TechnicianProfile } from '@/data/repository'
import { LiveOnlyNotice, PortalLoadError, PortalPage } from '../portal-live'
import { TechnicianProfileView } from './tech-portal-views'

/* Technician App — Profile (BLK-013 wave 2, pack AE).
 *
 * The phone-app face of the technician profile: the same own-scoped
 * `GET`/`PATCH /portal/technician/profile` as TechnicianPortalProfile. The
 * performance figures are counts over the technician's own jobs and the
 * customer ratings left on them; on-time rate and efficiency are not shown,
 * because no job records an expected duration to measure them against. */
export function TechnicianAppProfile() {
  const { t } = usePreferences()
  const client = useQueryClient()
  const [saved, setSaved] = useState(false)
  const profile = useQuery<TechnicianProfile>({
    queryKey: ['portal', 'technician', 'profile'],
    queryFn: () => portalApi!.technicianProfile(),
    enabled: portalApi !== null,
  })
  const save = useMutation({
    mutationFn: (patch: PortalProfilePatch) => portalApi!.updateTechnicianProfile(patch),
    onSuccess: () => {
      setSaved(true)
      void client.invalidateQueries({ queryKey: ['portal', 'technician', 'profile'] })
    },
  })

  const frame = (body: ReactNode) => (
    <PortalPage icon="User" title={t('Profile')} subtitle={t('Your details')}>
      {body}
    </PortalPage>
  )

  if (portalApi === null) return frame(<LiveOnlyNotice endpoint="portal/technician/profile" />)
  if (profile.isError) return frame(<PortalLoadError error={profile.error} onRetry={() => void profile.refetch()} />)
  if (profile.isLoading || !profile.data) return frame(<Loading />)

  return frame(
    <TechnicianProfileView
      data={profile.data}
      onSave={(patch) => {
        setSaved(false)
        save.mutate(patch)
      }}
      saving={save.isPending}
      error={save.error}
      saved={saved}
    />,
  )
}
