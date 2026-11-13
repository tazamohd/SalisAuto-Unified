import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { queryKeys } from '@/data/useCollection'
import { isLive } from '@/data/repository'
import { rules } from '@contract'
import { transitionFailureMessage, transitionJob } from './api'
import type { JobRow } from './stages'

/** Workshop flow phase 6: an advisor or a manager closes the card by hand.
 *
 *  The card closes by itself once its invoices are paid and the delivery is
 *  signed off (D-218); this is for the manager who signs it off themselves.
 *  It is the same `POST /jobs/:id/transition` and the same gate — the server
 *  needs `jobcards:a` for it and refuses while money is owed or the sign-off
 *  is missing, and that refusal is shown here as the server worded it. */
export function CloseJobCardButton({ job }: { job: JobRow }) {
  const { t } = usePreferences()
  const { can, role } = useSession()
  const toast = useToast()
  const client = useQueryClient()
  const [closing, setClosing] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)

  // The server's rule: `jobcards:a`, and an advisor, manager or owner.
  if (!isLive || !can('jobcards', 'a') || !rules.mayCloseJobByHand(role)) return null

  async function close() {
    setClosing(true)
    setRefusal(null)
    try {
      await transitionJob(job._id ?? job.id, 'closed', 'closed by hand')
      toast.show({ title: t('Job card closed'), description: job.id })
      await client.invalidateQueries({ queryKey: queryKeys.all('jobs') })
    } catch (cause) {
      const message = transitionFailureMessage(cause, t('The job card could not be closed.'))
      setRefusal(message)
      toast.show({ title: t('Could not close the job card'), description: message, error: true })
    } finally {
      setClosing(false)
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <Button size="md" onClick={() => void close()} loading={closing}>
        <Icon name="CheckCircle" size={16} />
        {t('Close job card')}
      </Button>
      {refusal ? (
        <p role="alert" className="m-0 flex max-w-[320px] items-start gap-1.5 text-xs font-semibold text-orange-ink">
          <Icon name="AlertTriangle" size={14} className="mt-0.5 flex-shrink-0" />
          {refusal}
        </p>
      ) : null}
    </div>
  )
}
