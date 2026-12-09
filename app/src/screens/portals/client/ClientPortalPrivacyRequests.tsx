import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { EmptyState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import {
  customerPrivacyRequestsApi,
  type DataSubjectRequestStatus,
  type DataSubjectRequestType,
  type DataSubjectRequestsView,
} from '@/data/repository'
import { LiveOnlyNotice, PortalLoadError, PortalPage, writeErrorMessage } from '../portal-live'

/* Client Portal — Privacy requests (OC-03 · N50).
 *
 * The data subject's own half of the PDPL work: ask to see what the workshop
 * holds about you, ask for it to be corrected, or ask for it to be erased — and
 * then watch what happened to the ask.
 *
 * **The request is about the person signed in, and there is no field here that
 * says otherwise.** The server takes the subject from the session, so this
 * screen cannot — and does not try to — name someone else.
 *
 * **Nothing here promises a deadline the product does not know.** A due date is
 * shown only when the workshop has configured a response period; until then the
 * screen says the workshop has not set one rather than inventing a date, and it
 * says in both languages that the period is the workshop's own figure.
 *
 * **Erasure is not offered here, and the screen says where it goes.** V5-04
 * owns erasure and gates it behind an identity check the portal cannot perform,
 * so this screen points the person at the workshop rather than filing an
 * access request and calling it an erasure. It also says plainly that invoices
 * and the accounting records the law requires are kept, because a screen that
 * implied everything disappears would make a promise the server does not.
 */

const STATUS_LABEL: Record<DataSubjectRequestStatus, string> = {
  received: 'Received',
  verifying: 'Checking it is you',
  in_progress: 'Being worked on',
  completed: 'Done',
  refused: 'Declined',
  withdrawn: 'Withdrawn',
}

const STATUS_NOTE: Record<DataSubjectRequestStatus, string> = {
  received: 'The workshop has your request and has not started on it yet.',
  verifying: 'The workshop is making sure the request came from you.',
  in_progress: 'The workshop is carrying out your request.',
  completed: 'The workshop has finished and recorded what was done.',
  refused: 'The workshop declined the request and recorded why.',
  withdrawn: 'This request was withdrawn.',
}

const TYPE_LABEL: Record<DataSubjectRequestType, string> = {
  access: 'See what you hold about me',
  correction: 'Correct something you hold about me',
}

const QUERY_KEY = ['customer-app', 'privacy-requests'] as const

/** The states a request can still be withdrawn from, mirroring
 *  `DATA_SUBJECT_REQUEST_STATUS_TRANSITIONS`. The server refuses anything else,
 *  so this decides what is offered and never what is allowed. */
const LIVE_STATUSES: readonly DataSubjectRequestStatus[] = ['received', 'verifying', 'in_progress']

export function ClientPortalPrivacyRequests() {
  const { t, language, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const client = useQueryClient()

  const [type, setType] = useState<DataSubjectRequestType>('access')
  const [detail, setDetail] = useState('')
  const [sent, setSent] = useState(false)

  const requests = useQuery<DataSubjectRequestsView>({
    queryKey: QUERY_KEY,
    queryFn: () => customerPrivacyRequestsApi!.read(),
    enabled: customerPrivacyRequestsApi !== null,
  })

  const withdraw = useMutation({
    mutationFn: (id: string) => customerPrivacyRequestsApi!.withdraw(id),
    onSuccess: () => void client.invalidateQueries({ queryKey: QUERY_KEY }),
  })

  const submit = useMutation({
    mutationFn: () => customerPrivacyRequestsApi!.submit({ type, detail: detail.trim() }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: QUERY_KEY })
      setDetail('')
      setSent(true)
    },
  })

  const title = t('Privacy Requests')
  const subtitle = t('Ask to see, correct or erase the data the workshop holds about you.')

  if (customerPrivacyRequestsApi === null) {
    return (
      <PortalPage icon="ShieldCheck" title={title} subtitle={subtitle}>
        <LiveOnlyNotice endpoint="customer-app/privacy-requests" />
      </PortalPage>
    )
  }

  if (requests.isError) {
    return (
      <PortalPage icon="ShieldCheck" title={title} subtitle={subtitle}>
        <PortalLoadError error={requests.error} onRetry={() => void requests.refetch()} />
      </PortalPage>
    )
  }

  if (requests.isLoading || !requests.data) {
    return (
      <PortalPage icon="ShieldCheck" title={title} subtitle={subtitle}>
        <Loading />
      </PortalPage>
    )
  }

  const data = requests.data
  const dateOf = (value: string) => new Date(value).toLocaleDateString(language === 'en' ? 'en' : 'ar')
  const canSend = detail.trim().length > 0 && !submit.isPending
  const erasureNote = t(
    'An erasure is handled separately, because the workshop has to establish that the request came from you before it removes anything. Ask the workshop directly — by phone, by email or in person — and they will record it and come back to you. Invoices and the accounting records the law requires them to keep are not deleted.',
  )
  const pad = isMobile ? 'p-4' : 'p-6'

  return (
    <PortalPage icon="ShieldCheck" title={title} subtitle={subtitle}>
      <div className={isMobile ? 'grid grid-cols-1 gap-4' : 'grid grid-cols-1 gap-6'}>
        {/* ─────────────────────────────────────────────────── make a request */}
        <Card className={pad}>
          <div className="mb-1 flex items-center gap-2">
            <span className="flex rounded-lg bg-tint-blue p-1.5 text-salis-blue" aria-hidden>
              <Icon name="FilePlus" size={16} />
            </span>
            <h2 className="text-sm font-semibold text-heading">{t('Make a request')}</h2>
          </div>
          <p className="mb-4 mt-0 text-[13px] text-muted">
            {t(
              'The request is about you and the workshop takes your identity from this account, so there is nothing to fill in about who you are.',
            )}
          </p>

          <div className="grid gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-muted">{t('What you are asking for')}</span>
              <Select
                value={type}
                onChange={(e) => {
                  setType(e.target.value as DataSubjectRequestType)
                  setSent(false)
                }}
                aria-label={t('What you are asking for')}
              >
                <option value="access">{t(TYPE_LABEL.access)}</option>
                <option value="correction">{t(TYPE_LABEL.correction)}</option>
              </Select>
            </label>

            {/* Erasure is not one of the options, so the screen says where it
                goes rather than leaving the person to wonder why. Filing it as
                an access request would be worse than not offering it. */}
            {isMobile ? (
              /* On a phone the paragraph would push the form below the fold,
               * so it folds into a disclosure the person opens if erasure is
               * what they came for. Same words, same place. */
              <details className="rounded-lg border border-border bg-inset px-4 py-3 text-[13px]">
                <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-heading">
                  <Icon name="Info" size={16} className="flex-shrink-0 text-salis-blue" />
                  {t('Asking to be erased')}
                </summary>
                <p className="mb-0 mt-1 text-muted">{erasureNote}</p>
              </details>
            ) : (
              <div className="flex items-start gap-3 rounded-lg border border-border bg-inset px-4 py-3 text-[13px]">
                <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2 text-salis-blue" aria-hidden>
                  <Icon name="Info" size={16} />
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-heading">{t('Asking to be erased')}</p>
                  <p className="mt-0.5 text-muted">{erasureNote}</p>
                </div>
              </div>
            )}

            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-muted">{t('In your own words')}</span>
              <Textarea
                value={detail}
                onChange={(e) => {
                  setDetail(e.target.value)
                  setSent(false)
                }}
                rows={4}
                maxLength={2000}
                aria-label={t('Describe your request in your own words')}
                placeholder={t('For example: please correct the spelling of my name on my invoices.')}
              />
            </label>

            <div className={isMobile ? 'flex flex-col items-stretch gap-2' : 'flex flex-wrap items-center gap-3'}>
              <Button size="md" className={isMobile ? 'w-full' : undefined} onClick={() => submit.mutate()} disabled={!canSend}>
                {submit.isPending ? t('Sending...') : t('Send Request')}
              </Button>
              <span className="text-[13px] text-muted">
                {data.responseDays === null
                  ? t('The workshop has not published a response time.')
                  : `${t('The workshop aims to answer within')} ${data.responseDays} ${t('days')}`}
              </span>
            </div>

            {submit.isError && !submit.isPending ? (
              <p role="alert" className="mb-0 mt-1 text-[13px] text-salis-orange">
                {writeErrorMessage(submit.error, t('Your request could not be sent.'), t, rtl)}
              </p>
            ) : null}
            {sent && !submit.isPending && !submit.isError ? (
              <p role="status" className="mb-0 mt-1 text-[13px] text-salis-blue">
                {t('Your request was received. You can follow it below.')}
              </p>
            ) : null}
          </div>
        </Card>

        {/* ──────────────────────────────────────────────── follow a request */}
        <Card className={pad}>
          <div className="mb-1 flex items-center gap-2">
            <span className="flex rounded-lg bg-tint-blue p-1.5 text-salis-blue" aria-hidden>
              <Icon name="ListChecks" size={16} />
            </span>
            <h2 className="text-sm font-semibold text-heading">{t('Your requests')}</h2>
          </div>

          {data.rows.length === 0 ? (
            <EmptyState
              icon="ShieldCheck"
              title={t('You have not made a request yet')}
              description={t('Anything you ask for above appears here, with where the workshop has got to.')}
            />
          ) : (
            <ul className="mt-3 flex flex-col gap-3">
              {data.rows.map((row) => (
                <li key={row._id} className="border-b border-border/40 pb-3 last:border-b-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="m-0 text-sm font-medium text-heading">{t(TYPE_LABEL[row.type])}</p>
                    <p className="m-0 text-[13px] text-salis-blue">{t(STATUS_LABEL[row.status])}</p>
                  </div>
                  <p className="m-0 mt-0.5 text-[13px] text-muted">{t(STATUS_NOTE[row.status])}</p>
                  <p className="m-0 mt-1 text-[13px] text-muted">
                    {t('Asked on')} {dateOf(row.receivedAt)}
                    {row.dueOn === null
                      ? ` · ${t('no response date set')}`
                      : ` · ${t('answer due')} ${dateOf(row.dueOn)}`}
                  </p>
                  {row.detail ? (
                    <p className="m-0 mt-1 text-[13px] text-body">{row.detail}</p>
                  ) : null}
                  {row.outcomeNote ? (
                    <p className="m-0 mt-1 text-[13px] text-body">
                      <span className="text-muted">{t('What the workshop did')}: </span>
                      {row.outcomeNote}
                    </p>
                  ) : null}
                  {/* The lifecycle has always allowed a withdrawal from every
                      live state; until now nothing offered it, so a person who
                      changed their mind had no way to say so. */}
                  {LIVE_STATUSES.includes(row.status) ? (
                    <Button
                      size={isMobile ? 'md' : 'sm'}
                      variant="subtle"
                      className={isMobile ? 'mt-2 w-full' : 'mt-2'}
                      disabled={withdraw.isPending}
                      onClick={() => withdraw.mutate(row._id)}
                      aria-label={`${t('Withdraw this request')}: ${t(TYPE_LABEL[row.type])}`}
                    >
                      {t('Withdraw this request')}
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </PortalPage>
  )
}
