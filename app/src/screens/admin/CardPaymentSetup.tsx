import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { ErrorState, Loading } from '@/components/ui/States'
import { Toggle } from '@/components/ui/Toggle'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { API_URL, integrationCenterApi, RepositoryError, type CardPaymentsSetupView } from '@/data/repository'

/** Card payment for this workshop, on its own Moyasar account. The server says
 *  who may change it, whether it is offered and why not; this shows that and
 *  computes none of it. */

export const CARD_SETUP_KEY = ['integration-center', 'card-payments'] as const

export function useCardSetup() {
  return useQuery({
    queryKey: CARD_SETUP_KEY,
    queryFn: () => integrationCenterApi!.cardPayments(),
    enabled: integrationCenterApi !== null,
  })
}

/** The address Moyasar must call: this API's public origin plus the path. */
export function webhookAddress(path: string): string {
  return new URL(API_URL.replace(/\/api\/v1\/?$/, '') + path, window.location.origin).href
}

export function CardPaymentSetup({ setup }: { setup: ReturnType<typeof useCardSetup> }) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [copied, setCopied] = useState(false)

  const change = useMutation({
    mutationFn: (enabled: boolean) => integrationCenterApi!.setCardPayments(enabled),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['integration-center'] }),
    onError: (error: unknown) => {
      const message =
        error instanceof RepositoryError ? (rtl ? error.messages?.ar : error.messages?.en) ?? error.message : null
      toast.show({ title: t('Not done'), description: message ?? t('The action could not be completed.'), error: true })
    },
  })

  if (setup.isLoading) return <Loading label={t('Reading the card payment settings…')} />
  if (setup.isError || !setup.data) {
    return (
      <ErrorState title={t('Could not read the card payment settings')} onRetry={() => void setup.refetch()} />
    )
  }

  const data: CardPaymentsSetupView = setup.data
  /* The switch can go on only when nothing but the switch itself is missing. */
  const blockedBy = data.blockers.filter((blocker) => blocker.code !== 'switched_off')
  const address = webhookAddress(data.webhookPath)
  const note = (icon: string, text: string, warning = false) => (
    <p className="m-0 flex items-start gap-1.5 text-xs text-muted">
      <Icon
        name={icon}
        size={12}
        className={warning ? 'mt-0.5 flex-shrink-0 text-salis-orange-ink' : 'mt-0.5 flex-shrink-0 text-salis-blue'}
        aria-hidden
      />
      <span>{text}</span>
    </p>
  )

  return (
    <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
      <p role="status" className="m-0 text-sm font-semibold text-heading">
        {data.offered ? t('Customers can pay by card') : t('Card payment is not offered')}
      </p>
      {data.blockers.map((blocker) => (
        <div key={blocker.code}>{note('TriangleAlert', rtl ? blocker.message.ar : blocker.message.en, true)}</div>
      ))}
      {data.mock ? note('FlaskConical', t('Test payment. No card is charged.')) : null}
      {!data.mock && data.testMode ? note('FlaskConical', t('Test keys: no real card can be charged.')) : null}

      {!data.canManage ? (
        note('Info', t('Only the workshop owner can change card payment settings.'))
      ) : (
        <>
          <span className="flex items-center gap-2 text-xs text-body">
            <Toggle
              on={data.enabled}
              onToggle={() => change.mutate(!data.enabled)}
              label={t('Turn card payment on or off')}
              disabled={change.isPending || (!data.enabled && blockedBy.length > 0)}
            />
            {t('Card payment')}
          </span>
          {note(
            'Info',
            t(
              'Turning it off stops new payments only. Payments already started, and refunds of money already taken, keep working.',
            ),
          )}

          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-heading">{t('Webhook address to add in Moyasar')}</span>
            <span dir="ltr" translate="no" className="break-all font-mono text-xs text-body">
              {address}
            </span>
            <div>
              <Button
                variant="outline"
                onClick={() => void navigator.clipboard.writeText(address).then(() => setCopied(true))}
              >
                <Icon name="Copy" size={14} aria-hidden />
                {copied ? t('Copied') : t('Copy address')}
              </Button>
            </div>
          </div>
          {note(
            'Info',
            t(
              'Save the three keys here first. Then add this address in your Moyasar dashboard with the same webhook secret, for the events payment_paid, payment_failed and payment_captured.',
            ),
          )}
          {data.verificationCode ? (
            <p role="status" className="m-0 flex flex-wrap items-center gap-2 text-sm text-heading">
              {t('Moyasar verification code')}
              <span dir="ltr" translate="no" className="font-mono font-semibold">
                {data.verificationCode}
              </span>
            </p>
          ) : (
            <>
              {note(
                'Info',
                t('If Moyasar asks you to verify the webhook, choose Verify Webhook there, then show the code here.'),
              )}
              <div>
                <Button variant="ghost" onClick={() => void setup.refetch()}>
                  <Icon name="RefreshCw" size={14} aria-hidden />
                  {t('Show the verification code')}
                </Button>
              </div>
            </>
          )}
          {data.webhookReceivedAt ? (
            <p className="m-0 text-xs text-muted">
              {t('Last message from Moyasar')}:{' '}
              <span dir="ltr" translate="no">
                {data.webhookReceivedAt.slice(0, 16).replace('T', ' ')}
              </span>
            </p>
          ) : null}
          {note(
            'Info',
            t(
              'In your Moyasar account, add this server’s IP address to Allowed IPs, and turn on mada, Visa and Mastercard only. The return page for payers is set for you.',
            ),
          )}
          {note(
            'Info',
            t(
              'You can always replace the keys of the same account. While payments are open or a refund is unfinished, you cannot remove the keys or move to another account.',
            ),
          )}
          {note(
            'Info',
            t('After a move to another account, refund earlier payments from the old account’s Moyasar dashboard.'),
          )}
        </>
      )}
    </div>
  )
}
