import { usePreferences } from '@/providers/PreferencesProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { PageHeader } from '@/components/ui/PageHeader'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { ExternalDependencyCard } from './AiShared'

/** ML Fraud Detection.
 *
 *  Deferred (batch 8, AI4): reclassified `EXTERNAL_DEPENDENCY` in
 *  `app/scripts/build-registry.mjs` — it needs a trained fraud-detection model service, which this
 *  deployment does not have. Until the batch the registry's `EXTERNAL` key
 *  (spaced title) never matched this screen's hyphenated one, so it was
 *  counted as unbuilt PRODUCT work instead. The screen names the dependency
 *  rather than showing a generic gap card. */
export function MLFraudDetection() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const card = (
    <ExternalDependencyCard
      icon="ShieldAlert"
      dependency="trained fraud-detection model service"
      detail="Scoring payments and claims for fraud needs a trained fraud-detection model served by an external provider. None is configured, so no score is shown rather than an invented one."
    />
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="ShieldAlert" title={t('ML Fraud Detection')} subtitle={t('AI Platform')} />
        {card}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="ShieldAlert" title={t('ML Fraud Detection')} subtitle={t('AI Platform')} />
      {card}
    </div>
  )
}
