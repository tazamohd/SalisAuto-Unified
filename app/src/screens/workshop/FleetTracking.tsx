import { useIsMobile } from '@/lib/useMediaQuery'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/States'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Fleet Tracking (`/fleet-tracking`, registry F-029) — BLOCKED on an external
 *  telematics provider (REGISTER.md G-22).
 *
 *  Until 2026-11-18 this screen drew five invented trucks with invented
 *  locations («Riyadh - Industrial Area», «Jeddah - Port Area») and KPIs
 *  counted over them — exactly the fabrication the repo's honesty rules
 *  forbid, on a screen whose registry entry says EXTERNAL_DEPENDENCY. It now
 *  says what is true: no position feed exists in this deployment, no vehicle
 *  reports where it is, and nothing here is invented. When a telematics port
 *  exists (`server/src/gov/ports/`, per G-22's open questions), this screen
 *  is where its read lands. */
export function FleetTracking() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()

  const refusal = (
    <Card className="p-6">
      <EmptyState
        icon="Truck"
        title={t('No position feed is connected')}
        description={t(
          'Fleet tracking needs a telematics provider this deployment does not have. No vehicle reports where it is, so no location, driver or status is shown rather than invented.',
        )}
      />
      <p className="m-0 mt-4 flex items-start gap-2 text-[12.5px] text-muted">
        <Icon name="Info" size={14} className="mt-0.5 shrink-0 text-salis-blue" aria-hidden />
        {t('The fleet register itself is on the Fleet Management screen; vehicles and their service history are real there.')}
      </p>
    </Card>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Truck" title={t('Fleet Tracking')} subtitle={t('Live vehicle positions')} />
        {refusal}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Truck" title={t('Fleet Tracking')} titleEn="Fleet Tracking" subtitle={t('Live vehicle positions')} />
      {refusal}
    </div>
  )
}
