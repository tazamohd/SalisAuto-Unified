import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { DetailSection } from '@/components/shell/DetailPage'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import {
  fleetPortalApi,
  type EstimateFleetDecision,
  type EstimateFleetDecisions,
  type RepositoryError,
} from '@/data/repository'
import { useDateFormat } from '@/lib/formatDate'
import { refusalText } from '@/lib/refusal-text'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'

/** The contract's limit on an answer (`fleetQuestionAnswerBody`). */
const ANSWER_MAX = 1000

const KIND: Record<EstimateFleetDecision['decision'], { label: string; tone: StatusTone }> = {
  approved: { label: 'Fleet approved', tone: 'done' },
  declined: { label: 'Fleet declined', tone: 'attention' },
  question: { label: 'Fleet question', tone: 'progress' },
}

/** What the customer's fleet said about this estimate in its portal, and the
 *  reply to its questions. Null when the customer is in no fleet, when the
 *  reader is a customer, and on the demo build.
 *
 *  A fleet's yes is shown, never applied: approving the estimate stays the
 *  workshop's own action on this page. */
export function useEstimateFleetSection(
  estimateId: string | undefined,
  status: string | undefined,
  totalHalalas: number | null | undefined,
): DetailSection | null {
  const { role } = useSession()
  const { t } = usePreferences()
  const client = useQueryClient()
  const key = ['estimate-fleet', estimateId]
  /* Whether the fleet still has to decide follows the estimate's status and
   * total, which this page's own actions change. */
  const state = status === undefined ? null : `${status}:${totalHalalas}`
  const lastState = useRef(state)
  useEffect(() => {
    const before = lastState.current
    lastState.current = state
    if (before === null || state === null || before === state) return
    void client.invalidateQueries({ queryKey: ['estimate-fleet', estimateId] })
  }, [client, estimateId, state])
  const query = useQuery<EstimateFleetDecisions, RepositoryError>({
    queryKey: key,
    queryFn: () => fleetPortalApi!.estimateDecisions(estimateId as string),
    enabled: Boolean(estimateId) && fleetPortalApi !== null && role !== 'customer',
    retry: false,
  })

  const section = (children: DetailSection['children']): DetailSection => ({
    id: 'fleet',
    title: 'Fleet decision',
    icon: 'Truck',
    span: 'full',
    children,
  })
  /* A refusal or a missing row says nothing about a fleet; a failure might be
   * hiding a question, so it is told. */
  if (query.isError && query.error.status !== 403 && query.error.status !== 404) {
    return section(
      <div className="flex flex-wrap items-center gap-3 text-[13px] text-body">
        <span className="flex-1">{t('Could not read what the fleet decided.')}</span>
        <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
          {t('Retry')}
        </Button>
      </div>,
    )
  }
  const data = query.data
  if (!estimateId || !data || (!data.fleet && data.rows.length === 0)) return null
  return section(<FleetDecision estimateId={estimateId} data={data} totalHalalas={totalHalalas} />)
}

function FleetDecision({
  estimateId,
  data,
  totalHalalas,
}: {
  estimateId: string
  data: EstimateFleetDecisions
  totalHalalas: number | null | undefined
}) {
  const { t } = usePreferences()
  return (
    <div className="flex flex-col gap-3 text-[13px]">
      {data.fleet ? <p className="m-0 font-semibold text-heading">{data.fleet.name}</p> : null}
      {data.needsDecision ? (
        <p className="m-0 flex items-center gap-2 rounded-lg bg-orange-tint p-3 font-semibold text-orange-ink">
          <Icon name="Clock" size={16} className="flex-shrink-0" />
          {t('Waiting for the fleet manager to decide in the fleet portal.')}
        </p>
      ) : data.rows.length === 0 ? (
        <p className="m-0 text-muted">{t('The fleet has not been asked to approve this estimate.')}</p>
      ) : null}
      {data.rows.length ? (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {data.rows.map((row) => (
            <DecisionRow key={row.id} estimateId={estimateId} row={row} totalHalalas={totalHalalas} />
          ))}
        </ul>
      ) : null}
    </div>
  )
}

