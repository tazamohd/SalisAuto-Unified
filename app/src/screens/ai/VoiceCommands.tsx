import { FeatureHeader } from '@/components/shell/FeatureScreen'
import { GapCard } from '@/components/ui/GapCard'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Voice Commands (BLK-004) — command-group toggles, a wake-word
 *  sensitivity slider and a language list, all `useState` with no
 *  persistence and no effect on anything: this deployment has no speech
 *  recognition engine wired in (the screen said so itself — "External
 *  Dependency", "Voice command engine requires an external speech
 *  recognition service"), so there is nothing for "Wake Word Sensitivity"
 *  or a per-category enabled flag to actually configure. Persisting these
 *  toggles for real would still be settings for an engine that does not
 *  exist — not the honest fix BLK-004 asks for. Which speech recognition
 *  provider to integrate, and what it would need configured, is a product
 *  decision this screen can't make on its own, so this is an honest GAP
 *  state instead, the same pattern `Backup.tsx` uses. */
export function VoiceCommands() {
  const { t } = usePreferences()

  return (
    <>
      <FeatureHeader
        icon="Radio"
        title={t('Voice Commands')}
        subtitle={t('Voice interface settings')}
      />
      <GapCard icon="Radio" collection="voice-commands" />
    </>
  )
}
