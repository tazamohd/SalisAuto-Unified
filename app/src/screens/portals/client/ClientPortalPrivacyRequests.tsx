import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { EmptyState, Loading } from '@/components/ui/States'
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
 * **Erasure is described as what it actually is.** The copy says, before the
 * request is sent, that invoices and the accounting records the law requires are
 * kept — because a screen that implied everything disappears would be making a
 * promise the server deliberately does not keep.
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
  erasure: 'Erase what you hold about me',
}

const QUERY_KEY = ['customer-app', 'privacy-requests'] as const

export function ClientPortalPrivacyRequests() {
  const { t, language } = usePreferences()
  const client = useQueryClient()

  const [type, setType] = useState<DataSubjectRequestType>('access')
  const [detail, setDetail] = useState('')
  const [sent, setSent] = useState(false)

  const requests = useQuery<DataSubjectRequestsView>({
    queryKey: QUERY_KEY,
    queryFn: () => customerPrivacyRequestsApi!.read(),
    enabled: customerPrivacyRequestsApi !== null,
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

  return (
    <PortalPage icon="ShieldCheck" title={title} subtitle={subtitle}>
      <div className="grid grid-cols-1 gap-6">
        {/* ─────────────────────────────────────────────────── make a request */}
        <Card className="rounded-2xl p-6 shadow-sm">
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
              <span className="text-[11px] font-medium text-muted">{t('What you are asking for')}</span>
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
                <option value="erasure">{t(TYPE_LABEL.erasure)}</option>
              </Select>
            </label>

            {/* What erasure really does, said before the request is sent. */}
            {type === 'erasure' ? (
              <div className="flex items-start gap-3 rounded-lg border border-border bg-inset px-4 py-3 text-[13px]">
                <span className="flex flex-shrink-0 rounded-lg bg-tint-orange p-2 text-salis-orange" aria-hidden>
                  <Icon name="Info" size={16} />
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-heading">{t('What an erasure can and cannot remove')}</p>
                  <p className="mt-0.5 text-muted">
                    {t(
                      'Your name, telephone number, email address and any notes about you are removed from the workshop’s records. Invoices and the accounting records the workshop is required by law to keep are not deleted, and your name stays on an invoice already issued to you.',
                    )}
                  </p>
                </div>
              </div>
            ) : null}

            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-muted">{t('In your own words')}</span>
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

            <div className="flex flex-wrap items-center gap-3">
              <Button size="md" onClick={() => submit.mutate()} disabled={!canSend}>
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
                {writeErrorMessage(submit.error, t('Your request could not be sent.'))}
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
        <Card className="rounded-2xl p-6 shadow-sm">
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
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </PortalPage>
  )
}
