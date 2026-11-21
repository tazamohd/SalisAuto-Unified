import { useId, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Textarea } from '@/components/ui/Textarea'
import { Loading, ReadOnlyNotice } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { isLive } from '@/data/repository'
import { queryKeys } from '@/data/useCollection'
import { DATE_TIME, formatDate } from '@/lib/format'
import {
  answerAssignmentChange,
  fetchJobAssignment,
  isRefusal,
  respondToAssignment,
  transitionFailureMessage,
  type JobAssignmentOffer,
} from './api'

/** CC-03 — the assignment offer, from both sides (checklist W9 · N20).
 *
 *  Assigning a job is an offer, not a fact. The technician answers it: they
 *  accept, they reject it with a reason (and the job goes back to the
 *  unassigned pool), or they ask for a change with a reason — a part that has
 *  not arrived, a lift that is down, work they are not certified for. The
 *  assigner then answers the change request or assigns the job to someone else.
 *
 *  Two surfaces share one query and one status line:
 *
 *  - `<TechnicianAssignmentActions>` — the three buttons on the technician's
 *    job screen. Shown only for the technician the job was offered to, and only
 *    while the offer is unanswered; the server re-checks both (it resolves the
 *    caller's own `technicians` row and compares it with the offer), so this is
 *    the honest view of a decision made there, not the decision itself.
 *  - `<AssignmentOfferPanel>` — what the office sees on the job card: which
 *    technician was asked, what they said, and the box to answer a change
 *    request in.
 *
 *  **Colour.** An unanswered or accepted offer is blue; a rejection and an open
 *  change request are orange, with their own icon and their own words beside
 *  them — this product has no red and no amber (`check-tokens.mjs` fails the
 *  build on either), and "something needs you" is what orange means here.
 *
 *  **The fixture build.** Both surfaces need the API: an offer has no fixture
 *  because it is a record of who said what, and inventing one would put a name
 *  and a refusal on screen that nobody wrote. Without `VITE_API_URL` the panel
 *  says so and the buttons are absent.
 */

/** One key for one job's offer, so the technician's answer and the office's
 *  panel invalidate each other's view of the same record. */
export const offerKey = (jobRef: string | null | undefined) => ['job-assignment', jobRef ?? '']

/** The live offer for a job. */
export function useAssignmentOffer(jobRef: string | null | undefined) {
  return useQuery({
    queryKey: offerKey(jobRef),
    queryFn: () => fetchJobAssignment(jobRef!),
    enabled: isLive && Boolean(jobRef),
  })
}

const PILL: Record<JobAssignmentOffer['status'], { icon: string; tone: string; label: string }> = {
  offered: { icon: 'UserCheck', tone: 'blue', label: 'Waiting for the technician to answer' },
  accepted: { icon: 'CheckCircle', tone: 'blue', label: 'Accepted by the technician' },
  rejected: { icon: 'AlertTriangle', tone: 'orange', label: 'Rejected — back in the unassigned pool' },
  change_requested: { icon: 'MessageSquare', tone: 'orange', label: 'A change was requested' },
}

/** The offer's state, its reason and the reply to it, in one block. Shared by
 *  both surfaces so the two never word the same record differently. */
export function AssignmentOfferStatus({ offer }: { offer: JobAssignmentOffer }) {
  const { t, language } = usePreferences()
  const pill = PILL[offer.status]
  const orange = pill.tone === 'orange'

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <span
          className={
            orange
              ? 'flex items-center gap-1.5 rounded-full bg-salis-orange/[.12] px-2.5 py-1 text-[11px] font-semibold text-salis-orange-ink'
              : 'flex items-center gap-1.5 rounded-full bg-tint-blue px-2.5 py-1 text-[11px] font-semibold text-salis-blue'
          }
        >
          <Icon name={pill.icon} size={12} />
          {t(pill.label)}
        </span>
        {offer.respondedAt ? (
          <span className="text-[11px] text-muted">
            {formatDate(offer.respondedAt, language, DATE_TIME)}
          </span>
        ) : null}
      </div>

      {offer.reason ? (
        <p className="text-xs text-body">
          <span className="font-semibold text-heading">
            {t(offer.status === 'rejected' ? 'Reason given' : 'What needs to change')}:
          </span>{' '}
          {offer.reason}
        </p>
      ) : null}

      {offer.answer ? (
        <p className="text-xs text-body">
          <span className="font-semibold text-heading">{t('Your answer')}:</span> {offer.answer}
        </p>
      ) : null}
    </div>
  )
}

