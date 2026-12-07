import { useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { queryKeys } from '@/data/useCollection'
import { can } from '@/data/rbac'
import type { LeaveRequestRow } from '@/data/repository'
import { actionFailureMessage, approveLeave, isRefusal, rejectLeave } from './api'
import { StatusPill } from './bits'

/** The sheet a leave request opens into: its facts, and — for a request still
 *  in `submitted` and a role holding `hr:a` — the decision. A rejection needs a
 *  reason; the server records the approver and re-checks the grant, so a role
 *  without `hr:a` never sees the buttons and would 403 if it forced one. A
 *  request already decided cannot be decided again (the server 409s). */

function Row({ label, children }: { label: string; children: ReactNode }) {
  const { t } = usePreferences()
  return (
    <div className="flex items-start justify-between gap-4 py-1.5">
      <span className="flex-shrink-0 text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
        {t(label)}
      </span>
      <span className="min-w-0 text-end text-[13px] text-heading">{children}</span>
    </div>
  )
}

export function LeaveDetail({ request, onClose }: { request: LeaveRequestRow; onClose: () => void }) {
  const { t, rtl } = usePreferences()
  const { role } = useSession()
  const toast = useToast()
  const client = useQueryClient()
  const ref = request._id ?? ''

  const decidable = request.status === 'submitted'
  const mayDecide = can('hr', 'a', role)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState<null | 'approve' | 'reject'>(null)

  function done(title: string) {
    void client.invalidateQueries({ queryKey: queryKeys.all('leaveRequests') })
    toast.show({ title: t(title), description: request.employeeName })
    onClose()
  }

  function fail(cause: unknown, title: string) {
    toast.show({
      title: isRefusal(cause) ? t('Cannot decide this request') : t(title),
      description: actionFailureMessage(cause, t('Something went wrong. Nothing was saved.'), rtl),
      error: true,
    })
  }

  async function approve() {
    setBusy('approve')
    try {
      await approveLeave(ref, reason.trim() || undefined)
      done('Leave approved')
    } catch (cause) {
      fail(cause, 'Approval failed')
    } finally {
      setBusy(null)
    }
  }

  async function reject() {
    if (!reason.trim()) return
    setBusy('reject')
    try {
      await rejectLeave(ref, reason.trim())
      done('Leave rejected')
    } catch (cause) {
      fail(cause, 'Rejection failed')
    } finally {
      setBusy(null)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      variant="lifecycle"
      icon="CalendarClock"
      title={request.employeeName}
      meta={<StatusPill value={request.status} />}
      dismissible={busy === null}
    >
      <div className="flex flex-col divide-y divide-border">
        <div className="pb-1">
          <Row label="Type">
            <span className="capitalize">{t(request.type)}</span>
          </Row>
          <Row label="From">
            <span dir="ltr">{request.startDate}</span>
          </Row>
          <Row label="To">
            <span dir="ltr">{request.endDate}</span>
          </Row>
          <Row label="Days">{request.days}</Row>
          {request.reason ? <Row label="Reason">{request.reason}</Row> : null}
        </div>

        {decidable && mayDecide ? (
          <div className="flex flex-col gap-3 pt-3">
            <p className="text-[11px] text-muted">
              {t('Approval and rejection are checked against your HR grant server-side. A rejection must say why.')}
            </p>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="leave-reason" className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
                {t('Reason')}
              </label>
              <Textarea
                id="leave-reason"
                rows={2}
                value={reason}
                disabled={busy !== null}
                onChange={(e) => setReason(e.target.value)}
                placeholder={t('Required to reject; optional to approve')}
              />
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                className="border-salis-orange/[.4] text-salis-orange-ink hover:bg-salis-orange/[.07]"
                onClick={() => void reject()}
                disabled={busy !== null || !reason.trim()}
              >
                {t(busy === 'reject' ? 'Saving...' : 'Reject')}
              </Button>
              <Button size="sm" onClick={() => void approve()} disabled={busy !== null}>
                <Icon name="Check" size={13} />
                {t(busy === 'approve' ? 'Saving...' : 'Approve')}
              </Button>
            </div>
          </div>
        ) : decidable ? (
          <p className="pt-3 text-[12px] text-muted">
            {t('This request is awaiting a decision. Your role can view it but not decide it.')}
          </p>
        ) : (
          <p className="pt-3 text-[12px] text-muted">
            {request.status === 'approved'
              ? t('This request was approved. The decision is final.')
              : t('This request was rejected. The decision is final.')}
          </p>
        )}
      </div>
    </Modal>
  )
}
