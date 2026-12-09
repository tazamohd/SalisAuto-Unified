import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { Textarea } from '@/components/ui/Textarea'
import { EmptyState, ErrorState, ReadOnlyNotice, TableSkeleton } from '@/components/ui/States'
import { PageHeader } from '@/components/ui/PageHeader'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { jobTimerApi, type JobPauseRow } from '@/data/repository'
import { errorText } from './time-clock-parts'

type PendingPause = JobPauseRow & { technicianName: string; jobCode: string }

/** Supervisor · Job Timer Pause Approvals (CC-01, checklist W12).
 *
 *  A pending pause needs a supervisor with `timeclock:a`. Approving makes its
 *  minutes count as pause time; rejecting makes them count as working time, and
 *  a rejection needs a note. With no live API the screen says so and offers no
 *  decisions — it never invents a queue. */
export function SupervisorJobTimerApprovals() {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const queryClient = useQueryClient()
  const live = jobTimerApi !== null
  const canApprove = can('timeclock', 'a')

  const pending = useQuery({
    queryKey: ['job-timer', 'pending'],
    queryFn: () => jobTimerApi!.pendingPauses(),
    enabled: live && canApprove,
  })
  const approve = useMutation({
    mutationFn: (id: string) => jobTimerApi!.approvePause(id),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ['job-timer'] }),
  })
  const reject = useMutation({
    mutationFn: (input: { id: string; note: string }) => jobTimerApi!.rejectPause(input.id, input.note),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ['job-timer'] }),
  })
  const [rejecting, setRejecting] = useState<PendingPause | null>(null)
  const [note, setNote] = useState('')

  if (!live) return <ReadOnlyNotice message={t('The job timer needs a live server')} />
  if (!canApprove) {
    return <EmptyState icon="ShieldCheck" title={t('No approval access')} description={t('Only supervisors can approve job-timer pauses.')} />
  }
  if (pending.isLoading) return <TableSkeleton rows={3} cols={5} />

  const rows = pending.data?.rows ?? []
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="CheckCircle" title={t('Pause Approvals')} subtitle={t('Approve or reject job-timer pauses')} />

      {pending.isError ? (
        <ErrorState onRetry={() => void pending.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon="CheckCircle" title={t('Nothing to approve')} description={t('Pauses that need approval appear here.')} />
      ) : (
        <Card className="p-0">
          <ul className="m-0 list-none divide-y divide-border p-0">
            {rows.map((row) => (
              <li key={row._id} className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-heading">
                    {row.technicianName} · <span dir="ltr" className="font-mono">{row.jobCode}</span>
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-muted">
                    {row.reasonLabelEn}
                    {row.note ? ` · ${row.note}` : ''}
                  </p>
                </div>
                <div className="flex flex-shrink-0 gap-2">
                  <Button size="sm" disabled={approve.isPending || reject.isPending} onClick={() => { if (row._id) approve.mutate(row._id) }}>
                    <Icon name="Save" size={14} />
                    {t('Approve')}
                  </Button>
                  <Button variant="outline" size="sm" disabled={approve.isPending || reject.isPending} onClick={() => { setRejecting(row); setNote('') }}>
                    <Icon name="CircleX" size={14} />
                    {t('Reject')}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Modal
        open={rejecting !== null}
        onClose={() => { setRejecting(null); reject.reset() }}
        title="Reject pause"
        icon="CircleX"
        destructive
        footer={
          <>
            <Button variant="outline" onClick={() => { setRejecting(null); reject.reset() }}>
              {t('Cancel')}
            </Button>
            <Button disabled={note.trim().length === 0 || reject.isPending} onClick={() => { if (rejecting?._id) reject.mutate({ id: rejecting._id, note: note.trim() }) }}>
              {t('Reject')}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-1">
          <label htmlFor="jt-reject-note" className="text-[12.5px] font-semibold text-heading">
            {t('Reason')}
          </label>
          <Textarea id="jt-reject-note" value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
          {errorText(reject.error, t, rtl) ? (
            <p role="alert" className="text-[12.5px] font-medium text-salis-orange-ink">{errorText(reject.error, t, rtl)?.message}</p>
          ) : null}
        </div>
      </Modal>
    </div>
  )
}
