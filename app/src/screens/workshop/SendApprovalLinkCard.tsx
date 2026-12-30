import { useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { approvalLinks, type ApprovalLinkIssued } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { transitionFailureMessage } from './api'
import {
  DRAFT_STATE_TEXT,
  LINK_CHANNEL_LABEL,
  LinkDestination,
  MessagesNotConnected,
  draftStateAfter,
  useLinkChannels,
  type LinkChannel,
} from './approval-link-channels'
import { APPROVAL_LINK_OUTCOME_TEXT, CODE_UNAVAILABLE_TEXT, approvalLinkDeliveryKind } from './approval-link-delivery'

/** Staff-only remote link dispatch (`estimates:e`), shown alongside the
 *  in-person OTP flow. The customer still opens the link, requests and enters
 *  the one-time code on their own device, and provides their signature; this
 *  card never displays or bypasses any OTP and does not change the repair-stage
 *  gate. */
export function SendApprovalLinkCard({
  targetId,
  loadingEstimate,
  draft = false,
  customerPhone,
  onIssued,
}: {
  targetId?: string
  loadingEstimate: boolean
  /** The estimate is still a draft; creating the link marks it sent. */
  draft?: boolean
  /** The number the message goes to. Only its last four digits are shown. */
  customerPhone?: string | null
  onIssued?: () => void
}) {
  const { t } = usePreferences()
  const { offered, channel, setChannel } = useLinkChannels(approvalLinks !== null)
  const connected = offered.length > 0
  const [sending, setSending] = useState(false)
  const [issued, setIssued] = useState<ApprovalLinkIssued | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copyStatus, setCopyStatus] = useState<'copied' | 'fallback' | null>(null)
  const linkInputRef = useRef<HTMLInputElement>(null)

  /** `via`: the picker's channel for a first send, the failed attempt's own
   *  channel for Try again (FIX-011), `null` to create the link and send
   *  nothing. Answers the link, or null when it was refused. */
  async function sendLink(via: LinkChannel | null = channel): Promise<ApprovalLinkIssued | null> {
    if (!approvalLinks || !targetId) return null
    setSending(true)
    setError(null)
    setCopyStatus(null)
    try {
      const result = await approvalLinks.issue(targetId, via ? { channel: via } : undefined)
      setIssued(result)
      onIssued?.()
      return result
    } catch (cause) {
      const state = draft ? draftStateAfter(cause) : null
      /* An unanswered request may have gone through, so it is not reported
       * as "nothing was saved". */
      const reason =
        state === 'unknown'
          ? `${t('Could not send the approval link')}.`
          : transitionFailureMessage(cause, t('Could not send the approval link'))
      setError(state ? `${reason} ${t(DRAFT_STATE_TEXT[state])}` : reason)
      return null
    } finally {
      setSending(false)
    }
  }

  async function copyLink(url: string) {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard_unavailable')
      await navigator.clipboard.writeText(url)
      setCopyStatus('copied')
    } catch {
      linkInputRef.current?.focus()
      linkInputRef.current?.select()
      setCopyStatus('fallback')
    }
  }

  async function createAndCopy() {
    const result = await sendLink(null)
    if (result) await copyLink(result.url)
  }

  const deliveryKind = issued?.delivery ? approvalLinkDeliveryKind(issued.delivery.outcome) : null
  const deliveryAccepted = deliveryKind === 'sent'
  /** The channel a failed send went out on, when a second attempt may work. */
  const retryChannel = issued?.delivery && deliveryKind === 'retry' ? issued.delivery.channel : null

  return (
    <Card className="p-4">
      <p className="mb-1 font-display text-[13.5px] font-bold text-heading">
        {t('Send approval link')}
      </p>
      <p className="text-xs leading-relaxed text-muted">
        {t('Send a secure link so the customer can review, verify by one-time code on their own device, and sign.')}
      </p>

      {approvalLinks ? (
        <div className="mt-3 flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-2.5">
            {offered.length > 1 ? (
              <label className="flex min-w-[120px] flex-1 flex-col gap-1 text-xs font-semibold text-heading">
                {t('Send by')}
                <Select
                  size="sm"
                  value={channel}
                  onChange={(e) => setChannel(e.target.value === 'whatsapp' ? 'whatsapp' : 'sms')}
                  disabled={sending}
                >
                  {offered.map((option) => (
                    <option key={option} value={option}>{t(LINK_CHANNEL_LABEL[option])}</option>
                  ))}
                </Select>
              </label>
            ) : null}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void (connected ? sendLink() : createAndCopy())}
              loading={sending}
              disabled={!targetId || loadingEstimate}
            >
              <Icon name={connected ? 'Send' : 'Copy'} size={14} />
              {connected ? t('Send approval link') : t('Copy link')}
            </Button>
          </div>
          {connected ? <LinkDestination channel={channel} phone={customerPhone} /> : <MessagesNotConnected />}

          {error ? (
            <p role="alert" className="m-0 text-xs text-salis-orange-ink">
              {error}
            </p>
          ) : null}

          {issued ? (
            <div
              className={
                'flex flex-col gap-2 rounded-lg border p-3 ' +
                (issued.delivery && !deliveryAccepted
                  ? 'border-orange-tint-border bg-orange-tint'
                  : 'border-blue-tint-border bg-blue-tint')
              }
            >
              {issued.delivery ? (
                <p
                  role="status"
                  className={
                    'm-0 flex items-start gap-1.5 text-xs ' +
                    (deliveryAccepted ? 'text-blue-ink' : 'text-salis-orange-ink')
                  }
                >
                  <Icon
                    name={deliveryAccepted ? 'CheckCircle' : 'AlertTriangle'}
                    size={15}
                    className="mt-0.5 flex-shrink-0"
                  />
                  <span>{t(APPROVAL_LINK_OUTCOME_TEXT[issued.delivery.outcome])}</span>
                </p>
              ) : null}

              {issued.codeAvailable === false ? (
                <p role="note" className="m-0 flex items-start gap-1.5 text-xs text-salis-orange-ink">
                  <Icon name="AlertTriangle" size={15} className="mt-0.5 flex-shrink-0" />
                  <span>{t(CODE_UNAVAILABLE_TEXT)}</span>
                </p>
              ) : null}

              {retryChannel ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void sendLink(retryChannel)}
                    loading={sending}
                    disabled={!targetId || loadingEstimate}
                  >
                    <Icon name="RefreshCw" size={14} />
                    {t('Try again')}
                  </Button>
                  <span className="text-xs text-muted">
                    {t('Sending again issues a new link, and the current one stops working.')}
                  </span>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center gap-2">
                <Input
                  ref={linkInputRef}
                  readOnly
                  value={issued.url}
                  dir="ltr"
                  inputSize="sm"
                  aria-label={t('Approval link')}
                  onFocus={(e) => e.currentTarget.select()}
                  className="min-w-0 flex-1 bg-card font-mono text-xs"
                />
                <Button variant="secondary" size="sm" onClick={() => void copyLink(issued.url)}>
                  <Icon name="Copy" size={14} />
                  {t('Copy link')}
                </Button>
              </div>

              {copyStatus === 'copied' ? (
                <p role="status" className="m-0 flex items-center gap-1.5 text-xs font-semibold text-blue-ink">
                  <Icon name="CheckCircle" size={14} className="flex-shrink-0" />
                  {t('Link copied')}
                </p>
              ) : copyStatus === 'fallback' ? (
                <p role="alert" className="m-0 flex items-start gap-1.5 text-xs text-salis-orange-ink">
                  <Icon name="Info" size={14} className="mt-0.5 flex-shrink-0" />
                  {t('Could not copy the link. Select it and copy it yourself.')}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : (
        <p role="note" className="mt-2.5 text-xs leading-relaxed text-muted">
          {t('Sending an approval link needs the live API.')}
        </p>
      )}
    </Card>
  )
}
