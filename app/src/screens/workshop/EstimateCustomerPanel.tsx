import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { StatusChip } from '@/components/ui/StatusChip'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { useIsMobile } from '@/lib/useMediaQuery'
import { useToast } from '@/components/ui/Toast'
import {
  approvalLinks,
  type ApprovalLinkIssued,
} from '@/data/repository'
import { queryKeys, useUpdate } from '@/data/useCollection'
import { refusalText } from '@/lib/refusal-text'
import { DATE_TIME, formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { SignatureRecord, type SignatureFields } from './SignatureRecord'
import { SignOnBehalfAction } from './SignOnBehalfDialog'
import { StagePanel } from './StageFrame'
import {
  DRAFT_STATE_TEXT,
  LINK_CHANNEL_LABEL,
  LinkDestination,
  MessagesNotConnected,
  draftStateAfter,
  useLinkChannels,
  type DraftState,
  type LinkChannel,
} from './approval-link-channels'
import { APPROVAL_LINK_OUTCOME_TEXT, CODE_UNAVAILABLE_TEXT, approvalLinkDeliveryKind } from './approval-link-delivery'

interface EstimateApprovalState extends SignatureFields {
  _id?: string
  id: string
  status: string
  validUntil?: string | null
}

/** The two halves of "the customer approved" (workshop flow, phase 3): the
 *  shop's approval of the spend, and the customer's signature. Repair waits for
 *  both (gate D-215), and the card moves to repair by itself when the second
 *  lands. From here the advisor sends the customer their approval link, or
 *  takes the signature at the counter by SMS code. */
export function EstimateCustomerPanel({
  estimate,
  customerPhone,
  sendBlocked,
  onPreviewPdf,
}: {
  estimate: EstimateApprovalState
  /** The number the message goes to, when the role may see it. Only its last
   *  four digits are shown. */
  customerPhone?: string
  /** Why the quote cannot be sent as it stands, already translated. */
  sendBlocked?: string | null
  /** Opens the printable quote. */
  onPreviewPdf?: () => void
}) {
  const { t, rtl, language } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const toast = useToast()
  const navigate = useNavigate()
  const [sending, setSending] = useState(false)
  const [issued, setIssued] = useState<ApprovalLinkIssued | null>(null)
  /** A draft whose link was not created: what became of the draft. */
  const [draftState, setDraftState] = useState<DraftState | null>(null)
  const putForward = useUpdate('estimates')
  const client = useQueryClient()

  const approved = estimate.status === 'approved'
  const signed = Boolean(estimate.customerSignedAt)
  const closed = estimate.status === 'approved' || estimate.status === 'rejected'
  const maySend = can('estimates', 'e') && approvalLinks !== null && !closed
  const { offered, channel, setChannel } = useLinkChannels(maySend)
  const connected = offered.length > 0
  const deliveryKind = issued?.delivery ? approvalLinkDeliveryKind(issued.delivery.outcome) : null
  /** The channel a failed send went out on, when a second attempt may work. */
  const retryChannel = issued?.delivery && deliveryKind === 'retry' ? issued.delivery.channel : null

  /** `via` is the channel to send on: the picker's for a first send, and the
   *  failed attempt's own for Try again, so a retry is the same message again
   *  rather than whatever the picker was moved to since. `null` creates the
   *  link and sends nothing. Answers the link, or null when it was refused. */
  async function send(via: LinkChannel | null = channel): Promise<ApprovalLinkIssued | null> {
    setSending(true)
    const wasDraft = estimate.status === 'draft' && draftState !== 'sent'
    let forwarded = draftState === 'sent'
    setDraftState(null)
    try {
      /* Sending the customer their link puts the quote forward, so a draft
       * moves to `sent` here, through the same PATCH and status rules as any
       * other edit. (Staff may also decide a draft directly, SAL-D2.) */
      if (wasDraft) {
        await putForward.mutateAsync({ id: estimate._id ?? estimate.id, patch: { status: 'sent' } })
        forwarded = true
      }
      const result = await approvalLinks!.issue(estimate._id ?? estimate.id, via ? { channel: via } : undefined)
      setIssued(result)
      return result
    } catch (cause) {
      if (forwarded) setDraftState('sent')
      else if (wasDraft) setDraftState(draftStateAfter(cause))
      toast.show({
        title: t('Could not send the approval link'),
        description: refusalText(cause, t, rtl),
        error: true,
      })
      return null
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

  async function createAndCopy() {
    const result = await send(null)
    if (result) await copy(result.url)
  }

  /* «إرسال للعميل» is the estimate screen's one orange action while the
   * customer still has to be asked; on a phone it takes the bottom bar. */
  const sendButton = !connected ? (
    <Button size="lg" onClick={() => void createAndCopy()} loading={sending} disabled={Boolean(sendBlocked)} className={isMobile ? 'flex-1' : 'w-full'}>
      <Icon name="Copy" size={16} />
      {t('Copy link')}
    </Button>
  ) : (
    <Button size="lg" onClick={() => void send()} loading={sending} disabled={Boolean(sendBlocked)} className={isMobile ? 'flex-1' : 'w-full'}>
      <Icon name="Send" size={16} />
      {/* A narrow phone has no room for both languages beside the PDF button. */}
      {isMobile ? (
        t('Send approval link')
      ) : (
        <Bilingual en="Send approval link" ar="إرسال للعميل" inline subClassName="text-current" />
      )}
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
            ) : deliveryKind === 'sent' ? (
              <StatusChip tone="progress" icon={<Icon name="Send" size={12} />}>{t('Link sent')}</StatusChip>
            ) : issued ? (
              /* A link nobody was sent: it exists, and the signature still waits. */
              <span className="flex flex-wrap items-center gap-2">
                <StatusChip tone="progress" icon={<Icon name="Link" size={12} />}>{t('Link created')}</StatusChip>
                <StatusChip tone="attention" icon={<Icon name="Clock" size={12} />}>{t('Waiting')}</StatusChip>
              </span>
            ) : (
              <StatusChip tone="attention" icon={<Icon name="Clock" size={12} />}>{t('Waiting')}</StatusChip>
            )}
          </li>
        </ul>

        <SignatureRecord estimate={estimate} />

        <p className="m-0 text-sm text-muted">
          {approved && signed
            ? t('Approved and signed. The job card moves to repair.')
            : t('Repair starts once the shop has approved the estimate and the customer has signed it.')}
        </p>

        {/* Approving the spend does not close the customer's half: the signature
          * stays open after the shop approves, until the customer has signed. */}
        {estimate.status === 'rejected' || signed ? null : (
          <div className="flex flex-col gap-3 border-0 border-t border-solid border-border pt-4">
            {maySend ? (
              <div className="flex flex-col gap-3">
                {offered.length > 1 ? (
                  <>
                    <span className="text-sm font-semibold text-heading">{t('Send by')}</span>
                    <ChipGroup label={t('Send by')}>
                      {offered.map((option) => (
                        <Chip
                          key={option}
                          label={t(LINK_CHANNEL_LABEL[option])}
                          selected={channel === option}
                          onToggle={() => setChannel(option)}
                          className="h-11 flex-1 justify-center"
                        />
                      ))}
                    </ChipGroup>
                  </>
                ) : null}
                {connected ? <LinkDestination channel={channel} phone={customerPhone} /> : <MessagesNotConnected />}
                {draftState ? (
                  <p role="alert" className="m-0 flex items-start gap-1.5 text-sm text-salis-orange-ink">
                    <Icon name="AlertTriangle" size={16} className="mt-0.5 flex-shrink-0" />
                    {t(DRAFT_STATE_TEXT[draftState])}
                  </p>
                ) : null}
                {sendBlocked ? (
                  <p className="m-0 flex items-start gap-1.5 text-sm text-salis-orange-ink">
                    <Icon name="AlertTriangle" size={16} className="mt-0.5 flex-shrink-0" />
                    {sendBlocked}
                  </p>
                ) : null}
                {isMobile ? (
                  <BottomActionBar
                    secondary={onPreviewPdf ? { label: t('Preview PDF'), icon: 'FileText', onClick: onPreviewPdf } : undefined}
                  >
                    {sendButton}
                  </BottomActionBar>
                ) : (
                  sendButton
                )}
              </div>
            ) : !closed && approvalLinks === null ? (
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
                {issued.codeAvailable === false ? (
                  <p role="note" className="m-0 flex items-start gap-1.5 text-sm text-salis-orange-ink">
                    <Icon name="AlertTriangle" size={16} className="mt-0.5 flex-shrink-0" />
                    <span>{t(CODE_UNAVAILABLE_TEXT)}</span>
                  </p>
                ) : null}
                {retryChannel && maySend ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button variant="secondary" onClick={() => void send(retryChannel)} loading={sending} disabled={Boolean(sendBlocked)}>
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
                className="h-auto min-h-11 self-start whitespace-normal text-start"
                onClick={() => navigate(`/customer-approval?estimate=${encodeURIComponent(estimate.id)}`)}
              >
                <Icon name="Smartphone" size={16} />
                {t('Sign at the counter with an SMS code')}
              </Button>
            ) : null}

            <SignOnBehalfAction
              estimate={estimate}
              onSigned={() => void client.invalidateQueries({ queryKey: queryKeys.all('estimates') })}
            />
          </div>
        )}
        {/* On a phone the bottom bar carries it, while there is one. */}
        {onPreviewPdf && !(isMobile && maySend && !signed) ? (
          <Button variant="outline" onClick={onPreviewPdf}>
            <Icon name="FileText" size={16} />
            {t('Preview PDF')}
          </Button>
        ) : null}
      </div>
    </StagePanel>
  )
}
