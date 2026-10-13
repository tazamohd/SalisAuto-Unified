import { usePreferences } from '@/providers/PreferencesProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { PageHeader } from '@/components/ui/PageHeader'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { GapCard } from '@/components/ui/GapCard'

/** Next-Gen Technologies.
 *
 *  Rendered invented rows and figures from local constants until BLK-004
 *  bucket C (2026-09), and stays an honest gap state (`GapCard`) on purpose.
 *
 *  BLK-013 wave 2, pack AH considered reclassifying it as content-only, the
 *  way the auth and public surfaces are, and did not: the design
 *  (`project/spec-shots/*-NextGen-Technologies.png`) is not roadmap copy but
 *  an operational console — eighteen "technologies" (neural diagnostics,
 *  metaverse showroom, drone fleet, quantum encryption, …) each with live-
 *  looking counters and a "Seed Sample Data" button. None of those subsystems
 *  exists in this product, so rendering the list as static content would
 *  present unbuilt capabilities as features, and there is no record for any
 *  figure to be read from. Wire it to `nextGenTechnologies` if the API ever
 *  serves one. */
export function NextGenTechnologies() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const gap = <GapCard icon="Layers" collection="nextGenTechnologies" />

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Layers" title={t('Next-Gen Technologies')} subtitle={t('Technology roadmap and innovation pipeline')} />
        {gap}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Layers" title={t('Next-Gen Technologies')} subtitle={t('Technology roadmap and innovation pipeline')} />
      {gap}
    </div>
  )
}
