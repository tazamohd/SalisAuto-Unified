import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { EmptyState, ErrorState, Loading, ReadOnlyNotice } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import type {
  TechnicianProfileInput,
  TechnicianProfileMe,
  TimeClockEntryRow,
} from '@/data/repository'
import { errorText, formatHm } from './time-clock-parts'

/** Presentational pieces of the two technician profile screens (BLK-013,
 *  pack T). Props only — the screens make their own
 *  `technicianProfileApi` / `useCollection('timeClockEntries')` calls.
 *
 *  The editable form sends exactly the self-maintained whitelist — phone and
 *  emergency contact — and only the keys that changed. The server refuses any
 *  other key with a 400, so there is nothing here to hide a name or a rating
 *  field behind: they are simply not editable, and shown read-only. */

export interface IdentityField {
  label: string
  value: string
  icon: string
}

/** Real identity: the session's name/role/email, then the technician row's
 *  own facts when the account is linked to one. */
export function identityFields(
  session: { userName: string; roleLabel: string; email: string | null },
  me: TechnicianProfileMe | undefined,
  t: (source: string) => string,
): IdentityField[] {
  const fields: IdentityField[] = [
    { label: 'Full Name', value: me?.technician?.name ?? session.userName, icon: 'User' },
    { label: 'Role', value: session.roleLabel, icon: 'Briefcase' },
    ...(session.email ? [{ label: 'Email', value: session.email, icon: 'Mail' }] : []),
  ]
  if (me?.technician) {
    if (me.technician.specialty) fields.push({ label: 'Specialty', value: me.technician.specialty, icon: 'Award' })
    fields.push({
      label: 'Rating',
      value: me.technician.rating === null ? t('Not rated yet') : me.technician.rating.toFixed(1),
      icon: 'Star',
    })
    fields.push({ label: 'Active Jobs', value: String(me.technician.activeJobs), icon: 'Briefcase' })
  }
  return fields
}

export function IdentityCard({ title, fields }: { title: string; fields: IdentityField[] }) {
  const { t } = usePreferences()
  return (
    <Card className="rounded-2xl p-6 shadow-sm">
      <div className="mb-4 flex items-center gap-2">
        <span className="flex rounded-lg bg-tint-blue p-1.5 text-salis-blue" aria-hidden>
          <Icon name="User" size={16} />
        </span>
        <h2 className="text-sm font-semibold text-heading">{title}</h2>
      </div>
      <div className="grid gap-4">
        {fields.map((f) => (
          <div key={f.label} className="flex items-center justify-between border-b border-border/50 pb-3 last:border-0 last:pb-0">
            <div className="flex items-center gap-2">
              <Icon name={f.icon} size={14} className="text-muted" />
              <span className="text-sm text-muted">{t(f.label)}</span>
            </div>
            <span className="text-sm font-medium text-heading">{f.value}</span>
          </div>
        ))}
      </div>
    </Card>
  )
}

/** Phone and emergency contact — the technician's own, and the only fields
 *  they may change. Disabled (with the reason) when there is no server or the
 *  account is not linked to a technician record. */
