import { usePreferences } from '@/providers/PreferencesProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { PageHeader } from '@/components/ui/PageHeader'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { GapCard } from '@/components/ui/GapCard'

/** Emerging Tech.
 *
 *  Rendered invented rows and figures from local constants until BLK-004
 *  bucket C (2026-09), and stays an honest gap state (`GapCard`) on purpose.
 *
 *  BLK-013 wave 2, pack AH considered reclassifying it as content-only, the
 *  way the auth and public surfaces are, and did not: the design
 *  (`project/spec-shots/*-Emerging-Technologies.png`) is not roadmap copy but
 *  an operational console — twelve "modules" (blockchain history, drone
 *  inspection, quantum pricing, …) each marked ACTIVE with a record count and
 *  "fully integrated … ready for deployment". None of those subsystems exists
 *  in this product, so rendering the list as static content would present
 *  unbuilt capabilities as features, and there is no record for any figure to
 *  be read from. Wire it to `emergingTechnologies` if the API ever serves
 *  one. */
export function EmergingTechnologies() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const gap = <GapCard icon="Cpu" collection="emergingTechnologies" />

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Cpu" title={t('Emerging Tech')} subtitle={t('Technology Overview')} />
        {gap}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Cpu" title={t('Emerging Tech')} subtitle={t('Technology Overview')} />
      {gap}
    </div>
  )
}
