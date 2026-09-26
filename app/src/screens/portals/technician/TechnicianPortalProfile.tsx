import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { portalApi, type PortalProfilePatch, type TechnicianProfile } from '@/data/repository'
import { LiveOnlyNotice, PortalLoadError, PortalPage } from '../portal-live'
import { TechnicianProfileView } from './tech-portal-views'

/* Technician Portal — My Profile (BLK-013 wave 2, pack AE).
 *
 * Read from `GET /portal/technician/profile`: the technician's roster entry,
 * their own HR record (number, title, department, hire date — the salary it
 * also carries is not sent), job and review counts over their own jobs
 * (`r_own` on `job_cards`), and their own contact preferences, which they
 * change through `PATCH /portal/technician/profile`. Certifications and skill
 * ratings are still not shown: nothing records them. */
export function TechnicianPortalProfile() {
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
    <PortalPage icon="User" title={t('My Profile')} subtitle={t('Technician profile and preferences')}>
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
