import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Bilingual } from '@/components/ui/Bilingual'
import { Card } from '@/components/ui/Card'
import { StatusBadge } from '@/components/ui/Badge'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { MonoId } from '@/components/ui/MonoId'
import { Textarea } from '@/components/ui/Textarea'
import { WorkflowStepper } from '@/components/ui/WorkflowStepper'
import { EmptyState, ErrorState, ReadOnlyNotice, TableSkeleton } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { partRequestsApi, type PartRequest } from '@/data/repository'
import { partsFlowHrefs } from '../network/parts-flow'
import { NotConfiguredNotice, writeErrorMessage } from '../portals/portal-live'
import { PART_REQUEST_BADGE, PART_REQUEST_LABEL } from '../portals/technician/part-request-status'

/** Technician part requests — the approver's and the storekeeper's side
 *  (GL-05, `GET/POST /part-requests`).
 *
 *  A technician asks for more parts on a job from their portal. Here:
 *
 *  - a person whose role the organization lists under D-096 approves or
 *    declines a request (a decline needs a note, which the technician reads);
 *    nobody may decide their own request, so those rows offer no decision;
 *  - a storekeeper (`inventory:e`) issues an approved request, which books an
 *    `out` movement in the inventory ledger and reduces on-hand stock.
 *
 *  While D-096 is unset the queue says so and offers no decision, rather than
 *  assuming who approves. With no live API it says that too — a fixture queue
 *  would be requests nobody raised. */
type Dialog =
  | { kind: 'decline'; row: PartRequest }
  | { kind: 'issue'; row: PartRequest }

