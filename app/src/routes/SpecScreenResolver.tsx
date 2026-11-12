import { useMemo } from 'react'
import { Navigate, useLocation } from 'react-router'
import { SPEC_SCREENS } from '@/data/generated/spec-screens'
import { FEATURE_DEF_BY_ROUTE } from '@/screens/feature/definitions'
import { FeatureScreenView } from '@/screens/feature/FeatureScreenView'
import { RequireAccess } from './RequireAccess'

const specByRoute = new Map(
  SPEC_SCREENS.filter((s) => !s.designScreen).map((s) => [s.route, s]),
)

export default function SpecScreenResolver() {
  const { pathname } = useLocation()
  const spec = useMemo(() => specByRoute.get(pathname), [pathname])
  const def = spec ? FEATURE_DEF_BY_ROUTE.get(spec.route) : undefined

  if (!spec || !def) return <Navigate to="/error404" replace />

  return (
    <RequireAccess screen={spec.name}>
      <FeatureScreenView def={def} />
    </RequireAccess>
  )
}
