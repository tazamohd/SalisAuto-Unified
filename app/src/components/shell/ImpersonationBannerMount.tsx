import { Suspense, lazy } from 'react'
import { useSession } from '@/providers/SessionProvider'

/** The banner's dynamic import, so the entry chunk pays nothing for it.
 *
 *  `ImpersonationBanner` is mounted at the app root, which puts whatever it
 *  imports into the chunk every first paint downloads — and `check-bundle`
 *  holds that chunk to a budget, deliberately, because it is the one cost no
 *  route can avoid. The banner is for a handful of sessions a day at most, so
 *  paying for it on every load would be the wrong trade.
 *
 *  `lazy()` only fetches when the component actually renders, so the gate has
 *  to be here rather than inside the banner: this file reads one field off a
 *  context the entry already carries, and the import is never requested for an
 *  ordinary session. `fallback={null}` because there is nothing sensible to
 *  show for the few milliseconds the chunk is in flight — a skeleton where a
 *  warning is about to appear would be worse than the warning arriving a beat
 *  later.
 */
const ImpersonationBanner = lazy(async () => ({
  default: (await import('./ImpersonationBanner')).ImpersonationBanner,
}))

export function ImpersonationBannerMount() {
  const { impersonation } = useSession()
  if (!impersonation) return null
  return (
    <Suspense fallback={null}>
      <ImpersonationBanner />
    </Suspense>
  )
}
