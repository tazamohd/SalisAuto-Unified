/** The two invitation drawers of the portal: a workshop into the network
 *  (INSNetwork.Web) and a colleague into the team (INSSettings.Web). Both are
 *  440 px side panels with one orange action; a failed check names the field
 *  and the write is not made. */
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Drawer } from '@/components/ui/Drawer'
import { Input } from '@/components/ui/Input'
import { Toggle } from '@/components/ui/Toggle'
import type { InsStaffRole, InsWorkshopInviteDraft } from '@/data/repository/rows-insurer-portal'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useUndoToast } from '@/screens/control-room/parts'
import { useInsActions } from './data'
import { useInsText } from './text-insurer'

const ROLES: readonly InsStaffRole[] = ['reviewer', 'surveyor', 'finance', 'manager']
const AGREEMENTS: readonly InsWorkshopInviteDraft['agreement'][] = ['network_rates', 'special_rates']

export function InsWorkshopDrawer({ open, onClose, defaultName }: { open: boolean; onClose: () => void; defaultName: string }) {
  const { t } = usePreferences()
  const say = useUndoToast()
  const { inviteWorkshop } = useInsActions()
  const [name, setName] = useState(defaultName)
  const [agreement, setAgreement] = useState<InsWorkshopInviteDraft['agreement']>('network_rates')
  const [allowAlternative, setAllowAlternative] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!name.trim()) return setError(t('Write the workshop’s name.'))
    setError(null)
    try {
      const done = await inviteWorkshop.mutateAsync({ name, agreement, allowAlternativeParts: allowAlternative })
      say(t('Invitation sent to the workshop on Salis'), done.undo)
      onClose()
    } catch {
      setError(t('The invitation was not sent. Try again.'))
    }
  }

  return (
    <Drawer open={open} onClose={onClose} title={t('Invite a workshop to the network')} width="w-full desktop:w-[440px]">
      <form onSubmit={submit} noValidate className="flex flex-col gap-3.5">
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-heading">{t('Workshop name or registration')}</span>
          <Input value={name} onChange={(e) => setName(e.target.value)} aria-invalid={error !== null || undefined} maxLength={120} />
        </label>

        <span className="text-[13px] font-semibold text-heading">{t('Type of agreement')}</span>
        <ChipGroup label={t('Type of agreement')}>
          {AGREEMENTS.map((code) => (
            <Chip
              key={code}
              label={code === 'network_rates' ? t('Network prices') : t('Special prices')}
              selected={agreement === code}
              onToggle={() => setAgreement(code)}
            />
          ))}
        </ChipGroup>

        <div className="flex min-h-[52px] items-center justify-between gap-3">
          <span className="text-sm font-semibold text-heading">{t('Allow alternative parts')}</span>
          <Toggle on={allowAlternative} onToggle={() => setAllowAlternative((on) => !on)} label={t('Allow alternative parts')} />
        </div>

        {error ? (
          <p role="alert" className="m-0 text-sm font-semibold text-orange-ink">
            {error}
          </p>
        ) : null}

        <Button type="submit" variant="primary" size="lg" loading={inviteWorkshop.isPending} className="w-full">
          {t('Send the invitation')}
        </Button>
      </form>
    </Drawer>
  )
}

export function InsStaffDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = usePreferences()
  const text = useInsText()
  const say = useUndoToast()
  const { inviteStaff } = useInsActions()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<InsStaffRole>('reviewer')
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!name.trim()) return setError(t('Write the colleague’s name.'))
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError(t('Give a work email address.'))
    setError(null)
    try {
      const done = await inviteStaff.mutateAsync({ name, email, role })
      say(t('Invitation sent'), done.undo)
      setName('')
      setEmail('')
      setRole('reviewer')
      onClose()
    } catch {
      setError(t('The invitation was not sent. Try again.'))
    }
  }

  return (
    <Drawer open={open} onClose={onClose} title={t('Invite a colleague')} width="w-full desktop:w-[440px]">
      <form onSubmit={submit} noValidate className="flex flex-col gap-3.5">
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-heading">{t('Name')}</span>
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-heading">{t('Staff email')}</span>
          <Input dir="ltr" type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={160} />
        </label>

        <span className="text-[13px] font-semibold text-heading">{t('Role')}</span>
        <ChipGroup label={t('Role')}>
          {ROLES.map((code) => (
            <Chip key={code} label={text.role(code)} selected={role === code} onToggle={() => setRole(code)} />
          ))}
        </ChipGroup>

        {error ? (
          <p role="alert" className="m-0 text-sm font-semibold text-orange-ink">
            {error}
          </p>
        ) : null}

        <Button type="submit" variant="primary" size="lg" loading={inviteStaff.isPending} className="w-full">
          {t('Send the invitation')}
        </Button>
      </form>
    </Drawer>
  )
}
