import { useId, useState } from 'react'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import type { ReviewFilter, ReviewItem, ReviewList } from '@contract'
import { LOW_REVIEW_MAX, PORTAL_MESSAGE_MAX } from '@contract/rules/reviews'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Pagination } from '@/components/ui/Pagination'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { reviewsApi } from '@/data/repository/apis-reviews'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { whatsAppHref } from '../registry/customer-profile-parts'
import { useVisitDay } from '../registry/register-list'
import { repositoryMessage } from '../registry/writes'
import { FilterPills, LowRatingNotice, NoReviews, ReviewHeading } from './reviews-parts'

/** The reviews page against a workshop's server (`GET /crm/reviews`): the
 *  replies, and the call to an unhappy customer. Private to
 *  `CustomerReviews.tsx`; not a screen. */

const LIST_KEY = ['reviews', 'list'] as const

export function useReviews(filter: ReviewFilter, page: number) {
  return useQuery({
    queryKey: [...LIST_KEY, filter, page],
    queryFn: () => reviewsApi!.list({ filter, page }),
    enabled: reviewsApi !== null,
  })
}

/** Writes what was just saved onto the review wherever it is shown, and leaves
 *  the lists to be read again when they are next opened. The review stays on
 *  screen as answered instead of vanishing under the reader's hand. */
function settle(queryClient: QueryClient, id: string, change: Partial<ReviewItem>): void {
  const apply = (row: ReviewItem): ReviewItem => (row.id === id ? { ...row, ...change } : row)
  queryClient.setQueriesData<ReviewList>({ queryKey: LIST_KEY }, (list) =>
    list && { ...list, rows: list.rows.map(apply), latestLow: list.latestLow && apply(list.latestLow) },
  )
  void queryClient.invalidateQueries({ queryKey: LIST_KEY, refetchType: 'none' })
}

export function LiveReviews({
  list,
  filter,
  onFilter,
  onPage,
}: {
  list: ReturnType<typeof useReviews>
  filter: ReviewFilter
  onFilter: (filter: ReviewFilter) => void
  onPage: (page: number) => void
}) {
  const { t } = usePreferences()
  if (list.isError) return <ErrorState description={list.error.message} onRetry={() => void list.refetch()} />
  if (list.data?.all === 0) return <NoReviews />
  const rows = list.data?.rows ?? []
  return (
    <>
      <FilterPills
        value={filter}
        onChange={onFilter}
        options={[
          { id: 'needs-reply', label: t('Needs reply') },
          { id: 'low', label: t('Low · 3 or fewer') },
          { id: 'all', label: list.data ? `${t('All')} (${list.data.all})` : t('All') },
        ]}
      />
      {!list.data ? (
        <Loading />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={filter === 'needs-reply' ? 'CheckCircle2' : 'Star'}
          title={t(filter === 'needs-reply' ? 'No reviews are waiting for a reply' : 'No reviews match this filter')}
        />
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {rows.map((review) => (
            <ReviewRow key={review.id} review={review} callHere={review.id !== list.data.latestLow?.id} />
          ))}
        </ul>
      )}
      {list.data && list.data.page.total > list.data.page.pageSize ? (
        <Pagination
          page={list.data.page.page}
          pageSize={list.data.page.pageSize}
          total={list.data.page.total}
          onPageChange={onPage}
        />
      ) : null}
    </>
  )
}

function ReviewRow({ review, callHere }: { review: ReviewItem; callHere: boolean }) {
  const { can } = useSession()
  const day = useVisitDay()
  const canWrite = can('crm', 'c')
  return (
    <li className="flex flex-col gap-2 border-t border-border py-3.5">
      <ReviewHeading name={review.customerName} rating={review.rating} when={day(review.createdAt)} />
      {review.comment ? (
        <span dir="auto" className="text-[14px] leading-relaxed text-body [overflow-wrap:anywhere]">“{review.comment}”</span>
      ) : null}
      {review.jobCode || review.vehicle ? (
        <span className="text-label text-muted">
          {review.jobCode ? <bdi dir="ltr" className="font-mono">{review.jobCode}</bdi> : null}
          {review.jobCode && review.vehicle ? ' · ' : null}
          {review.vehicle ? <bdi>{review.vehicle}</bdi> : null}
        </span>
      ) : null}
      {review.reply ? (
        <Replied reply={review.reply} phone={review.phone} />
      ) : review.suggestedReply && canWrite ? (
        <ReplyBox id={review.id} suggestion={review.suggestedReply} phone={review.phone} />
      ) : null}
      {callHere && review.rating <= LOW_REVIEW_MAX ? <ReviewCallLine review={review} /> : null}
    </li>
  )
}

/** The same words, in WhatsApp on this device: the member of staff sends them
 *  there, and this system neither sees nor records it. */
