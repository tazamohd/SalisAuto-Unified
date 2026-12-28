import { Suspense, lazy } from 'react'

/** The banner's dynamic import, so the entry chunk — what every first paint
 *  downloads, for every role — does not carry a strip only a technician sees.
 *
 *  A technician's phone can be offline when the chunk is asked for. The banner
 *  is an extra on every page they open, so a failed fetch draws nothing rather
 *  than taking the page down with it; the next load asks again. */
const RunningTimerBanner = lazy(() =>
  import('./RunningTimerBanner').then(
    (module) => ({ default: module.RunningTimerBanner }),
    () => ({ default: NoBanner }),
  ),
)

function NoBanner(_props: { className?: string }) {
  return null
}

export function RunningTimerBannerMount({ className }: { className?: string }) {
  return (
    <Suspense fallback={null}>
      <RunningTimerBanner className={className} />
    </Suspense>
  )
}
