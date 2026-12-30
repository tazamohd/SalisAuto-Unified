import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { EmptyState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { portalApi, type CustomerSummary } from '@/data/repository'
import { LiveOnlyNotice, NotTrackedNote, PortalLoadError, PortalPage, writeErrorMessage } from '../portal-live'

/* Portal Communications (BLK-013 wave 2, pack AE).
 *
 * The customer's conversation with the workshop: every message in their own
 * thread (`portal_messages`, narrowed by `r_self` to the customer the login
 * is), newest last, from `GET /portal/customer/messages`. The customer writes
 * through `POST /portal/customer/messages`, optionally about one of their own
 * jobs in the workshop; the service desk answers from the `crm` side. Replies
 * about a review show here too, tagged, and in Reviews & Chat.
 *
 * Push notifications and SMS/e-mail delivery receipts are not shown: nothing
 * records a message sent *to* a customer outside this thread. */
export function PortalCommunications() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const client = useQueryClient()
  const [body, setBody] = useState('')
  const [params] = useSearchParams()
  /* `?job=` is the job the customer was looking at when they chose to write. */
  const [jobCardId, setJobCardId] = useState(params.get('job') ?? '')

  const messages = useQuery({
    queryKey: ['portal', 'customer', 'messages'],
    queryFn: () => portalApi!.customerMessages(),
    enabled: portalApi !== null,
  })
  const summary = useQuery<CustomerSummary>({
    queryKey: ['portal', 'customer', 'summary'],
    queryFn: () => portalApi!.customerSummary(),
    enabled: portalApi !== null,
  })
  const jobs = summary.data?.jobs ?? []
  /* Only a job the list can name is sent as the subject. */
  const about = jobs.some((job) => job.id === jobCardId) ? jobCardId : ''
  const send = useMutation({
    mutationFn: () => portalApi!.sendMessage({ body: body.trim(), ...(about ? { jobCardId: about } : {}) }),
    onSuccess: () => {
      setBody('')
      setJobCardId('')
      void client.invalidateQueries({ queryKey: ['portal', 'customer'] })
    },
  })

  const frame = (content: ReactNode) => (
    <PortalPage icon="MessageSquare" title={t('Communications')} subtitle={t('Your conversation with the workshop')}>
      {content}
    </PortalPage>
  )

  if (portalApi === null) return frame(<LiveOnlyNotice endpoint="portal/customer/messages" />)
  if (messages.isError) return frame(<PortalLoadError error={messages.error} onRetry={() => void messages.refetch()} />)
  if (messages.isLoading || !messages.data) return frame(<Loading />)

  /* A phone card loses a step of padding and the send action spans the
   * composer, at the full touch height, where a thumb lands. */
  const card = isMobile ? 'rounded-2xl p-4 shadow-sm' : 'rounded-2xl p-6 shadow-sm'

  return frame(
    <>
      <Card className={card}>
        <div className="mb-4 flex items-center gap-2">
          <span className="flex rounded-lg bg-tint-blue p-1.5 text-salis-blue" aria-hidden><Icon name="MessagesSquare" size={16} /></span>
          <h2 className="text-sm font-semibold text-heading">{t('Messages')}</h2>
        </div>
        {messages.data.truncated ? (
          <p className="mb-3 mt-0 text-[12.5px] text-muted">{t('Only the most recent messages are shown.')}</p>
        ) : null}
        {messages.data.messages.length === 0 ? (
          <EmptyState icon="MessageSquare" title={t('No messages yet')} description={t('Write to the workshop below. Replies from the service desk appear here.')} />
        ) : (
          <ul className="m-0 grid list-none gap-2 p-0" aria-live="polite">
            {messages.data.messages.map((m) => (
              <li
                key={m.id}
                className={
                  'max-w-[85%] rounded-xl px-3 py-2 text-[13px] ' +
                  (m.authorKind === 'customer' ? 'ms-auto bg-tint-blue text-heading' : 'me-auto bg-inset text-heading')
                }
              >
                <p className="m-0 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-muted">
                  <span>{m.authorKind === 'staff' ? t('Service desk') : t('You')} · {m.authorName}</span>
                  {m.jobCode ? <span dir="ltr" className="font-mono">{m.jobCode}</span> : null}
                  {m.feedbackId ? <span>{t('About your review')}</span> : null}
                </p>
                <p className="m-0 whitespace-pre-wrap">{m.body}</p>
                {m.createdAt ? (
                  <p className="m-0 text-end font-mono text-[10.5px] text-muted" dir="ltr">{m.createdAt.slice(0, 16).replace('T', ' ')}</p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className={card}>
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            if (body.trim()) send.mutate()
          }}
        >
          <h2 className="m-0 text-sm font-semibold text-heading">{t('Write to the workshop')}</h2>
          {jobs.length > 0 ? (
            <label className="grid gap-1.5 text-sm text-muted">
              {t('About')}
              <Select value={about} onChange={(event) => setJobCardId(event.target.value)} aria-label={t('About')}>
                <option value="">{t('General question')}</option>
                {jobs.map((job) => (
                  <option key={job.id} value={job.id}>{`${job.vehicle} · ${job.code}`}</option>
                ))}
              </Select>
            </label>
          ) : null}
          <Textarea rows={3} value={body} onChange={(event) => setBody(event.target.value)} aria-label={t('Your message')} maxLength={2000} />
          {send.isError ? (
            <p role="alert" className="m-0 text-[13px] text-salis-orange">{writeErrorMessage(send.error, t('Your message could not be sent.'))}</p>
          ) : null}
          <div className={isMobile ? 'flex' : 'flex justify-end'}>
            <Button type="submit" className={isMobile ? 'w-full' : undefined} disabled={!body.trim() || send.isPending}>
              <Icon name="Send" size={15} />
              {t('Send message')}
            </Button>
          </div>
        </form>
      </Card>

      <NotTrackedNote>
        {t('Text messages, e-mails and push notifications sent to you are not listed here: nothing records a message delivered outside this conversation.')}
      </NotTrackedNote>
    </>,
  )
}
