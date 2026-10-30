import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Panel } from '@/components/ui/FieldGrid'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/Toast'
import {
  approvalLinks,
  RepositoryError,
  type ApprovalLinkDeliveryOutcome,
  type ApprovalLinkIssued,
} from '@/data/repository'
import { DATE_TIME, formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'

/** What the advisor is told after sending. Never "delivered": the provider's
 *  acceptance is the most this deployment can know. */
const OUTCOME_TEXT: Record<ApprovalLinkDeliveryOutcome, string> = {
  accepted: 'Sent. The provider accepted the message.',
  sent_mock: 'Sent through the test messaging transport; no real message left the system.',
  unavailable: 'Messaging is not set up for this garage. Copy the link and send it yourself.',
  opted_out: 'The customer turned off estimate messages on this channel. Copy the link instead.',
  no_phone: 'The customer record has no phone number. Copy the link instead.',
  failed: 'The message could not be sent. Copy the link instead.',
}

interface EstimateApprovalState {
  _id?: string
  id: string
  status: string
  customerSignedAt?: string | null
}

/** The two halves of "the customer approved" (workshop flow, phase 3): the
 *  shop's approval of the spend, and the customer's signature. Repair waits for
 *  both (gate D-215), and the card moves to repair by itself when the second
 *  lands. From here the advisor sends the customer their approval link, or
 *  takes the signature at the counter by SMS code. */
export function EstimateCustomerPanel({ estimate }: { estimate: EstimateApprovalState }) {
  const { t, language } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const navigate = useNavigate()
  const [channel, setChannel] = useState<'whatsapp' | 'sms'>('whatsapp')
  const [sending, setSending] = useState(false)
  const [issued, setIssued] = useState<ApprovalLinkIssued | null>(null)

  const approved = estimate.status === 'approved'
  const signed = Boolean(estimate.customerSignedAt)
  const closed = estimate.status === 'approved' || estimate.status === 'rejected'
  const maySend = can('estimates', 'e') && approvalLinks !== null && !closed

  async function send() {
    setSending(true)
    try {
      const result = await approvalLinks!.issue(estimate._id ?? estimate.id, { channel })
      setIssued(result)
    } catch (cause) {
      toast.show({
        title: t('Could not send the approval link'),
        description: cause instanceof RepositoryError ? cause.message : t('Something went wrong. Nothing was saved.'),
        error: true,
      })
    } finally {
      setSending(false)
    }
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url)
      toast.show({ title: t('Link copied') })
    } catch {
      toast.show({ title: t('Could not copy the link. Select it and copy it yourself.'), error: true })
    }
  }

  return (
    <Panel icon="FileSignature" title={t('Customer approval')}>
      <div className="flex flex-col gap-4">
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          <li className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
            <span className="text-heading">{t('Shop approval')}</span>
            {approved ? (
              <Badge background="var(--salis-blue)" color="white">
                <Icon name="Check" size={12} /> {t('Approved')}
              </Badge>
            ) : (
              <Badge background="var(--tint-orange)" color="var(--salis-orange-ink)">{t('Waiting')}</Badge>
            )}
          </li>
          <li className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
            <span className="text-heading">{t('Customer signature')}</span>
            {signed ? (
              <Badge background="var(--salis-blue)" color="white">
                <Icon name="Check" size={12} /> {t('Signed')} · {formatDate(estimate.customerSignedAt as string, language, DATE_TIME)}
              </Badge>
            ) : (
              <Badge background="var(--tint-orange)" color="var(--salis-orange-ink)">{t('Waiting')}</Badge>
            )}
          </li>
        </ul>

        <p className="m-0 text-[12.5px] text-muted">
          {approved && signed
            ? t('Approved and signed. The job card moves to repair.')
            : t('Repair starts once the shop has approved the estimate and the customer has signed it.')}
        </p>

        {closed ? null : (
          <div className="flex flex-col gap-3 border-t border-border pt-3">
            {maySend ? (
              <div className="flex flex-wrap items-end gap-2">
                <label className="flex flex-col gap-1 text-[12.5px] font-medium text-heading">
                  {t('Send by')}
                  <Select value={channel} onChange={(e) => setChannel(e.target.value === 'sms' ? 'sms' : 'whatsapp')}>
                    <option value="whatsapp">{t('WhatsApp')}</option>
                    <option value="sms">{t('SMS')}</option>
                  </Select>
                </label>
                <Button onClick={() => void send()} disabled={sending}>
                  <Icon name="Send" size={14} />
                  {sending ? t('Sending...') : t('Send approval link')}
                </Button>
              </div>
            ) : approvalLinks === null ? (
              <p className="m-0 text-[12.5px] text-muted">{t('Sending an approval link needs the live API.')}</p>
            ) : null}

            {issued ? (
              <div className="flex flex-col gap-2 rounded-lg bg-inset p-3">
                {issued.delivery ? (
                  <p className="m-0 flex items-start gap-1.5 text-[12.5px] text-body">
                    <Icon
                      name={issued.delivery.outcome === 'accepted' || issued.delivery.outcome === 'sent_mock' ? 'CheckCircle' : 'Info'}
                      size={14}
                      className={issued.delivery.outcome === 'accepted' || issued.delivery.outcome === 'sent_mock' ? 'mt-0.5 text-salis-blue' : 'mt-0.5 text-salis-orange-ink'}
                    />
                    {t(OUTCOME_TEXT[issued.delivery.outcome])}
                  </p>
                ) : null}
                <div className="flex flex-wrap items-center gap-2">
                  <Input readOnly value={issued.url} dir="ltr" aria-label={t('Approval link')} className="min-w-0 flex-1" />
                  <Button variant="outline" size="sm" onClick={() => void copy(issued.url)}>
                    <Icon name="Copy" size={13} />
                    {t('Copy link')}
                  </Button>
                </div>
              </div>
            ) : null}

            {can('estimates', 'e') ? (
              <Button
                variant="ghost"
                size="sm"
                className="self-start"
                onClick={() => navigate(`/customer-approval?estimate=${encodeURIComponent(estimate.id)}`)}
              >
                <Icon name="Smartphone" size={14} />
                {t('Sign at the counter with an SMS code')}
              </Button>
            ) : null}
          </div>
        )}
      </div>
    </Panel>
  )
}
