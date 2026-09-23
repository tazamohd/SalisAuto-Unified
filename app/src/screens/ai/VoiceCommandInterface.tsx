import { FeatureHeader } from '@/components/shell/FeatureScreen'
import { GapCard } from '@/components/ui/GapCard'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Voice Command Interface (BLK-004) — a fabricated interaction history
 *  (transcripts, confidence scores, per-user timestamps), intent
 *  distribution and a "Recognition Pipeline" whose own debug panel already
 *  admitted "Pipeline status is simulated." Nothing behind any of it is
 *  real: this deployment has no speech-to-text provider wired in anywhere,
 *  so there is no transcript, no confidence score and no pipeline stage
 *  latency to report. Which speech recognition provider to integrate is a
 *  product decision this screen can't make on its own, so this is an
 *  honest GAP state instead, the same pattern `Backup.tsx` uses. */
export function VoiceCommandInterface() {
  const { t } = usePreferences()

  return (
    <>
      <FeatureHeader
        icon="Radio"
        title={t('Voice Command Interface')}
        subtitle={t('Interaction history & debug view')}
      />
      <GapCard icon="Radio" collection="voice-command-interface" />
    </>
  )
}
