import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { EmptyState } from '@/components/ui/States'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'

/* This screen was MOCK_ONLY (BLK-004): six voice interactions — their
 * transcript, recognised intent, confidence, duration and the staff member
 * who spoke them ("Ahmed K.", "Omar H.", "Sara M.") — were hardcoded fixture
 * rows, and the intent distribution ("Job Management 124", "Reporting 64",
 * ...) was five more invented counts. "Total Interactions 350", "Avg
 * Confidence 76%" and "Avg Duration 1.5s" were fixed strings that did not
 * even agree with the six rows below them; only "Success Rate" was computed,
 * and it was computed over the fixtures.
 *
 * Attributing an invented utterance to a named employee is the sharpest form
 * of the failure BLK-004 exists to close: it reads as an audit trail.
 *
 * There is no speech-recognition provider wired into this application and no
 * voice-interaction collection in Repository (app/src/data/repository.ts) or
 * API_REGISTRY.json — nothing records what was said, by whom, or how it was
 * interpreted. Rather than invent a recognition history, this is an honest
 * GAP state, following ModelSettings.tsx's pattern for the same kind of gap
 * in the same module. */
export function VoiceCommandInterface() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()

  const gap = (
    <Card className="p-4">
      <EmptyState
        icon="AudioLines"
        title={t('Voice interaction history has no data source yet')}
        description={t(
          'Nothing in this application records spoken commands, the intent they resolved to or how confidently they were recognised. No transcripts are shown here rather than invented ones attributed to named staff.',
        )}
      />
      <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
        <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
        {t('Connect the API — no data source yet:')}{' '}
        <span dir="ltr" translate="no" className="font-mono text-body">voiceInteractions</span>
      </p>
    </Card>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader
          icon="AudioLines"
          title={t('Voice Command Interface')}
          subtitle={t('AI Platform')}
        />
        {gap}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <div className="flex items-center gap-3">
        <span className="flex rounded-2xl bg-salis-gradient p-3 text-white shadow-[0_20px_25px_-5px_rgba(10,94,215,.25)]">
          <Icon name="AudioLines" size={28} />
        </span>
        <div>
          <h1 className="font-display text-[30px] font-black text-heading">
            {t('Voice Command Interface')}
          </h1>
          <p className="mt-0.5 text-[13px] text-muted">{t('AI Platform')}</p>
        </div>
      </div>
      {gap}
    </div>
  )
}
