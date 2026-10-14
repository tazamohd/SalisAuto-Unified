import { usePreferences } from '@/providers/PreferencesProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { PageHeader } from '@/components/ui/PageHeader'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { ExternalDependencyCard } from './AiShared'

/** Neural Network Prediction.
 *
 *  Deferred (batch 8, AI4): reclassified `EXTERNAL_DEPENDENCY` in
 *  `app/scripts/build-registry.mjs` — it needs a trained model-serving infrastructure, which this
 *  deployment does not have. Until the batch the registry's `EXTERNAL` key
 *  (spaced title) never matched this screen's hyphenated one, so it was
 *  counted as unbuilt PRODUCT work instead. The screen names the dependency
 *  rather than showing a generic gap card. */
export function NeuralNetworkPrediction() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const card = (
    <ExternalDependencyCard
      icon="Brain"
      dependency="trained model-serving infrastructure"
      detail="Neural-network forecasts need trained models and a serving endpoint. None is configured. Statistical predictions that need no external model are on Predictive Maintenance, Predictive Diagnostics and Smart Inventory Forecasting."
    />
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Brain" title={t('Neural Network Prediction')} subtitle={t('AI Platform')} />
        {card}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Brain" title={t('Neural Network Prediction')} subtitle={t('AI Platform')} />
      {card}
    </div>
  )
}