/** The office side: the offer, and the box to answer an open change request.
 *
 *  Answering re-offers the same job to the same technician with the reply on the
 *  record — the other way out is to assign the job to someone else, which
 *  supersedes this offer. Shown with `jobcards:e`, which is what the route
 *  requires; a viewer sees the state and no form. */
export function AssignmentOfferPanel({ jobRef }: { jobRef: string | null | undefined }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const client = useQueryClient()
  const offerQuery = useAssignmentOffer(jobRef)
  const answerFieldId = useId()
  const [answer, setAnswer] = useState('')
  const [failure, setFailure] = useState<{ message: string; refused: boolean } | null>(null)

  const send = useMutation({
    mutationFn: (text: string) => answerAssignmentChange(jobRef!, text),
    onSuccess: async () => {
      setAnswer('')
      setFailure(null)
      await client.invalidateQueries({ queryKey: offerKey(jobRef) })
      await client.invalidateQueries({ queryKey: queryKeys.all('jobs') })
    },
    onError: (cause: unknown) => {
      setFailure({
        message: transitionFailureMessage(cause, t('The answer could not be sent.')),
        refused: isRefusal(cause),
      })
    },
  })

  if (!isLive) {
    return (
      <ReadOnlyNotice
        message={t(
          "Who the job was offered to, and what they answered, comes from the workshop's server, which this build is not connected to."
        )}
      />
    )
  }
  if (offerQuery.isLoading) return <Loading inline label="Loading assignment..." />
  if (offerQuery.isError) {
    return (
      <p className="text-xs text-muted">
        {transitionFailureMessage(offerQuery.error, t('The assignment could not be loaded.'))}
      </p>
    )
  }

  const offer = offerQuery.data?.offer ?? null
  if (!offer) {
    return (
      <p className="text-xs text-muted">
        {t('This job has not been offered to a technician yet.')}
      </p>
    )
  }

  const mayAnswer = can('jobcards', 'e') && offer.status === 'change_requested'

  return (
    <div className="flex flex-col gap-3 rounded-[10px] border border-border bg-inset p-3">
      <AssignmentOfferStatus offer={offer} />

      {mayAnswer ? (
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={answerFieldId}
            className="font-action text-[11px] font-medium text-heading"
          >
            {t('Answer the change request')}
          </label>
          <Textarea
            id={answerFieldId}
            rows={3}
            value={answer}
            maxLength={500}
            onChange={(event) => setAnswer(event.target.value)}
            placeholder={t('What you are doing about it — the technician sees this.')}
          />
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              disabled={answer.trim().length === 0 || send.isPending}
              onClick={() => send.mutate(answer.trim())}
            >
              <Icon name="Reply" size={14} />
              {t(send.isPending ? 'Sending...' : 'Send answer')}
            </Button>
            <span className="text-[11px] text-muted">
              {t('The job stays with this technician, who can then accept or reject it.')}
            </span>
          </div>
        </div>
      ) : null}

      {failure ? (
        <p role="alert" className="flex items-start gap-1.5 text-xs text-salis-orange-ink">
          <Icon name={failure.refused ? 'ShieldAlert' : 'CloudOff'} size={14} />
          {failure.message}
        </p>
      ) : null}
    </div>
  )
}

/** The technician side: accept, reject, or ask for a change.
 *
 *  Rejecting and asking both need a reason, so the button opens the box and the
 *  confirm stays disabled until something is written — the same rule the
 *  contract (`checkAssignmentResponse`), the route and a CHECK all hold. The
 *  three buttons are absent once the offer is answered, because there is
 *  nothing left to answer; what was said stays on screen above them. */