function DecisionRow({
  estimateId,
  row,
  totalHalalas,
}: {
  estimateId: string
  row: EstimateFleetDecision
  totalHalalas: number | null | undefined
}) {
  const { t } = usePreferences()
  const { can } = useSession()
  const dates = useDateFormat()
  const kind = KIND[row.decision]
  const changed =
    row.decision === 'approved' &&
    row.totalHalalas !== null &&
    typeof totalHalalas === 'number' &&
    row.totalHalalas !== totalHalalas
  return (
    <li className="flex flex-col gap-2 border-0 border-t border-solid border-border pt-3 first:border-t-0 first:pt-0">
      <span className="flex flex-wrap items-center gap-2">
        <StatusChip tone={kind.tone}>{t(kind.label)}</StatusChip>
        {row.decision !== 'question' && row.totalHalalas !== null ? (
          <Money halalas={row.totalHalalas} className="font-semibold text-heading" />
        ) : null}
        <span className="text-xs text-muted">
          {row.decidedByName ? `${row.decidedByName} · ` : ''}
          {dates.dateTime(row.decidedAt)}
        </span>
      </span>
      {row.note ? <p className="m-0 whitespace-pre-wrap break-words text-heading"><bdi>{row.note}</bdi></p> : null}
      {changed ? (
        <p className="m-0 flex items-center gap-2 text-orange-ink">
          <Icon name="AlertTriangle" size={14} className="flex-shrink-0" />
          {t('The estimate total has changed since the fleet approved it.')}
        </p>
      ) : null}
      {row.answer !== null ? (
        <div className="flex flex-col gap-0.5 border-0 border-s-2 border-solid border-salis-blue ps-3">
          <span className="text-xs text-muted">
            {t('Workshop answer')}
            {row.answeredByName ? ` · ${row.answeredByName}` : ''}
            {row.answeredAt ? ` · ${dates.dateTime(row.answeredAt)}` : ''}
          </span>
          <p className="m-0 whitespace-pre-wrap break-words text-heading"><bdi>{row.answer}</bdi></p>
        </div>
      ) : row.decision === 'question' ? (
        can('estimates', 'e') ? (
          <AnswerForm estimateId={estimateId} questionId={row.id} />
        ) : (
          <p className="m-0 text-xs text-muted">{t('Not answered yet')}</p>
        )
      ) : null}
    </li>
  )
}

function AnswerForm({ estimateId, questionId }: { estimateId: string; questionId: string }) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [answer, setAnswer] = useState('')
  const key = ['estimate-fleet', estimateId]
  const send = useMutation({
    mutationFn: () => fleetPortalApi!.answerQuestion(estimateId, questionId, answer.trim()),
    onSuccess: (decisions) => {
      client.setQueryData(key, decisions)
      toast.show({ title: t('Answer sent to the fleet manager') })
    },
    onError: (error: RepositoryError) => {
      toast.show({ title: t('Could not send the answer'), description: refusalText(error, t, rtl), error: true })
      // Someone else may have answered first: show their answer.
      if (error.status === 409) void client.invalidateQueries({ queryKey: key })
    },
  })
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (answer.trim() && !send.isPending) send.mutate()
      }}
    >
      <label className="flex flex-col gap-1 font-semibold text-heading">
        {t('Answer to the fleet manager')}
        <Textarea
          rows={2}
          maxLength={ANSWER_MAX}
          value={answer}
          onChange={(event) => setAnswer(event.target.value)}
          aria-label={t('Answer to the fleet manager')}
        />
      </label>
      <Button type="submit" className="min-h-11 self-start" disabled={!answer.trim()} loading={send.isPending}>
        {t('Send answer')}
      </Button>
    </form>
  )
}
