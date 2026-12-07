import type { ReactNode } from 'react'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Toggle } from '@/components/ui/Toggle'
import { EmptyState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import {
  customerNotificationPreferencesApi,
  type CustomerNotificationPreferences,
  type NotificationChannel,
  type NotificationEvent,
} from '@/data/repository'
import { LiveOnlyNotice, PortalLoadError, PortalPage, writeErrorMessage } from '../portal-live'

/* Client Portal â€” Notification preferences (MM-08).
 *
 * One switch per channel *and* event. The profile screen beside this has three
 * coarse switches for "may the workshop contact me at all", which cannot answer
 * "stop texting me about invoices, but tell me when my car is ready". This screen
 * is the per-event half of that, and the workshop's senders honour it: an
 * opted-out channel is never used for that event.
 *
 * **Marketing is not a preference here, it is a consent.** Its switches read
 * "Allow marketing", it defaults off, and turning one on is a recorded decision
 * rather than a stored setting â€” the server refuses to enable marketing through
 * the ordinary preference endpoint, and every grant and withdrawal is kept in an
 * append-only log. The line under each switch shows when the decision was made
 * and against which notice version, because under PDPL the evidence has to say
 * *which* wording was accepted.
 *
 * Nothing here is invented: the defaults shown are the ones the server sent
 * (`defaultEnabled` on every row), so "marketing starts off" is stated by the
 * server rather than re-derived here where it could drift from what a sender
 * actually does. The switches are also written out row by row rather than
 * mapped from a label table, because each one needs its own translated
 * accessible name and a computed one would leave screen readers with "toggle". */

type Row = { event: NotificationEvent; enabled: (channel: NotificationChannel) => boolean; toggle: (channel: NotificationChannel, next: boolean) => void }

export function ClientPortalNotificationPreferences() {
  const { t, language, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const client = useQueryClient()

  const queryKey = ['customer-app', 'notification-preferences']
  const preferences = useQuery<CustomerNotificationPreferences>({
    queryKey,
    queryFn: () => customerNotificationPreferencesApi!.read(),
    enabled: customerNotificationPreferencesApi !== null,
  })

  const [saved, setSaved] = useState(false)
  const [consentNote, setConsentNote] = useState(false)
  const [withdrawnNote, setWithdrawnNote] = useState(false)

  /* One switch, one write. Each toggle saves only its own channel Ã— event: a
   * grid that saved all eighteen at once would overwrite a preference the
   * customer changed in another tab, and would record a change for every switch
   * they never touched. */
  const savePreference = useMutation({
    mutationFn: (input: { channel: NotificationChannel; event: NotificationEvent; enabled: boolean }) =>
      customerNotificationPreferencesApi!.set(input.channel, input.event, input.enabled),
    onSuccess: (result) => {
      client.setQueryData<CustomerNotificationPreferences>(queryKey, (current) =>
        current
          ? {
              ...current,
              rows: current.rows.map((row) =>
                row.channel === result.channel && row.event === result.event
                  ? { ...row, enabled: result.enabled, updatedAt: result.updatedAt }
                  : row,
              ),
            }
          : current,
      )
      setConsentNote(false)
      setWithdrawnNote(false)
      setSaved(true)
    },
  })

  const decideConsent = useMutation({
    mutationFn: (input: { channel: NotificationChannel; granted: boolean }) =>
      customerNotificationPreferencesApi!.consent({
        ...input,
        locale: language === 'en' ? 'en' : 'ar',
      }),
    onSuccess: (decision) => {
      client.setQueryData<CustomerNotificationPreferences>(queryKey, (current) =>
        current
          ? {
              ...current,
              consent: current.consent.map((row) =>
                row.channel === decision.channel ? { ...row, ...decision } : row,
              ),
              rows: current.rows.map((row) =>
                row.channel === decision.channel && row.event === 'marketing'
                  ? { ...row, enabled: decision.granted, updatedAt: decision.decidedAt }
                  : row,
              ),
            }
          : current,
      )
      setSaved(false)
      setConsentNote(decision.granted)
      setWithdrawnNote(!decision.granted)
    },
  })

  const title = t('Notification Preferences')
  const subtitle = t('Choose what the workshop may contact you about, and how.')

  if (customerNotificationPreferencesApi === null) {
    return (
      <PortalPage icon="Bell" title={title} subtitle={subtitle}>
        <LiveOnlyNotice endpoint="customer-app/notification-preferences" />
      </PortalPage>
    )
  }

  if (preferences.isError) {
    return (
      <PortalPage icon="Bell" title={title} subtitle={subtitle}>
        <PortalLoadError error={preferences.error} onRetry={() => void preferences.refetch()} />
      </PortalPage>
    )
  }

  if (preferences.isLoading || !preferences.data) {
    return (
      <PortalPage icon="Bell" title={title} subtitle={subtitle}>
        <Loading />
      </PortalPage>
    )
  }

  const data = preferences.data

  /* No customer record means every switch would save to nowhere, so say that
   * rather than showing a full grid of switches that do nothing. */
  if (!data.linked) {
    return (
      <PortalPage icon="Bell" title={title} subtitle={subtitle}>
        <Card className="p-6">
          <EmptyState
            icon="UserMinus"
            title={t('This account is not linked to a customer record')}
            description={t(
              'The workshop links your portal account to your customer record when it gives you access. Until then there is nothing of yours to show.',
            )}
          />
        </Card>
      </PortalPage>
    )
  }

  const enabledFor = (event: NotificationEvent, channel: NotificationChannel) =>
    data.rows.find((row) => row.event === event && row.channel === channel)?.enabled ?? false
  const consentFor = (channel: NotificationChannel) => data.consent.find((row) => row.channel === channel)
  const busy = savePreference.isPending || decideConsent.isPending

  const turn = (event: NotificationEvent) => (channel: NotificationChannel, next: boolean) =>
    savePreference.mutate({ channel, event, enabled: next })

  const rows: Record<'service' | 'estimate' | 'invoice' | 'appointment' | 'message', Row> = {
    service: { event: 'service', enabled: (channel) => enabledFor('service', channel), toggle: turn('service') },
    estimate: { event: 'estimate', enabled: (channel) => enabledFor('estimate', channel), toggle: turn('estimate') },
    invoice: { event: 'invoice', enabled: (channel) => enabledFor('invoice', channel), toggle: turn('invoice') },
    appointment: {
      event: 'appointment',
      enabled: (channel) => enabledFor('appointment', channel),
      toggle: turn('appointment'),
    },
    message: { event: 'message', enabled: (channel) => enabledFor('message', channel), toggle: turn('message') },
  }

  /** One switch in the grid. The accessible name is passed in already
   *  translated from the cell, which is where the literal string lives. */
  const cell = (row: Row, channel: NotificationChannel, label: string) => (
    <td key={channel} className="px-3 py-2 text-center">
      <span className="flex justify-center">
        <Toggle
          on={row.enabled(channel)}
          onToggle={() => row.toggle(channel, !row.enabled(channel))}
          label={label}
          disabled={busy}
        />
      </span>
    </td>
  )

  /* The phone composition of the same switches: a 4-column grid of toggles
   * does not fit 390 px, so each kind of message is its own card and its
   * three channels are labelled rows, every switch a full-width row a thumb
   * can hit. Same rows, same labels, same writes as the table. */
  const phoneEvents: Array<{ row: Row; title: string; labels: Record<NotificationChannel, string> }> = [
    { row: rows.service, title: t('Service updates'), labels: { sms: t('Service updates by SMS'), email: t('Service updates by email'), whatsapp: t('Service updates by WhatsApp') } },
    { row: rows.estimate, title: t('Estimates'), labels: { sms: t('Estimates by SMS'), email: t('Estimates by email'), whatsapp: t('Estimates by WhatsApp') } },
    { row: rows.invoice, title: t('Invoices'), labels: { sms: t('Invoices by SMS'), email: t('Invoices by email'), whatsapp: t('Invoices by WhatsApp') } },
    { row: rows.appointment, title: t('Appointments'), labels: { sms: t('Appointments by SMS'), email: t('Appointments by email'), whatsapp: t('Appointments by WhatsApp') } },
    { row: rows.message, title: t('Messages'), labels: { sms: t('Messages by SMS'), email: t('Messages by email'), whatsapp: t('Messages by WhatsApp') } },
  ]
  const channelNames: Array<[NotificationChannel, string]> = [
    ['sms', t('SMS')],
    ['email', t('Email')],
    ['whatsapp', t('WhatsApp')],
  ]
  const phoneSwitches = (
    <ul className="m-0 grid list-none gap-3 p-0">
      {phoneEvents.map(({ row, title: eventTitle, labels }) => (
        <li key={row.event} className="rounded-lg border border-border p-3">
          <p className="m-0 mb-1 text-sm font-semibold text-heading">{eventTitle}</p>
          {channelNames.map(([channel, name]) => (
            <div key={channel} className="flex min-h-11 items-center justify-between gap-3 border-t border-border/40 first-of-type:border-t-0">
              <span className="text-sm text-body">{name}</span>
              <Toggle
                on={row.enabled(channel)}
                onToggle={() => row.toggle(channel, !row.enabled(channel))}
                label={labels[channel]}
                disabled={busy}
              />
            </div>
          ))}
        </li>
      ))}
    </ul>
  )

  const decidedLine = (channel: NotificationChannel): ReactNode => {
    const consent = consentFor(channel)
    if (!consent?.decidedAt) return <>{t('No decision recorded yet.')}</>
    return (
      <>
        {new Date(consent.decidedAt).toLocaleDateString(language === 'en' ? 'en' : 'ar')} · {consent.policyVersion}
      </>
    )
  }

  return (
    <PortalPage icon="Bell" title={title} subtitle={subtitle}>
      <div className={isMobile ? 'grid grid-cols-1 gap-4' : 'grid grid-cols-1 gap-6'}>
        <Card className={isMobile ? 'p-4' : 'p-6'}>
          <div className="mb-1 flex items-center gap-2">
            <span className="flex rounded-lg bg-tint-blue p-1.5 text-salis-blue" aria-hidden>
              <Icon name="SlidersHorizontal" size={16} />
            </span>
            <h2 className="text-sm font-semibold text-heading">{t('Contact preferences')}</h2>
          </div>
          <p className="mb-4 mt-0 text-[13px] text-muted">
            {t(
              'Turning a switch off means the workshop will not use that channel for that kind of message.',
            )}
          </p>

          {isMobile ? phoneSwitches : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <caption className="sr-only">{t('Contact preferences')}</caption>
              <thead>
                <tr className="border-b border-border/60">
                  <th scope="col" className="px-3 py-2 text-start text-[13px] font-medium text-muted">
                    {t('Channel')}
                  </th>
                  <th scope="col" className="px-3 py-2 text-center text-[13px] font-medium text-muted">
                    {t('SMS')}
                  </th>
                  <th scope="col" className="px-3 py-2 text-center text-[13px] font-medium text-muted">
                    {t('Email')}
                  </th>
                  <th scope="col" className="px-3 py-2 text-center text-[13px] font-medium text-muted">
                    {t('WhatsApp')}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-border/40">
                  <th scope="row" className="px-3 py-2 text-start font-normal text-heading">
                    {t('Service updates')}
                  </th>
                  {cell(rows.service, 'sms', t('Service updates by SMS'))}
                  {cell(rows.service, 'email', t('Service updates by email'))}
                  {cell(rows.service, 'whatsapp', t('Service updates by WhatsApp'))}
                </tr>
                <tr className="border-b border-border/40">
                  <th scope="row" className="px-3 py-2 text-start font-normal text-heading">
                    {t('Estimates')}
                  </th>
                  {cell(rows.estimate, 'sms', t('Estimates by SMS'))}
                  {cell(rows.estimate, 'email', t('Estimates by email'))}
                  {cell(rows.estimate, 'whatsapp', t('Estimates by WhatsApp'))}
                </tr>
                <tr className="border-b border-border/40">
                  <th scope="row" className="px-3 py-2 text-start font-normal text-heading">
                    {t('Invoices')}
                  </th>
                  {cell(rows.invoice, 'sms', t('Invoices by SMS'))}
                  {cell(rows.invoice, 'email', t('Invoices by email'))}
                  {cell(rows.invoice, 'whatsapp', t('Invoices by WhatsApp'))}
                </tr>
                <tr className="border-b border-border/40">
                  <th scope="row" className="px-3 py-2 text-start font-normal text-heading">
                    {t('Appointments')}
                  </th>
                  {cell(rows.appointment, 'sms', t('Appointments by SMS'))}
                  {cell(rows.appointment, 'email', t('Appointments by email'))}
                  {cell(rows.appointment, 'whatsapp', t('Appointments by WhatsApp'))}
                </tr>
                <tr>
                  <th scope="row" className="px-3 py-2 text-start font-normal text-heading">
                    {t('Messages')}
                  </th>
                  {cell(rows.message, 'sms', t('Messages by SMS'))}
                  {cell(rows.message, 'email', t('Messages by email'))}
                  {cell(rows.message, 'whatsapp', t('Messages by WhatsApp'))}
                </tr>
              </tbody>
            </table>
          </div>
          )}
        </Card>

        <Card className={isMobile ? 'p-4' : 'p-6'}>
          <div className="mb-1 flex items-center gap-2">
            <span className="flex rounded-lg bg-tint-orange p-1.5 text-salis-orange" aria-hidden>
              <Icon name="Megaphone" size={16} />
            </span>
            <h2 className="text-sm font-semibold text-heading">{t('Marketing')}</h2>
          </div>
          <p className="mb-4 mt-0 text-[13px] text-muted">
            {t(
              'Marketing contact needs your consent, so it stays off until you allow it here. Allowing it is recorded with the date and the notice it was given against, and you can withdraw it at any time.',
            )}
          </p>

          <div className="grid gap-3">
            <div className="flex items-center justify-between gap-3 border-b border-border/40 pb-3">
              <div className="min-w-0">
                <p className="m-0 text-sm text-heading">
                  {t('Allow marketing')} · {t('SMS')}
                </p>
                <p className="m-0 text-[13px] text-muted">{decidedLine('sms')}</p>
              </div>
              <Toggle
                on={consentFor('sms')?.granted ?? false}
                onToggle={() =>
                  decideConsent.mutate({ channel: 'sms', granted: !(consentFor('sms')?.granted ?? false) })
                }
                label={t('Allow marketing by SMS')}
                disabled={busy}
              />
            </div>

            <div className="flex items-center justify-between gap-3 border-b border-border/40 pb-3">
              <div className="min-w-0">
                <p className="m-0 text-sm text-heading">
                  {t('Allow marketing')} · {t('Email')}
                </p>
                <p className="m-0 text-[13px] text-muted">{decidedLine('email')}</p>
              </div>
              <Toggle
                on={consentFor('email')?.granted ?? false}
                onToggle={() =>
                  decideConsent.mutate({ channel: 'email', granted: !(consentFor('email')?.granted ?? false) })
                }
                label={t('Allow marketing by email')}
                disabled={busy}
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="m-0 text-sm text-heading">
                  {t('Allow marketing')} · {t('WhatsApp')}
                </p>
                <p className="m-0 text-[13px] text-muted">{decidedLine('whatsapp')}</p>
              </div>
              <Toggle
                on={consentFor('whatsapp')?.granted ?? false}
                onToggle={() =>
                  decideConsent.mutate({ channel: 'whatsapp', granted: !(consentFor('whatsapp')?.granted ?? false) })
                }
                label={t('Allow marketing by WhatsApp')}
                disabled={busy}
              />
            </div>
          </div>

          {savePreference.isError && !savePreference.isPending ? (
            <p role="alert" className="mb-0 mt-4 text-[13px] text-salis-orange">
              {writeErrorMessage(savePreference.error, t('Your changes could not be saved.'), t, rtl)}
            </p>
          ) : null}
          {decideConsent.isError && !decideConsent.isPending ? (
            <p role="alert" className="mb-0 mt-4 text-[13px] text-salis-orange">
              {writeErrorMessage(decideConsent.error, t('Your changes could not be saved.'), t, rtl)}
            </p>
          ) : null}
          {consentNote && !busy ? (
            <p role="status" className="mb-0 mt-4 text-[13px] text-salis-blue">
              {t('Your marketing consent was recorded.')}
            </p>
          ) : null}
          {withdrawnNote && !busy ? (
            <p role="status" className="mb-0 mt-4 text-[13px] text-salis-blue">
              {t('Your marketing consent was withdrawn.')}
            </p>
          ) : null}
          {saved && !busy && !savePreference.isError ? (
            <p role="status" className="mb-0 mt-4 text-[13px] text-salis-blue">
              {t('Your preferences were saved.')}
            </p>
          ) : null}
        </Card>
      </div>
    </PortalPage>
  )
}
