import { useState } from 'react'
import { PartnerEmpty } from '@/components/partner/PartnerStates'
import { PartnerField } from '@/components/partner/PartnerField'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Modal } from '@/components/ui/Modal'
import { Money } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusChip } from '@/components/ui/StatusChip'
import { FilterChips } from '@/components/ui/Tabs'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { partnerApi } from '@/data/repository/apis-partner'
import type { FleetApproval } from '@/data/repository/apis-partner-fleet'
import { usePreferences } from '@/providers/PreferencesProvider'
import { errorText, FleetBoundary, useFleetGrants, useFleetLoad } from './shared'

/** Estimates the linked workshops sent for the fleet's approval (`FLTApprovals`).
 *
 *  The decision is made against the total as it was when the estimate was sent.
 *  A member whose own limit does not cover that total is shown the amount and
 *  the reason, and is not offered the approve button; the server refuses it
 *  anyway (422), and a decline is always allowed. A member with no limit set
 *  can approve nothing — the owner is the only one with no ceiling. */

type Filter = 'pending' | 'approved' | 'declined'

const TONE = { pending: 'attention', approved: 'done', declined: 'neutral' } as const
const LABEL = { pending: 'Waiting', approved: 'Approved', declined: 'Declined' } as const

function Review({
  approval,
  onClose,
  onDecided,
}: {
  approval: FleetApproval
  onClose: () => void
  onDecided: () => void
}) {
  const { language, t } = usePreferences()
  const toast = useToast()
  const grants = useFleetGrants()
  const [note, setNote] = useState('')
  const [noteError, setNoteError] = useState<string | null>(null)
  const [busy, setBusy] = useState<'approve' | 'decline' | null>(null)
  const pending = approval.status === 'pending'

  async function decide(decision: 'approve' | 'decline') {
    if (!partnerApi) return
    if (decision === 'decline' && note.trim() === '') {
      setNoteError(t('Say why you are declining the estimate.'))
      return
    }
    setNoteError(null)
    setBusy(decision)
    try {
      await partnerApi.fleetDecide(approval.id, { decision, note: note.trim() || null })
      toast.show({ title: decision === 'approve' ? t('Estimate approved') : t('Estimate declined') })
      onDecided()
    } catch (cause) {
      toast.show({ title: t('The decision was not saved'), description: errorText(cause, language, t), error: true })
    } finally {
      setBusy(null)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`${t('Estimate')} ${approval.estimateCode}`}
      variant="data"
      footer={
        pending && grants.approve ? (
          <>
            <Button variant="outline" loading={busy === 'decline'} onClick={() => void decide('decline')}>
              {t('Decline')}
            </Button>
            <Button loading={busy === 'approve'} disabled={!approval.withinYourLimit} onClick={() => void decide('approve')}>
              {t('Approve')}
            </Button>
          </>
        ) : (
          <Button variant="outline" onClick={onClose}>
            {t('Close')}
          </Button>
        )
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-body" dir="auto">
          {approval.workshopName} · {approval.vehicleLabel}
        </p>
        <table className="w-full text-sm">
          <caption className="sr-only">{t('Estimate lines')}</caption>
          <thead>
            <tr className="text-start text-[13px] text-muted">
              <th scope="col" className="py-1 text-start font-semibold">{t('Item')}</th>
              <th scope="col" className="py-1 text-end font-semibold">{t('Qty')}</th>
              <th scope="col" className="py-1 text-end font-semibold">{t('Price')}</th>
            </tr>
          </thead>
          <tbody>
            {approval.lines.map((line, i) => (
              <tr key={i} className="border-t border-border">
                <td className="py-2" dir="auto">{language === 'ar' && line.descriptionAr ? line.descriptionAr : line.description}</td>
                <td className="py-2 text-end font-mono" dir="ltr">{line.qty}</td>
                <td className="py-2 text-end"><Money halalas={line.unitPriceHalalas} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="flex items-baseline justify-between gap-3 border-t border-border pt-3 font-semibold text-heading">
          <span>{t('Total')}</span>
          <Money halalas={approval.totalHalalas} className="text-lg" />
        </p>
        {approval.note ? <p className="text-sm text-muted" dir="auto">{approval.note}</p> : null}
        {pending && !approval.withinYourLimit ? (
          <Alert variant="warning">{t('This total is above your approval limit. Ask a member with a higher limit, or decline it with a reason.')}</Alert>
        ) : null}
        {!pending ? (
          <p className="text-sm text-muted" dir="auto">
            {approval.decidedByName ? `${approval.decidedByName} · ` : ''}
            {approval.decisionNote ?? ''}
          </p>
        ) : null}
        {pending && grants.approve ? (
          <PartnerField label={t('Note')} hint={t('Required when you decline.')} error={noteError}>
            {(p) => <Textarea {...p} rows={3} value={note} onChange={(e) => setNote(e.target.value)} />}
          </PartnerField>
        ) : null}
      </div>
    </Modal>
  )
}

function Approvals({ approvals, reload }: { approvals: FleetApproval[]; reload: () => Promise<void> }) {
  const { t } = usePreferences()
  const [filter, setFilter] = useState<Filter>('pending')
  const [open, setOpen] = useState<FleetApproval | null>(null)
  const count = (s: Filter) => approvals.filter((a) => a.status === s).length
  const rows = approvals.filter((a) => a.status === filter)

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Approvals" titleEn="Approvals" subtitle="Estimates the workshops sent for your approval." />
      <FilterChips
        label="Approval filter"
        value={filter}
        onChange={(id) => setFilter(id as Filter)}
        options={[
          { id: 'pending', label: 'Waiting', count: count('pending') },
          { id: 'approved', label: 'Approved', count: count('approved') },
          { id: 'declined', label: 'Declined', count: count('declined') },
        ]}
      />
      {rows.length === 0 ? (
        <PartnerEmpty
          icon="CheckCircle"
          title={filter === 'pending' ? t('Nothing waiting for approval') : t('Nothing here yet')}
          description={t('Estimates sent by a linked workshop appear here.')}
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((a) => (
            <li key={a.id}>
              <Card padded dense className="flex flex-wrap items-center justify-between gap-3">
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span dir="ltr" className="font-mono text-sm font-semibold text-heading">{a.estimateCode}</span>
                    <StatusChip tone={TONE[a.status]}>{t(LABEL[a.status])}</StatusChip>
                    {a.status === 'pending' && !a.withinYourLimit ? <StatusChip tone="attention">{t('Above your limit')}</StatusChip> : null}
                  </span>
                  <span className="text-sm text-body" dir="auto">{a.workshopName} · {a.vehicleLabel}</span>
                </span>
                <span className="flex items-center gap-3">
                  <Money halalas={a.totalHalalas} className="font-semibold text-heading" />
                  <Button size="sm" variant="outline" onClick={() => setOpen(a)}>
                    {t('Review')}
                  </Button>
                </span>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {open ? (
        <Review
          approval={open}
          onClose={() => setOpen(null)}
          onDecided={() => {
            setOpen(null)
            void reload()
          }}
        />
      ) : null}
    </div>
  )
}

export function FleetApprovals() {
  const load = useFleetLoad((api) => api.fleetApprovals())
  return <FleetBoundary load={load}>{(approvals) => <Approvals approvals={approvals} reload={load.reload} />}</FleetBoundary>
}
