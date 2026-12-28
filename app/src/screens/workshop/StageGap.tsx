import { useState } from 'react'
import { rules } from '@contract'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { ReasonDialog } from './ReasonDialog'
import type { JobStage } from './stages'
import type { JobStageValue, StageAdvanceOptions } from './useJobStage'

/** One missing item in both languages, as the contract names it. */
export interface GapItem {
  en: string
  ar: string
}

const TITLE: Partial<Record<JobStage, string>> = {
  inspection: 'Still missing before the inspection',
  estimate: 'Inspection points with no result yet',
}

/** What the card still has to record before its next stage, beside the control
 *  that moves it, and the exception for the roles that may take one.
 *
 *  The list is a preview: the server counts the same items itself and refuses
 *  the move. The exception is `jobcards:d`, and the server checks that too. */
export function StageGap({
  stage,
  to,
  missing,
  options,
  onException,
}: {
  stage: JobStageValue
  to: JobStage
  missing: readonly GapItem[]
  /** Carried with the exception, as the ordinary move carries them. */
  options?: StageAdvanceOptions
  /** The screen's own submission, when the move sends more than itself.
   *  Resolves true once the server has accepted it. */
  onException?: (reason: string) => Promise<boolean>
}) {
  const { t, language } = usePreferences()
  const { can } = useSession()
  const [asking, setAsking] = useState(false)
  if (missing.length === 0) return null

  const grant = rules.JOB_GATE_EXCEPTION_GRANT
  const mayExcept = stage.ready && can(grant.module, grant.action) && stage.mayAdvanceTo(to)

  async function except(reason: string) {
    const moved = onException
      ? await onException(reason)
      : await stage.advance(to, { ...options, exception: reason })
    if (moved) setAsking(false)
  }

  return (
    <Card tint="orange" role="status" data-testid="stage-gap" className="flex flex-col gap-2 p-4 text-sm">
      <p className="m-0 flex items-start gap-2 font-semibold text-orange-ink">
        <Icon name="AlertTriangle" size={16} className="mt-0.5 flex-shrink-0" />
        <span>
          {t(TITLE[to] ?? 'Still missing before the next stage')}{' '}
          <span dir="ltr" className="font-mono">({missing.length})</span>
        </span>
      </p>
      <ul className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-body">
        {missing.map((item) => (
          <li key={item.en}>{language === 'ar' ? item.ar : item.en}</li>
        ))}
      </ul>
      {mayExcept ? (
        <div>
          <Button variant="outline" size="md" onClick={() => setAsking(true)}>
            {t('Continue with an exception')}
          </Button>
        </div>
      ) : null}
      <ReasonDialog
        open={asking}
        onClose={() => {
          setAsking(false)
          stage.dismissError()
        }}
        onConfirm={(reason) => void except(reason)}
        title="Continue without these records?"
        subject={stage.job?.id}
        description="The job card moves on with these items missing. Say why. This is recorded separately in the history."
        confirmLabel="Continue with an exception"
        busy={stage.status === 'saving'}
        refusal={asking ? stage.error : null}
      />
    </Card>
  )
}
