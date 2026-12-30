/** Shared pieces of the certificate and training screens. */
import type { ReactNode } from 'react'
import { Icon } from '@/components/ui/Icon'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import type { CertificateState, EmployeeCertificateRow, TrainingAttendance, TrainingSessionRow } from '@contract'

const STATE: Record<CertificateState, { label: string; tone: StatusTone; icon: string }> = {
  valid: { label: 'Valid', tone: 'done', icon: 'CheckCircle' },
  expiring: { label: 'Expiring soon', tone: 'attention', icon: 'Clock' },
  expired: { label: 'Expired', tone: 'hot', icon: 'AlertTriangle' },
  revoked: { label: 'Revoked', tone: 'neutral', icon: 'CircleX' },
}

/** `daysLeft` puts the days on an expiring certificate's chip. */
export function CertificateStateChip({ state, daysLeft }: { state: CertificateState; daysLeft?: number | null }) {
  const { t } = usePreferences()
  const shown = STATE[state]
  return (
    <StatusChip tone={shown.tone}>
      <Icon name={shown.icon} size={12} />
      {state === 'expiring' && daysLeft != null
        ? t('Expires in {n} days').replace('{n}', String(daysLeft))
        : t(shown.label)}
    </StatusChip>
  )
}

/** A certificate whose type asks for a scan that nobody has filed yet. */
export function DocumentMissingChip() {
  const { t } = usePreferences()
  return (
    <StatusChip tone="attention">
      <Icon name="AlertTriangle" size={12} />
      {t('Document missing')}
    </StatusChip>
  )
}

export const SESSION_STATUS: Record<TrainingSessionRow['status'], { label: string; tone: StatusTone }> = {
  scheduled: { label: 'Scheduled', tone: 'progress' },
  held: { label: 'Held', tone: 'done' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
}

export const ATTENDANCE_LABEL: Record<TrainingAttendance, string> = {
  pending: 'Not recorded',
  attended: 'Attended',
  absent: 'Absent',
  excused: 'Excused',
}

export const typeName = (row: Pick<EmployeeCertificateRow, 'typeName' | 'typeNameAr'>, rtl: boolean) =>
  rtl && row.typeNameAr ? row.typeNameAr : row.typeName

/** One certificate as a card, for a person's own list and a profile. */
export function CertificateLine({
  row,
  showDaysLeft = false,
  children,
}: {
  row: EmployeeCertificateRow
  showDaysLeft?: boolean
  children?: ReactNode
}) {
  const { t, rtl } = usePreferences()
  return (
    <li className="flex min-w-0 flex-col gap-1 rounded bg-inset p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="min-w-0 text-sm font-semibold text-heading">{typeName(row, rtl)}</span>
        <CertificateStateChip state={row.state} daysLeft={showDaysLeft ? row.daysLeft : null} />
      </div>
      <p className="m-0 text-xs text-muted">
        {t('Issued')} <span dir="ltr">{row.issuedOn}</span>
        {' · '}
        {row.expiresOn ? (
          <>
            {t('Expires')} <span dir="ltr">{row.expiresOn}</span>
          </>
        ) : (
          t('Does not expire')
        )}
      </p>
      {row.certificateNumber ? (
        <p className="m-0 text-xs text-muted">
          {t('Certificate number')} <span dir="ltr">{row.certificateNumber}</span>
        </p>
      ) : null}
      {row.documentMissing ? <DocumentMissingChip /> : null}
      {row.documentId ? <p className="m-0 text-xs text-muted">{t('Document attached')}</p> : null}
      {children}
    </li>
  )
}

/** Runs a write and says what happened; `true` when it went through. */
export function useReport() {
  const { t } = usePreferences()
  const toast = useToast()
  return async (run: () => Promise<unknown>, done: string): Promise<boolean> => {
    try {
      await run()
      toast.show({ title: t(done) })
      return true
    } catch (cause) {
      toast.show({
        title: t('That could not be saved'),
        description: cause instanceof Error ? cause.message : String(cause),
        error: true,
      })
      return false
    }
  }
}

export function Labelled({ label, children }: { label: string; children: ReactNode }) {
  const { t } = usePreferences()
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs text-muted">
      {t(label)}
      {children}
    </label>
  )
}