export function TechnicianAssignmentActions({
  jobRef,
  technicianId,
}: {
  jobRef: string | null | undefined
  /** The caller's own technician id, when the app knows it. Given, the buttons
   *  are shown only on an offer made to them; the server checks this too and is
   *  the boundary. */
  technicianId?: string | null
}) {
  const { t } = usePreferences()
  const { can } = useSession()
  const client = useQueryClient()
  const offerQuery = useAssignmentOffer(jobRef)
  const reasonFieldId = useId()
  const [asking, setAsking] = useState<'reject' | 'request_change' | null>(null)
  const [reason, setReason] = useState('')
  const [failure, setFailure] = useState<{ message: string; refused: boolean } | null>(null)

  const respond = useMutation({
    mutationFn: (input: { action: 'accept' | 'reject' | 'request_change'; reason?: string }) =>
      respondToAssignment(jobRef!, input.action, input.reason),
    onSuccess: async () => {
      setAsking(null)
      setReason('')
      setFailure(null)
      await client.invalidateQueries({ queryKey: offerKey(jobRef) })
      await client.invalidateQueries({ queryKey: queryKeys.all('jobs') })
    },
    onError: (cause: unknown) => {
      setFailure({
        message: transitionFailureMessage(cause, t('Your answer could not be sent.')),
        refused: isRefusal(cause),
      })
    },
  })

  /* Nothing to answer, nothing to draw: without the API there is no offer to
   * answer, and while it loads there is nothing to say yet. A *failed* load is
   * different — the technician may well be looking at a job they were asked to
   * take — so it is shown rather than hidden behind an empty space. */
  if (!isLive || offerQuery.isLoading) return null
  if (offerQuery.isError) {
    return (
      <Card className="flex items-start gap-2 p-3.5">
        <Icon name="CloudOff" size={14} className="text-salis-orange-ink" />
        <p className="text-xs text-muted">
          {transitionFailureMessage(offerQuery.error, t('The assignment could not be loaded.'))}
        </p>
      </Card>
    )
  }

  const offer = offerQuery.data?.offer ?? null
  if (!offer) return null
  if (technicianId && offer.technicianId !== technicianId) return null

  const mayAnswer = can('jobcards', 'e')

  return (
    <Card className="flex flex-col gap-3 p-3.5">
      <div className="flex items-center gap-1.5">
        <Icon name="ClipboardCheck" size={14} className="text-salis-blue" />
        <h2 className="text-[13px] font-bold text-heading">{t('This job was offered to you')}</h2>
      </div>

      <AssignmentOfferStatus offer={offer} />

      {offer.status === 'change_requested' && !offer.answer ? (
        <p className="text-xs text-muted">
          {t('The assigner has been told. You can still accept or reject the job.')}
        </p>
      ) : null}

      {!mayAnswer ? (
        <p className="text-xs text-muted">
          {t('Answering an assignment needs edit on job cards, which your role does not hold.')}
        </p>
      ) : asking ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={reasonFieldId} className="font-action text-[11px] font-medium text-heading">
            {t(asking === 'reject' ? 'Why you cannot take this job' : 'What needs to change')}
          </label>
          <Textarea
            id={reasonFieldId}
            rows={3}
            value={reason}
            maxLength={500}
            onChange={(event) => setReason(event.target.value)}
            placeholder={t('The assigner reads this and decides what happens next.')}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              disabled={reason.trim().length === 0 || respond.isPending}
              onClick={() => respond.mutate({ action: asking, reason: reason.trim() })}
            >
              <Icon name="Send" size={14} />
              {t(respond.isPending ? 'Sending...' : 'Send to the assigner')}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={respond.isPending}
              onClick={() => {
                setAsking(null)
                setReason('')
              }}
            >
              {t('Cancel')}
            </Button>
          </div>
        </div>
      ) : offer.status === 'rejected' || offer.status === 'accepted' ? null : (
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            disabled={respond.isPending}
            onClick={() => respond.mutate({ action: 'accept' })}
          >
            <Icon name="CheckCircle" size={14} />
            {t('Accept')}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={respond.isPending}
            onClick={() => setAsking('request_change')}
          >
            <Icon name="MessageSquare" size={14} />
            {t('Request a change')}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={respond.isPending}
            onClick={() => setAsking('reject')}
          >
            <Icon name="AlertTriangle" size={14} />
            {t('Reject')}
          </Button>
        </div>
      )}

      {failure ? (
        <p role="alert" className="flex items-start gap-1.5 text-xs text-salis-orange-ink">
          <Icon name={failure.refused ? 'ShieldAlert' : 'CloudOff'} size={14} />
          {failure.message}
        </p>
      ) : null}
    </Card>
  )
}