export function PartRequestsPanel() {
  const { t } = usePreferences()
  const { can, user } = useSession()
  const queryClient = useQueryClient()
  const live = partRequestsApi !== null
  const visible = can('jobcards', 'v')

  const queue = useQuery({
    queryKey: ['part-requests'],
    queryFn: () => partRequestsApi!.list(),
    enabled: live && visible,
  })
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['part-requests'] })
  const approve = useMutation({ mutationFn: (id: string) => partRequestsApi!.approve(id), onSettled: refresh })
  const decline = useMutation({
    mutationFn: (input: { id: string; note: string }) => partRequestsApi!.decline(input.id, input.note),
    onSuccess: () => setDialog(null),
    onSettled: refresh,
  })
  const issue = useMutation({
    mutationFn: (input: { id: string; partId?: string }) => partRequestsApi!.issue(input.id, input.partId),
    onSuccess: () => {
      setDialog(null)
      void queryClient.invalidateQueries({ queryKey: ['parts'] })
    },
    onSettled: refresh,
  })
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [note, setNote] = useState('')
  const [partRef, setPartRef] = useState('')

  if (!visible) return null

  // Stage 1 of the parts flow: the rail sits above the queue so a request is
  // read as the first step towards quotes, an order and the receipt.
  const frame = (body: ReactNode) => (
    <Card padded className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="m-0 font-display text-xl font-bold text-heading">
          <Bilingual en="Technician part requests" inline />
        </h2>
        <p className="m-0 text-sm text-muted">{t('Approve requests for more parts on a job, then issue them from stock.')}</p>
      </div>
      <WorkflowStepper flow="parts" current="Parts request" hrefs={partsFlowHrefs()} className="px-4 py-3" />
      {body}
    </Card>
  )

  if (!live) return frame(<ReadOnlyNotice message={t('Part requests need a live server')} />)
  if (queue.isError) return frame(<ErrorState onRetry={() => void queue.refetch()} />)
  if (queue.isLoading || !queue.data) return frame(<TableSkeleton rows={3} cols={5} />)

  const { approval, canIssue } = queue.data
  const open = queue.data.rows.filter((row) => row.status === 'requested' || row.status === 'approved')
  const busy = approve.isPending || decline.isPending || issue.isPending
  const closeDialog = () => {
    setDialog(null)
    decline.reset()
    issue.reset()
  }

  return frame(
    <div className="flex flex-col gap-3">
      {approval.configured ? null : <NotConfiguredNotice title={t('Who approves part requests')} decision={approval.decision} />}
      {approve.isError ? (
        <p role="alert" className="m-0 text-[12.5px] font-medium text-salis-orange-ink">
          {writeErrorMessage(approve.error, t('The request could not be approved.'))}
        </p>
      ) : null}

      {open.length === 0 ? (
        <EmptyState icon="ClipboardList" title={t('No open part requests')} description={t('Requests technicians raise on their jobs appear here.')} />
      ) : (
        <ul className="m-0 list-none divide-y divide-border p-0">
          {open.map((row) => {
            const own = user?.id === row.requestedBy
            const mayDecide = row.status === 'requested' && approval.canDecide && !own
            const mayIssue = row.status === 'approved' && canIssue
            return (
              <li key={row.id} className="flex flex-col gap-3 py-3 md:flex-row md:items-center md:justify-between">
                <div className="min-w-0">
                  <p className="m-0 flex flex-wrap items-center gap-2 text-[13.5px] font-semibold text-heading">
                    <span>{row.description}</span>
                    <span className="text-muted">× {row.qty}</span>
                    <StatusBadge value={PART_REQUEST_BADGE[row.status]} label={t(PART_REQUEST_LABEL[row.status])} />
                  </p>
                  <p className="m-0 mt-0.5 text-[12.5px] text-muted">
                    <MonoId id={row.code} className="text-[12.5px]" /> · <MonoId id={row.jobCode} to={`/job-card-detail?id=${encodeURIComponent(row.jobCode)}`} className="text-[12.5px]" />
                    {row.vehicle ? ` · ${row.vehicle}` : ''} · {row.technicianName}
                    {row.partSku ? (
                      <>
                        {' · '}
                        <span dir="ltr" className="font-mono">{row.partSku}</span>
                      </>
                    ) : null}
                  </p>
                  <p className="m-0 mt-0.5 text-[12.5px] text-body">{row.reason}</p>
                  {own && row.status === 'requested' ? (
                    <p className="m-0 mt-0.5 text-[12px] text-muted">{t('You raised this request, so someone else must decide it.')}</p>
                  ) : null}
                </div>
                <div className="flex flex-shrink-0 gap-2">
                  {mayDecide ? (
                    <>
                      <Button variant="secondary" size="sm" disabled={busy} onClick={() => approve.mutate(row.id)}>
                        <Icon name="CheckCircle" size={14} />
                        {t('Approve')}
                      </Button>
                      <Button variant="outline" size="sm" disabled={busy} onClick={() => { setNote(''); setDialog({ kind: 'decline', row }) }}>
                        <Icon name="CircleX" size={14} />
                        {t('Decline')}
                      </Button>
                    </>
                  ) : null}
                  {mayIssue ? (
                    <Button variant="secondary" size="sm" disabled={busy} onClick={() => { setPartRef(row.partSku ?? ''); setDialog({ kind: 'issue', row }) }}>
                      <Icon name="Package" size={14} />
                      {t('Issue from stock')}
                    </Button>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <Modal
        open={dialog?.kind === 'decline'}
        onClose={closeDialog}
        title="Decline part request"
        icon="CircleX"
        destructive
        footer={
          <>
            <Button variant="outline" onClick={closeDialog}>
              {t('Cancel')}
            </Button>
            <Button
              disabled={note.trim().length === 0 || decline.isPending}
              onClick={() => { if (dialog) decline.mutate({ id: dialog.row.id, note: note.trim() }) }}
            >
              {t('Decline')}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-1">
          <label htmlFor="pr-decline-note" className="text-[12.5px] font-semibold text-heading">
            {t('Reason')}
          </label>
          <Textarea id="pr-decline-note" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
          {decline.isError ? (
            <p role="alert" className="m-0 text-[12.5px] font-medium text-salis-orange-ink">
              {writeErrorMessage(decline.error, t('The request could not be declined.'))}
            </p>
          ) : null}
        </div>
      </Modal>

      <Modal
        open={dialog?.kind === 'issue'}
        onClose={closeDialog}
        title="Issue part from stock"
        icon="Package"
        footer={
          <>
            <Button variant="outline" onClick={closeDialog}>
              {t('Cancel')}
            </Button>
            <Button
              disabled={partRef.trim().length === 0 || issue.isPending}
              onClick={() => { if (dialog) issue.mutate({ id: dialog.row.id, partId: partRef.trim() }) }}
            >
              {t('Issue from stock')}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-1">
          <p className="m-0 mb-2 text-[13px] text-body">
            {dialog ? `${dialog.row.description} × ${dialog.row.qty}` : ''}
          </p>
          <label htmlFor="pr-issue-part" className="text-[12.5px] font-semibold text-heading">
            {t('Part SKU')}
          </label>
          <Input id="pr-issue-part" inputSize="md" dir="ltr" maxLength={64} value={partRef} onChange={(e) => setPartRef(e.target.value)} />
          <p className="m-0 mt-1 text-[12px] text-muted">{t('Issuing books a stock-out movement and reduces on-hand stock.')}</p>
          {issue.isError ? (
            <p role="alert" className="m-0 text-[12.5px] font-medium text-salis-orange-ink">
              {writeErrorMessage(issue.error, t('The part could not be issued.'))}
            </p>
          ) : null}
        </div>
      </Modal>
    </div>,
  )
}
