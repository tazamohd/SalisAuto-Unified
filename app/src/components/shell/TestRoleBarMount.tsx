import { Suspense, lazy } from 'react'
import { useSession } from '@/providers/SessionProvider'

/** The role switcher's dynamic import, gated here for the same reason as
 *  `ImpersonationBannerMount`: one account has it, and every first paint would
 *  otherwise download it. */
const TestRoleBar = lazy(async () => ({
  default: (await import('./TestRoleBar')).TestRoleBar,
}))

export function TestRoleBarMount() {
  const { canSwitchRole } = useSession()
  if (!canSwitchRole) return null
  return (
    <Suspense fallback={null}>
      <TestRoleBar />
    </Suspense>
  )
}
