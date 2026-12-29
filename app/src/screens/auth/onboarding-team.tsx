import { NotAvailable } from '@/components/shell/NotAvailable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { createStaff, type StaffRole } from '@/screens/admin/api'
import { EnglishPair } from './EnglishPair'
import { PAIR } from './onboarding-fields'
import { saveFailureKey } from './onboarding-parts'

/** The roles this step offers, from the server's own `STAFF_ROLES` allowlist.
 *  The board draws advisor, technician, cashier and manager; the account
 *  model has no cashier role, and front desk is the role that takes payment
 *  at the counter. */
export const TEAM_ROLES: readonly { value: StaffRole; label: string }[] = [
  { value: 'advisor', label: 'Service advisor' },
  { value: 'technician', label: 'Technician' },
  { value: 'frontdesk', label: 'Front desk' },
  { value: 'manager', label: 'Branch manager' },
]

export interface TeamMember {
  id: string
  name: string
  email: string
  role: StaffRole
  status: 'draft' | 'sent' | 'failed'
  /** English source key for why this row was refused. */
  problem?: string
}

const ROW_LABEL = 'flex min-w-0 flex-col gap-1 text-xs font-medium text-muted'

let nextId = 0
export const blankMember = (): TeamMember => ({
  id: `member-${(nextId += 1)}`,
  name: '',
  email: '',
  role: 'technician',
  status: 'draft',
})

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const isBlank = (m: TeamMember) => !m.name.trim() && !m.email.trim()

/** Why a filled row cannot be sent yet, or null when it can. */
function rowProblem(m: TeamMember): string | null {
  if (!m.name.trim()) return 'Enter a name.'
  if (!EMAIL_SHAPE.test(m.email.trim())) return 'Enter a valid email address.'
  return null
}

/** Sends every filled, unsent row as an invitation (`POST /admin/staff`,
 *  `mode: 'invite'` — the Users & Teams write path). Returns the rows with
 *  their outcome, and whether the step may move on: it may when nothing was
 *  filled in, or when every filled row is now sent. */
export async function sendInvites(members: TeamMember[]): Promise<{ members: TeamMember[]; done: boolean }> {
  const out: TeamMember[] = []
  for (const member of members) {
    if (isBlank(member) || member.status === 'sent') {
      out.push(member)
      continue
    }
    const problem = rowProblem(member)
    if (problem) {
      out.push({ ...member, status: 'failed', problem })
      continue
    }
    try {
      await createStaff({ name: member.name.trim(), email: member.email.trim(), role: member.role, mode: 'invite' })
      out.push({ ...member, status: 'sent', problem: undefined })
    } catch (error) {
      out.push({ ...member, status: 'failed', problem: inviteFailureKey(error) })
    }
  }
  return { members: out, done: out.every((m) => isBlank(m) || m.status === 'sent') }
}

function inviteFailureKey(error: unknown): string {
  const status = (error as { status?: number } | null)?.status
  if (status === 409) return 'That email address already has an account in this workshop.'
  if (status === 503) return 'The invitation could not be delivered: no email provider is configured on this server.'
  return saveFailureKey(error)
}

/** The board's team step: one row per person, add and remove, sent as
 *  invitations by email. The board's WhatsApp invite channel has no provider
 *  and is drawn as not available; so is the whole list when this session
 *  cannot create accounts (no live server, or not signed in). */
export function TeamStep({
  enabled,
  members,
  onChange,
}: {
  enabled: boolean
  members: TeamMember[]
  onChange: (next: TeamMember[]) => void
}) {
  const { t } = usePreferences()
  const update = (id: string, patch: Partial<TeamMember>) =>
    onChange(members.map((m) => (m.id === id ? { ...m, ...patch, status: m.status === 'sent' ? 'sent' : 'draft', problem: undefined } : m)))

  return (
    <div className="flex flex-col gap-4">
      {enabled ? (
        <>
          <ul className="m-0 flex list-none flex-col gap-3 p-0" aria-label={t('Team members')}>
            {members.map((m, index) => {
              const sent = m.status === 'sent'
              const label = m.name.trim() || `${t('Member')} ${index + 1}`
              return (
                <li key={m.id} className={cn('flex flex-col gap-2 rounded-lg border p-3', m.status === 'failed' ? 'border-salis-orange' : 'border-border')}>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
                    <label className={ROW_LABEL}>
                      {t('Name')}
                      <Input aria-label={t('Name')} value={m.name} disabled={sent} onChange={(e) => update(m.id, { name: e.target.value })} />
                    </label>
                    <label className={ROW_LABEL}>
                      {t('Email')}
                      <Input aria-label={t('Email')} type="email" dir="ltr" value={m.email} disabled={sent} onChange={(e) => update(m.id, { email: e.target.value })} />
                    </label>
                    <label className={ROW_LABEL}>
                      {t('Role')}
                      <select
                        aria-label={t('Role')}
                        value={m.role}
                        disabled={sent}
                        onChange={(e) => update(m.id, { role: e.target.value as StaffRole })}
                        className="h-11 rounded border border-border bg-inset px-3 text-sm text-heading"
                      >
                        {TEAM_ROLES.map((r) => (
                          <option key={r.value} value={r.value}>
                            {t(r.label)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      aria-label={`${t('Remove')}: ${label}`}
                      disabled={sent}
                      onClick={() => onChange(members.filter((x) => x.id !== m.id))}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-card text-muted hover:bg-blue-tint disabled:cursor-not-allowed disabled:bg-chip focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
                    >
                      <Icon name="X" size={18} aria-hidden />
                    </button>
                  </div>
                  {sent ? (
                    <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-salis-blue-ink">
                      <Icon name="Check" size={14} strokeWidth={3} aria-hidden />
                      {t('Invitation sent by email')}
                    </span>
                  ) : null}
                  {m.status === 'failed' && m.problem ? (
                    <span role="alert" className="text-[13px] text-orange-ink">
                      {t(m.problem)}
                    </span>
                  ) : null}
                </li>
              )
            })}
          </ul>
          <button
            type="button"
            onClick={() => onChange([...members, blankMember()])}
            className="inline-flex h-11 items-center gap-2 self-start rounded-lg border border-dashed border-salis-blue bg-transparent px-4 text-sm font-semibold text-salis-blue-ink hover:bg-blue-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
          >
            <Icon name="UserPlus" size={16} aria-hidden />
            <span>
              {t('Add member')}
              <EnglishPair text={PAIR['Add member'].en} ar={PAIR['Add member'].ar} inline />
            </span>
          </button>
          <span className="text-[13px] text-muted">
            {t('Each member gets an email invitation to set a password. You can skip this step.')}
          </span>
        </>
      ) : (
        <NotAvailable
          title="Invite your team"
          reason="Invitations are created by the server for a signed-in owner. Sign in on the live server to invite your team, or add staff later from Users and teams."
        />
      )}
      <NotAvailable
        title="WhatsApp invite"
        reason="No WhatsApp provider is configured, so invitations cannot be sent by WhatsApp."
      />
    </div>
  )
}
