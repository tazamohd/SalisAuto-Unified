import { memo } from 'react'
import { REGISTRY } from '@/data/generated/master-registry'
import { Badge } from '@/components/ui/Badge'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Live / Demo pill for a dashboard, from the capability registry's own
 *  `dataBacked` flag.
 *
 *  The flag lives in the registry and nowhere else: a screen that reads the
 *  repository seam is `DATA_BACKED`, one that renders fixture rows carries
 *  `MOCK_ONLY`. The badge reads it there rather than taking a hand-kept copy
 *  that would drift the moment a screen is rewired.
 *
 *  A second half is needed for the badge to be true rather than flattering: a
 *  build with no API URL has no live data behind a data-backed screen, so it
 *  reads Demo as well. The registry says how a screen is *wired*; the build
 *  says whether there is anything to read. Both have to agree before the
 *  badge says Live.
 *
 *  Blue for live, orange for demo, each with an icon and a word — the colour
 *  never carries the meaning on its own (README §7). */
const DATA_BACKED_RUNGS: ReadonlySet<string> = new Set(['DATA_BACKED', 'TESTED', 'VISUAL_VERIFIED', 'PRODUCTION_READY'])

export const DataModeBadge = memo(function DataModeBadge({
  screen,
  apiConfigured,
}: {
  /** The registry's screen name, e.g. `Profit-Analysis`. */
  screen: string
  /** Whether this build has an API for the screen to read from. */
  apiConfigured: boolean
}) {
  const { t } = usePreferences()
  const entry = REGISTRY.find((e) => e.name === screen)
  /* The status ladder is cumulative (app/scripts/build-registry.mjs): every
   * rung above DATA_BACKED also reads a real collection, so a screen that
   * climbed to TESTED or PRODUCTION_READY is no less live. BLOCKED hides the
   * rung it would have held, so it stays Demo rather than guess. */
  const dataBacked = entry ? DATA_BACKED_RUNGS.has(entry.status) : false
  const live = dataBacked && apiConfigured

  return (
    <span
      title={
        live
          ? t('This dashboard reads live data from the API.')
          : t('This dashboard shows demo data; no live source is configured.')
      }
    >
      <Badge
        background={live ? 'var(--salis-blue)' : 'var(--salis-orange)'}
        color="white"
        strong
        className="gap-1.5"
      >
        <Icon name={live ? 'Database' : 'Plug'} size={12} />
        {live ? t('Live data') : t('Demo data')}
      </Badge>
    </span>
  )
})
