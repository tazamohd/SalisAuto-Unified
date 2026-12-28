import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { useToast } from '@/components/ui/Toast'
import { queryKeys } from '@/data/useCollection'
import { isLive } from '@/data/repository'
import { DATE_TIME, formatDate } from '@/lib/format'
import { refusalText } from '@/lib/refusal-text'
import { usePreferences } from '@/providers/PreferencesProvider'
import { cancelJob, fetchJobCancellation } from './api'
import { ReasonDialog } from './ReasonDialog'
import type { JobRow } from './stages'

/** Cancels a card opened by mistake (`POST /jobs/:id/cancel`), with a reason.
 *  The server refuses a card with work or money on it, and says which. */
export function CancelJobDialog({ job, open, onClose }: { job: JobRow; open: boolean; onClose: () => void }) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)

  async function confirm(reason: string) {
    if (!isLive) {
      setRefusal(t('This screen needs the live API'))
      return
    }
    setBusy(true)
    setRefusal(null)
    try {
      await cancelJob(job._id ?? job.id, reason)
      /* Its estimates and part requests closed with it. */
      await Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.all('jobs') }),
        client.invalidateQueries({ queryKey: queryKeys.all('estimates') }),
        client.invalidateQueries({ queryKey: ['job-history'] }),
      ])
      toast.show({ title: t('Job card cancelled'), description: job.id })
      onClose()
    } catch (cause) {
      setRefusal(refusalText(cause, t, rtl))
    } finally {
      setBusy(false)
    }
  }

  return (
    <ReasonDialog
      open={open}
      onClose={() => {
        setRefusal(null)
        onClose()
      }}
      onConfirm={(reason) => void confirm(reason)}
      title="Cancel this job card?"
      subject={job.id}
      description="Its open estimates, approval links, part requests and technician offers close with it. This cannot be undone."
      confirmLabel="Cancel job"
      destructive
      busy={busy}
      refusal={refusal}
    />
  )
}

/** On a cancelled card: that it is cancelled, why, when and by whom. */
export function CancelledNotice({ job }: { job: JobRow }) {
  const { t, rtl, language } = usePreferences()
  const ref = job._id ?? job.id
  const cancellation = useQuery({
    queryKey: [...queryKeys.all('jobs'), 'cancellation', ref],
    queryFn: () => fetchJobCancellation(ref),
    enabled: isLive,
    retry: false,
  })
  const record = cancellation.data
  return (
    <Card tint="orange" role="status" data-testid="job-cancelled" className="flex items-start gap-3 p-4">
      <Icon name="XCircle" size={18} className="mt-0.5 flex-shrink-0 text-orange-ink" />
      <div className="flex min-w-0 flex-col gap-1 text-sm">
        <p className="m-0 font-semibold text-orange-ink">{t('This job card was cancelled.')}</p>
        {record ? (
          <>
            <p className="m-0 text-body">
              {t('Reason')}: <span dir="auto">{record.reason ?? t('Not recorded')}</span>
            </p>
            <p className="m-0 text-xs text-muted">
              {[record.cancelledByName, formatDate(record.cancelledAt, language, DATE_TIME)].filter(Boolean).join(' · ')}
            </p>
          </>
        ) : cancellation.isError ? (
          <p className="m-0 text-xs text-muted">{refusalText(cancellation.error, t, rtl)}</p>
        ) : null}
      </div>
    </Card>
  )
}