export function ContactForm({
  me,
  live,
  onSave,
  busy,
  error,
  saved,
}: {
  me: TechnicianProfileMe | undefined
  live: boolean
  onSave: (input: TechnicianProfileInput) => void
  busy: boolean
  error: unknown
  saved: boolean
}) {
  const { t } = usePreferences()
  const [phone, setPhone] = useState('')
  const [contactName, setContactName] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const profile = me?.profile ?? null
  useEffect(() => {
    setPhone(profile?.phone ?? '')
    setContactName(profile?.emergencyContactName ?? '')
    setContactPhone(profile?.emergencyContactPhone ?? '')
  }, [profile])

  const editable = live && me?.linked === true
  const failure = errorText(error)
  const fieldError = (field: string) => (failure?.field === field ? failure.message : null)

  const save = () => {
    const input: TechnicianProfileInput = {}
    const norm = (v: string) => (v.trim() === '' ? null : v.trim())
    if (norm(phone) !== (profile?.phone ?? null)) input.phone = norm(phone)
    if (norm(contactName) !== (profile?.emergencyContactName ?? null)) input.emergencyContactName = norm(contactName)
    if (norm(contactPhone) !== (profile?.emergencyContactPhone ?? null)) input.emergencyContactPhone = norm(contactPhone)
    onSave(input)
  }

  return (
    <Card className="rounded-2xl p-6 shadow-sm">
      <div className="mb-4 flex items-center gap-2">
        <span className="flex rounded-lg bg-tint-orange p-1.5 text-salis-orange-ink" aria-hidden>
          <Icon name="Phone" size={16} />
        </span>
        <h2 className="text-sm font-semibold text-heading">{t('Contact & emergency contact')}</h2>
      </div>
      {!live ? (
        <ReadOnlyNotice className="mb-3" message={t('Saving your contact details needs a live server')} />
      ) : null}
      {live && me && !me.linked ? (
        <ReadOnlyNotice className="mb-3" message={t('Your account is not linked to a technician record')} />
      ) : null}
      <div className="flex flex-col gap-3">
        <Row id="tp-phone" label={t('Phone')} error={fieldError('phone')}>
          <Input id="tp-phone" type="tel" dir="ltr" value={phone} disabled={!editable} onChange={(e) => setPhone(e.target.value)} />
        </Row>
        <Row id="tp-ec-name" label={t('Emergency contact')} error={fieldError('emergencyContactName')}>
          <Input id="tp-ec-name" value={contactName} disabled={!editable} onChange={(e) => setContactName(e.target.value)} />
        </Row>
        <Row id="tp-ec-phone" label={t('Emergency contact phone')} error={fieldError('emergencyContactPhone')}>
          <Input
            id="tp-ec-phone"
            type="tel"
            dir="ltr"
            value={contactPhone}
            disabled={!editable}
            onChange={(e) => setContactPhone(e.target.value)}
          />
        </Row>
        {failure && !['phone', 'emergencyContactName', 'emergencyContactPhone'].includes(failure.field ?? '') ? (
          <p role="alert" className="text-[13px] font-medium text-salis-orange-ink">{failure.message}</p>
        ) : null}
        {saved && !failure ? (
          <p role="status" className="text-[13px] font-medium text-salis-blue">{t('Saved')}</p>
        ) : null}
        <div>
          <Button disabled={!editable || busy} onClick={save}>
            <Icon name="Save" size={15} />
            {t('Save')}
          </Button>
        </div>
      </div>
    </Card>
  )
}

function Row({ id, label, error, children }: { id: string; label: string; error: string | null; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[12.5px] font-semibold text-heading">{label}</label>
      {children}
      {error ? <p role="alert" className="text-[12.5px] font-medium text-salis-orange-ink">{error}</p> : null}
    </div>
  )
}

/** The last few punches — the technician's own, by RLS — as a small strip.
 *  Worked minutes only for closed shifts; an open one says so.
 *
 *  The read has its own states: a failed read is not "no time entries" (that
 *  would tell a technician their shifts are missing), so it shows an error with
 *  a retry, and the screen supplies what an answered, empty read says. */
export function AttendanceStrip({
  rows,
  loading,
  error,
  onRetry,
  empty,
}: {
  rows: readonly TimeClockEntryRow[]
  loading: boolean
  error: boolean
  onRetry: () => void
  empty: ReactNode
}) {
  const { t } = usePreferences()
  const counted = rows.filter((r) => r.status !== 'voided')
  return (
    <Card className="rounded-2xl p-6 shadow-sm">
      <div className="mb-3 flex items-center gap-2">
        <span className="flex rounded-lg bg-tint-blue p-1.5 text-salis-blue" aria-hidden>
          <Icon name="CalendarCheck" size={16} />
        </span>
        <h2 className="text-sm font-semibold text-heading">{t('Recent attendance')}</h2>
      </div>
      {loading ? (
        <Loading inline label="Loading attendance..." />
      ) : error ? (
        <ErrorState title={t('Attendance could not be loaded')} onRetry={onRetry} />
      ) : counted.length === 0 ? (
        empty
      ) : (
        <ul className="flex flex-col gap-1.5">
          {counted.map((r) => (
            <li key={r._id ?? r.clockInAt} className="flex items-center justify-between text-[13px]">
              <span className="font-mono text-body" dir="ltr">{r.workDate}</span>
              <span className="font-mono text-heading" dir="ltr">
                {r.workedMinutes === null ? t('In progress') : formatHm(r.workedMinutes)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

/** Certificates are kept on My training, where HR's record of them is read.
 *  This card points there rather than restating them. */
export function CertificationsNote({ title }: { title: string }) {
  const { t } = usePreferences()
  const navigate = useNavigate()
  return (
    <Card className="rounded-2xl p-6 shadow-sm">
      <div className="mb-4 flex items-center gap-2">
        <span className="flex rounded-lg bg-tint-blue p-1.5 text-salis-blue" aria-hidden>
          <Icon name="Award" size={16} />
        </span>
        <h2 className="text-sm font-semibold text-heading">{t(title)}</h2>
      </div>
      <EmptyState
        icon="Award"
        title="My certificates and training"
        description="Certificates and training recorded for you by HR are on their own page."
        primaryAction={{ label: 'Open my certificates', onClick: () => navigate('/my-training') }}
      />
    </Card>
  )
}
