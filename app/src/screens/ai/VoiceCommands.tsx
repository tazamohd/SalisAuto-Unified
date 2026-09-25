import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { EmptyState } from '@/components/ui/States'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'

/* This screen was MOCK_ONLY (BLK-004): five command groups ("Job Management",
 * "Search & Navigation", ...) with their command phrases and an `enabled`
 * flag were hardcoded fixture data, the wake-word sensitivity was a local
 * `useState` the slider moved and nothing stored, and the four language rows
 * carried invented Active/Inactive states. The group toggle looked real and
 * persisted nothing; the "Command Groups / Enabled Groups / Total Commands /
 * Languages" KPIs only counted that fixture list back to itself.
 *
 * The screen's own note was already the truth: voice input needs an external
 * speech-recognition provider. There is no such provider wired here, no
 * voice settings collection in Repository (app/src/data/repository.ts) or
 * API_REGISTRY.json, and therefore no supported command vocabulary to list —
 * every phrase shown was aspirational, not something the product answers to.
 * Rather than invent a configuration state for an engine that does not
 * exist, this is an honest GAP state, following ModelSettings.tsx's pattern
 * for the same kind of gap in the same module.
 *
 * Written out rather than using `GapCard`: that component's title and body
 * are fixed, and the external-provider dependency is the part a reader of
 * this screen most needs told. */
export function VoiceCommands() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()

  const gap = (
    <Card className="p-4">
      <EmptyState
        icon="Radio"
        title={t('Voice command settings have no data source yet')}
        description={t(
          'Voice input needs an external speech-recognition provider, and none is configured. The command vocabulary, wake-word sensitivity and per-language support have no collection this API serves, so nothing is shown here rather than invented settings.',
        )}
      />
      <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
        <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
        {t('Connect the API — no data source yet:')}{' '}
        <span dir="ltr" translate="no" className="font-mono text-body">voiceCommandSettings</span>
      </p>
    </Card>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Radio" title={t('Voice Commands')} subtitle={t('AI Platform')} />
        {gap}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <div className="flex items-center gap-3">
        <span className="flex rounded-2xl bg-salis-gradient p-3 text-white shadow-[0_20px_25px_-5px_rgba(10,94,215,.25)]">
          <Icon name="Radio" size={28} />
        </span>
        <div>
          <h1 className="font-display text-[30px] font-black text-heading">{t('Voice Commands')}</h1>
          <p className="mt-0.5 text-[13px] text-muted">{t('AI Platform')}</p>
        </div>
      </div>
      {gap}
    </div>
  )
}
