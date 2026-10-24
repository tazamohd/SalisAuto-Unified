import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { segmentsApi } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Choosing who a campaign goes to, and what it says (V5-SEG → send wiring).
 *
 *  Two honest recipient options: leave them to the provider (what a send has
 *  always meant here), or name a saved segment. With a segment, the server
 *  resolves its consent-filtered audience for the campaign's channel at the
 *  moment of sending — a consent withdrawn a minute ago is already out, and
 *  no address ever passes through this client; the response reports counts.
 *  A legacy typed-rule segment cannot compute an audience and is not offered.
 *
 *  The message rides along because the live transport needs it: an SMS
 *  dispatch refuses without a body, and WhatsApp uses it as the campaign
 *  template's variable (empty falls back to the campaign name server-side).
 */
export function CampaignSendModal({
  campaignName,
  channel,
  open,
  sending,
  onClose,
  onSend,
}: {
  campaignName: string | null
  channel: string | null
  open: boolean
  sending: boolean
  onClose: () => void
  onSend: (options: { segmentId?: string; message?: string }) => void
}) {
  const { t } = usePreferences()
  const [segmentId, setSegmentId] = useState('')
  const [message, setMessage] = useState('')

  /* Each opening starts clean — a choice made for one campaign must not
   * silently carry over to the next. */
  useEffect(() => {
    if (open) {
      setSegmentId('')
      setMessage('')
    }
  }, [open])

  const segments = useQuery({
    queryKey: ['customer-segments'],
    queryFn: () => segmentsApi!.list(),
    enabled: open && segmentsApi !== null,
  })
  const computed = (segments.data?.rows ?? []).filter((s) => s.criteria !== null)

  /* An SMS dispatch to named recipients refuses without a body on the live
   *  transport, so don't offer a click that can only fail. */
  const needsMessage = channel === 'sms' && segmentId !== '' && message.trim() === ''

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Send campaign"
      icon="Send"
      description={t(
        'A segment audience is resolved when you send: only customers with marketing consent on this channel, with the consent checked at that moment.',
      )}
      footer={
        <>
          <Button variant="subtle" onClick={onClose} disabled={sending}>
            {t('Cancel')}
          </Button>
          <Button
            onClick={() => onSend({ segmentId: segmentId || undefined, message: message.trim() || undefined })}
            disabled={sending || needsMessage}
          >
            <Icon name="Send" size={14} />
            {sending ? t('Sending...') : t('Send now')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {campaignName ? <p className="m-0 text-[13px] font-semibold text-heading">{t(campaignName)}</p> : null}
        <label className="flex flex-col gap-1.5 text-[12.5px] font-medium text-muted">
          {t('Recipients')}
          <Select
            size="md"
            value={segmentId}
            onChange={(e) => setSegmentId(e.target.value)}
            aria-label={t('Recipients')}
          >
            <option value="">{t('Handled by the provider (no list sent from here)')}</option>
            {computed.map((s) => (
              <option key={s.id} value={s.id}>
                {t(s.name)}
              </option>
            ))}
          </Select>
        </label>
        {segments.isError ? (
          <p className="m-0 text-[12.5px] text-muted">{t("Couldn't load this")}</p>
        ) : computed.length === 0 && !segments.isLoading ? (
          <p className="m-0 text-[12.5px] text-muted">
            {t('No computed segments yet. A segment needs criteria before it can name an audience.')}
          </p>
        ) : null}
        <label className="flex flex-col gap-1.5 text-[12.5px] font-medium text-muted">
          {t('Message')}
          <Textarea
            value={message}
            maxLength={600}
            rows={3}
            onChange={(e) => setMessage(e.target.value)}
            aria-label={t('Message')}
          />
          <span className="text-[12px] font-normal">
            {t('An SMS needs this text. WhatsApp uses it as the template variable; left empty, the campaign name is used.')}
          </span>
        </label>
      </div>
    </Modal>
  )
}
