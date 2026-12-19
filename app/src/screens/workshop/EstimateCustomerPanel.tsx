import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { StatusChip } from '@/components/ui/StatusChip'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { useIsMobile } from '@/lib/useMediaQuery'
import { useToast } from '@/components/ui/Toast'
import {
  approvalLinks,
  RepositoryError,
  type ApprovalLinkIssued,
} from '@/data/repository'
import { useUpdate } from '@/data/useCollection'
import { DATE_TIME, formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { StagePanel } from './StageFrame'
import { APPROVAL_LINK_OUTCOME_TEXT, approvalLinkDeliveryKind } from './approval-link-delivery'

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
  const isMobile = useIsMobile()
  const toast = useToast()
  const navigate = useNavigate()
  const [channel, setChannel] = useState<'whatsapp' | 'sms'>('whatsapp')
  const [sending, setSending] = useState(false)
  const [issued, setIssued] = useState<ApprovalLinkIssued | null>(null)
  const putForward = useUpdate('estimates')

  const approved = estimate.status === 'approved'
  const signed = Boolean(estimate.customerSignedAt)
  const closed = estimate.status === 'approved' || estimate.status === 'rejected'
  const maySend = can('estimates', 'e') && approvalLinks !== null && !closed
  const deliveryKind = issued?.delivery ? approvalLinkDeliveryKind(issued.delivery.outcome) : null
  /** The channel a failed send went out on, when a second attempt may work. */
  const retryChannel = issued?.delivery && deliveryKind === 'retry' ? issued.delivery.channel : null

  /** `via` is the channel to send on: the picker's for a first send, and the
   *  failed attempt's own for Try again, so a retry is the same message again
   *  rather than whatever the picker was moved to since. */
  async function send(via: 'whatsapp' | 'sms' = channel) {
    setSending(true)
    try {
      /* SAL-11: a quote is priced first and put forward second, and neither
       * the customer nor the shop may decide on a draft. Sending the customer
       * their link is putting it forward, so a draft moves to `sent` here,
       * through the same PATCH and status rules as any other edit. */
      if (estimate.status === 'draft') {
        await putForward.mutateAsync({ id: estimate._id ?? estimate.id, patch: { status: 'sent' } })
      }
      const result = await approvalLinks!.issue(estimate._id ?? estimate.id, { channel: via })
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

  /* «إرسال للعميل» is the estimate screen's one orange action while the
   * customer still has to be asked; on a phone it takes the bottom bar. */
  const sendButton = (
    <Button size={isMobile ? 'lg' : 'md'} onClick={() => void send()} loading={sending} className={isMobile ? 'flex-1' : undefined}>
      <Icon name="Send" size={16} />
      <Bilingual en="Send approval link" ar="إرسال للعميل" inline />
    </Button>
  )

  return (
    <StagePanel icon="FileSignature" title="Customer approval">
      <div className="flex flex-col gap-4">
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          <li className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-semibold text-heading">{t('Shop approval')}</span>
            {approved ? (
              <StatusChip tone="done" icon={<Icon name="Check" size={12} />}>{t('Approved')}</StatusChip>
            ) : (
              <StatusChip tone="attention" icon={<Icon name="Clock" size={12} />}>{t('Waiting')}</StatusChip>
            )}
          </li>
          <li className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-semibold text-heading">{t('Customer signature')}</span>
            {signed ? (
              <StatusChip tone="done" icon={<Icon name="Check" size={12} />}>
                {t('Signed')} · <span dir="ltr">{formatDate(estimate.customerSignedAt as string, language, DATE_TIME)}</span>
              </StatusChip>
            ) : issued ? (
              <StatusChip tone="progress" icon={<Icon name="Send" size={12} />}>{t('Link sent')}</StatusChip>
            ) : (
              <StatusChip tone="attention" icon={<Icon name="Clock" size={12} />}>{t('Waiting')}</StatusChip>
            )}
          </li>
        </ul>

        <p className="m-0 text-sm text-muted">
          {approved && signed
            ? t('Approved and signed. The job card moves to repair.')
            : t('Repair starts once the shop has approved the estimate and the customer has signed it.')}
        </p>

        {closed ? null : (
          <div className="flex flex-col gap-3 border-0 border-t border-solid border-border pt-4">
            {maySend ? (
              <div className="flex flex-wrap items-end gap-3">
                <label className="flex flex-col gap-1.5 text-sm font-semibold text-heading">
                  {t('Send by')}
                  <Select value={channel} onChange={(e) => setChannel(e.target.value === 'sms' ? 'sms' : 'whatsapp')}>
                    <option value="whatsapp">{t('WhatsApp')}</option>
                    <option value="sms">{t('SMS')}</option>
                  </Select>
                </label>
                {isMobile ? <BottomActionBar>{sendButton}</BottomActionBar> : sendButton}
              </div>
            ) : approvalLinks === null ? (
              <p className="m-0 text-sm text-muted">{t('Sending an approval link needs the live API.')}</p>
            ) : null}

            {issued ? (
              /* FIX-011: a message that did not go out is a warning — orange,
               * with an icon and the reason, never colour alone — and the one
               * that may go out on a second attempt offers it. The link is
               * there to copy whatever happened. */
              <div
                className={
                  'flex flex-col gap-2 rounded-lg border p-3 ' +
                  (deliveryKind && deliveryKind !== 'sent'
                    ? 'border-orange-tint-border bg-orange-tint'
                    : 'border-blue-tint-border bg-blue-tint')
                }
              >
                {issued.delivery ? (
                  <p
                    role="status"
                    className={
                      'm-0 flex items-start gap-1.5 text-sm ' +
                      (deliveryKind === 'sent' ? 'text-blue-ink' : 'text-salis-orange-ink')
                    }
                  >
                    <Icon
                      name={deliveryKind === 'sent' ? 'CheckCircle' : 'AlertTriangle'}
                      size={16}
                      className="mt-0.5 flex-shrink-0"
                    />
                    {t(APPROVAL_LINK_OUTCOME_TEXT[issued.delivery.outcome])}
                  </p>
                ) : null}
                {retryChannel && maySend ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button variant="secondary" onClick={() => void send(retryChannel)} loading={sending}>
                      <Icon name="RefreshCw" size={14} />
                      {t('Try again')}
                    </Button>
                    <span className="text-xs text-muted">
                      {t('Sending again issues a new link, and the current one stops working.')}
                    </span>
                  </div>
                ) : null}
                <div className="flex flex-wrap items-center gap-2">
                  <Input readOnly value={issued.url} dir="ltr" aria-label={t('Approval link')} className="min-w-0 flex-1 font-mono" />
                  <Button variant="secondary" onClick={() => void copy(issued.url)}>
                    <Icon name="Copy" size={14} />
                    {t('Copy link')}
                  </Button>
                </div>
              </div>
            ) : null}

            {can('estimates', 'e') ? (
              <Button
                variant="ghost"
                className="self-start"
                onClick={() => navigate(`/customer-approval?estimate=${encodeURIComponent(estimate.id)}`)}
              >
                <Icon name="Smartphone" size={16} />
                {t('Sign at the counter with an SMS code')}
              </Button>
            ) : null}
          </div>
        )}
      </div>
    </StagePanel>
  )
}