function WhatsAppLink({ phone, text }: { phone: string | null; text: string }) {
  const { t } = usePreferences()
  const href = whatsAppHref(phone)
  if (!href || !text.trim()) return null
  return (
    <a
      href={`${href}?text=${encodeURIComponent(text.trim())}`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-card px-3.5 text-[13px] font-semibold text-heading no-underline hover:bg-row-hover"
    >
      <Icon name="MessageCircle" size={16} />
      {t('Open in WhatsApp')}
    </a>
  )
}

function Replied({ reply, phone }: { reply: NonNullable<ReviewItem['reply']>; phone: string | null }) {
  const { t } = usePreferences()
  return (
    <div className="flex flex-col items-start gap-1.5">
      <span role="status" className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-blue-ink">
        <Icon name="Check" size={14} />
        {t('Replied')}
        {reply.authorName ? <bdi className="font-normal text-muted">· {reply.authorName}</bdi> : null}
      </span>
      <span dir="auto" className="whitespace-pre-line text-[13px] text-body [overflow-wrap:anywhere]">{reply.body}</span>
      <WhatsAppLink phone={phone} text={reply.body} />
    </div>
  )
}

function ReplyBox({ id, suggestion, phone }: { id: string; suggestion: string; phone: string | null }) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const queryClient = useQueryClient()
  const label = useId()
  const [text, setText] = useState(suggestion)
  const [editing, setEditing] = useState(false)
  const send = useMutation({
    mutationFn: () => reviewsApi!.reply(id, text.trim()),
    onSuccess: (sent) => {
      settle(queryClient, id, {
        reply: { body: sent.body, authorName: sent.authorName, sentAt: sent.createdAt ?? new Date().toISOString() },
      })
      toast.show({ title: t('Reply saved'), description: t('The customer can read it in their app.') })
    },
    onError: (error) => toast.show({ title: t('The reply was not saved'), description: repositoryMessage(error, t, rtl) }),
  })
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-row-hover px-3 py-2.5">
      <span id={label} className="text-[12px] font-semibold text-blue-ink">
        {t(editing ? 'Your reply' : 'Suggested reply')}
      </span>
      {editing ? (
        <Textarea
          aria-labelledby={label}
          dir="auto"
          rows={3}
          autoFocus
          maxLength={PORTAL_MESSAGE_MAX}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      ) : (
        <span dir="auto" className="text-[13px] text-body [overflow-wrap:anywhere]">{text}</span>
      )}
      <span className="flex flex-wrap gap-2">
        <Button variant="blue" loading={send.isPending} disabled={!text.trim()} onClick={() => send.mutate()}>
          {t('Send reply')}
        </Button>
        {editing ? null : (
          <Button variant="secondary" disabled={send.isPending} onClick={() => setEditing(true)}>{t('Edit')}</Button>
        )}
        <WhatsAppLink phone={phone} text={text} />
      </span>
    </div>
  )
}

/** Who has the call about a review, or the way to give it to somebody. */
function ReviewCallLine({ review }: { review: ReviewItem }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const day = useVisitDay()
  const [choosing, setChoosing] = useState(false)
  const { call } = review
  if (call) {
    return (
      <span role="status" className="inline-flex flex-wrap items-center gap-1.5 text-[13px] font-semibold text-blue-ink">
        <Icon name={call.done ? 'Check' : 'Phone'} size={14} />
        {t(call.done ? 'Call made' : 'Call assigned to')} <bdi>{call.assignedTo}</bdi>
        {call.dueDate && !call.done ? <span>· {t('Due')} {day(`${call.dueDate}T09:00:00Z`)}</span> : null}
      </span>
    )
  }
  if (!can('crm', 'c')) return null
  if (choosing) return <AssignCall id={review.id} onClose={() => setChoosing(false)} />
  return (
    <Button variant="secondary" icon="Phone" className="self-start" onClick={() => setChoosing(true)}>
      {t('Assign call')}
    </Button>
  )
}

function AssignCall({ id, onClose }: { id: string; onClose: () => void }) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [assigneeId, setAssigneeId] = useState('')
  const callers = useQuery({ queryKey: ['reviews', 'callers', id], queryFn: () => reviewsApi!.callers(id) })
  const assign = useMutation({
    mutationFn: () => reviewsApi!.assignCall(id, assigneeId),
    onSuccess: (call) => {
      settle(queryClient, id, { call })
      void queryClient.invalidateQueries({ queryKey: ['crmTasks'] })
      toast.show({ title: t('Call assigned'), description: t('It is on their task list for today.') })
    },
    onError: (error) => {
      toast.show({ title: t('The call was not assigned'), description: repositoryMessage(error, t, rtl) })
      /* Somebody else may have assigned it first: show who. */
      void queryClient.invalidateQueries({ queryKey: LIST_KEY })
    },
  })
  if (callers.isError) {
    return <ErrorState description={callers.error.message} onRetry={() => void callers.refetch()} />
  }
  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="flex min-w-[140px] flex-1 flex-col gap-1 text-[12px] font-semibold text-heading">
        {t('Who will call the customer?')}
        <Select value={assigneeId} disabled={!callers.data} onChange={(event) => setAssigneeId(event.target.value)}>
          <option value="">{t('Choose a person')}</option>
          {(callers.data?.rows ?? []).map((person) => (
            <option key={person.id} value={person.id}>{person.name}</option>
          ))}
        </Select>
      </label>
      <Button variant="blue" loading={assign.isPending} disabled={!assigneeId} onClick={() => assign.mutate()}>
        {t('Assign')}
      </Button>
      <Button variant="secondary" disabled={assign.isPending} onClick={onClose}>{t('Cancel')}</Button>
    </div>
  )
}

export function LatestLowRating({ review }: { review: ReviewItem }) {
  return (
    <LowRatingNotice name={review.customerName} rating={review.rating} comment={review.comment}>
      <ReviewCallLine review={review} />
    </LowRatingNotice>
  )
}
