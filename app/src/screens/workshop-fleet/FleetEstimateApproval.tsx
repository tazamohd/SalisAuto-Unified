import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { useOnline } from '@/components/ui/OfflineBanner'
import { Select } from '@/components/ui/Select'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { fleetWorkshop, type FleetWorkshopApproval } from '@/data/repository'
import { DATE_TIME, formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { failureKind, FLEET_KEY, FLEET_ROUTES, useFleetErrorText, useFleetRead } from './shared'

/** What the fleet decided on an estimate. Shared by the estimate panel and the
 *  approvals list so the two never word a decision differently. */
export const APPROVAL_TONE: Record<FleetWorkshopApproval['status'], StatusTone> = {
  pending: 'progress',
  approved: 'done',
  declined: 'attention',
}
export const APPROVAL_TEXT: Record<FleetWorkshopApproval['status'], string> = {
  pending: 'Waiting for the fleet',
  approved: 'Approved by the fleet',
  declined: 'Declined by the fleet',
}
const APPROVAL_ICON: Record<FleetWorkshopApproval['status'], string> = {
  pending: 'Clock',
  approved: 'Check',
  declined: 'X',
}

export function ApprovalStatusChip({ status }: { status: FleetWorkshopApproval['status'] }) {
  const { t } = usePreferences()
  return (
    <StatusChip tone={APPROVAL_TONE[status]} icon={<Icon name={APPROVAL_ICON[status]} size={12} />}>
      {t(APPROVAL_TEXT[status])}
    </StatusChip>
  )
}

/** The fleet's answer, in words. A decision is the fleet's record only; it
 *  does not change the estimate, and the text beside it says so. */
export function DecisionDetail({ approval }: { approval: FleetWorkshopApproval }) {
  const { t, language } = usePreferences()
  if (approval.status === 'pending' || !approval.decidedAt) {
    return <p className="m-0 text-sm text-muted">{t('The fleet has not decided yet.')}</p>
  }
  return (
    <div className="flex flex-col gap-1 text-sm text-body">
      <p className="m-0">
        {approval.decidedByName ? `${approval.decidedByName} · ` : ''}
        <span dir="ltr">{formatDate(approval.decidedAt, language, DATE_TIME)}</span>
      </p>
      {approval.decisionNote ? (
        <p className="m-0 rounded-lg bg-chip p-3 text-heading">
          <span className="font-semibold">{t('Reason given')}:</span> {approval.decisionNote}
        </p>
      ) : null}
    </div>
  )
}

interface EstimateRef {
  id: string
  _id?: string
  status: string
  cust?: string
  customerId?: string
  totalHalalas?: number
}

/** The fleet-approval part of an estimate: what was sent to the fleet, what the
 *  fleet decided, and the action that sends it.
 *
 *  A fleet's approval records the FLEET's decision and nothing else: the
 *  estimate row is not touched. The shop's own approval (the SAR ceiling,
 *  segregation of duties, the customer's signature) stays a separate step the
 *  user takes on this same screen. So a fleet «approved» is shown with the
 *  words that say the estimate is still waiting for the shop, and the screen
 *  never applies it silently.
 *
 *  Sending needs a tied customer account for the estimate's customer; the
 *  server checks that, the total and the status, and this form offers only the
 *  fleets whose account name matches the estimate's customer. */
export function FleetEstimateApproval({ estimate }: { estimate: EstimateRef }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const client = useQueryClient()
  const navigate = useNavigate()
  const online = useOnline()
  const errorText = useFleetErrorText()
  const [partnerOrgId, setPartnerOrgId] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const approvals = useFleetRead('approvals', () => fleetWorkshop!.approvals())
  const mayPick = can('partnerlinks', 'v')
  const accounts = useFleetRead('accounts', () => fleetWorkshop!.accounts(), mayPick)

  if (!fleetWorkshop) {
    return <p className="m-0 text-sm text-muted">{t('Sending an estimate to a fleet needs the live API.')}</p>
  }
  if (approvals.isLoading) {
    return (
      <p role="status" className="m-0 text-sm text-muted">
        {t('Loading...')}
      </p>
    )
  }
  if (approvals.isError) {
    const kind = failureKind(approvals.error)
    return (
      <div className="flex flex-col items-start gap-3">
        <p role="alert" className="m-0 text-sm text-orange-ink">
          {kind === 'offline'
            ? t('You are offline. The fleet’s decision loads when you are back online.')
            : kind === 'permission'
              ? t('Your role cannot see fleet decisions.')
              : t('The fleet’s decision could not be loaded.')}
        </p>
        {kind === 'permission' ? null : (
          <Button variant="secondary" size="sm" onClick={() => void approvals.refetch()}>
            {t('Retry')}
          </Button>
        )}
      </div>
    )
  }

  const mine = (approvals.data ?? []).filter((a) => a.estimateId === estimate._id || a.estimateCode === estimate.id)
  const customerAccounts = (accounts.data ?? []).filter((a) =>
    estimate.customerId ? a.customerId === estimate.customerId : Boolean(estimate.cust) && a.customerName === estimate.cust,
  )
  const open = new Set(mine.filter((a) => a.status === 'pending').map((a) => a.partnerOrgId))
  const choices = customerAccounts.filter((a) => !open.has(a.partnerOrgId))
  const maySend = can('estimates', 'e')
  const sendable = estimate.status === 'sent'

  async function send() {
    if (!fleetWorkshop || partnerOrgId === '') return
    setBusy(true)
    setError(null)
    try {
      await fleetWorkshop.sendEstimate({
        estimateId: estimate._id ?? estimate.id,
        partnerOrgId,
        note: note.trim() || undefined,
      })
      void client.invalidateQueries({ queryKey: FLEET_KEY })
      toast.show({ title: t('Sent to the fleet for approval'), description: estimate.id })
      setPartnerOrgId('')
      setNote('')
    } catch (cause) {
      setError(errorText(cause))
    } finally {
      setBusy(false)
    }
  }

  const changed = (a: FleetWorkshopApproval) =>
    estimate.totalHalalas != null && estimate.totalHalalas !== a.totalHalalas

  return (
    <div className="flex flex-col gap-4">
      {mine.length === 0 ? (
        <p className="m-0 text-sm text-muted">{t('This estimate has not been sent to a fleet.')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-4 p-0">
          {mine.map((a) => (
            <li key={a.id} className="flex flex-col gap-2 border-0 border-b border-solid border-border pb-4 last:border-b-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-heading">{a.partnerName}</span>
                <ApprovalStatusChip status={a.status} />
              </div>
              <p className="m-0 flex items-baseline justify-between gap-2 text-sm text-body">
                <span>{t('Total when sent')}</span>
                <Money halalas={a.totalHalalas} className="text-heading" />
              </p>
              <DecisionDetail approval={a} />
              {a.status !== 'pending' ? (
                <p className="m-0 flex items-start gap-1.5 text-[13px] text-muted" role="note">
                  <Icon name="Info" size={14} className="mt-0.5 flex-shrink-0" />
                  {t('This is the fleet’s decision only. Your estimate is unchanged until you approve or decline it here.')}
                </p>
              ) : null}
              {a.status !== 'pending' && changed(a) ? (
                <Alert variant="warning">
                  {t('The estimate total has changed since it was sent. The fleet decided on the figure above.')}
                </Alert>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {maySend && sendable ? (
        <div className="flex flex-col gap-3 border-0 border-t border-solid border-border pt-4">
          {!mayPick ? (
            <p className="m-0 text-sm text-muted">{t('Ask a manager to send this estimate to the fleet.')}</p>
          ) : accounts.isLoading ? null : accounts.isError ? (
            <p className="m-0 text-sm text-orange-ink">{t('The fleet accounts could not be loaded.')}</p>
          ) : customerAccounts.length === 0 ? (
            <div className="flex flex-col items-start gap-2">
              <p className="m-0 text-sm text-muted">{t('This estimate’s customer is not tied to a fleet partner.')}</p>
              <Button variant="ghost" size="sm" onClick={() => navigate(FLEET_ROUTES.accounts)}>
                <Icon name="Link" size={14} />
                {t('Tie an account')}
              </Button>
            </div>
          ) : choices.length === 0 ? (
            <p className="m-0 text-sm text-muted">{t('Every fleet tied to this customer is already deciding on this estimate.')}</p>
          ) : (
            <>
              {error ? <Alert variant="error">{error}</Alert> : null}
              <label className="flex flex-col gap-2 text-sm font-semibold text-heading">
                {t('Send to fleet')}
                <Select value={partnerOrgId} onChange={(e) => setPartnerOrgId(e.target.value)}>
                  <option value="">{t('Choose a fleet partner')}</option>
                  {choices.map((a) => (
                    <option key={a.partnerOrgId} value={a.partnerOrgId}>
                      {a.partnerName}
                    </option>
                  ))}
                </Select>
              </label>
              <label className="flex flex-col gap-2 text-sm font-semibold text-heading">
                {t('Note to the fleet (optional)')}
                <Textarea
                  value={note}
                  maxLength={500}
                  aria-label={t('Note to the fleet (optional)')}
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <Button loading={busy} disabled={partnerOrgId === '' || !online} onClick={() => void send()}>
                  <Icon name="Send" size={16} />
                  {t('Send for approval')}
                </Button>
                {!online ? <span className="text-sm text-muted">{t('You are offline')}</span> : null}
              </div>
            </>
          )}
        </div>
      ) : maySend && mine.length === 0 ? (
        <p className="m-0 text-[13px] text-muted">
          {t('Only an estimate that has been sent to the customer can go to a fleet for approval.')}
        </p>
      ) : null}
    </div>
  )
}
