import { useEffect, useState } from 'react'
import { DeleteAccountSection } from '@/components/account/DeleteAccount'
import { SignInNumberCard } from '@/components/account/SignInNumber'
import { TwoStepSignInCard } from '@/components/account/TwoStepSignIn'
import { Avatar } from '@/components/ui/Avatar'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { useToast } from '@/components/ui/Toast'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { AccountPreferencesCard } from '@/screens/settings/AccountPreferences'

/** The server's own `MIN_PASSWORD_LENGTH` (`server/src/auth/password.ts`) —
 *  checking a shorter one here would pass a form the server then 400s. */
const MIN_PW = 12

function validatePassword(t: (s: string) => string, current: string, next: string, confirm: string) {
  const errors: { current?: string; next?: string; confirm?: string } = {}
  if (!current) errors.current = t('Required')
  if (!next) errors.next = t('Required')
  else if (next.length < MIN_PW) errors.next = t(`At least ${MIN_PW} characters`)
  if (!confirm) errors.confirm = t('Required')
  else if (confirm !== next) errors.confirm = t('Passwords do not match')
  return errors
}

type PwErrors = { current?: string; next?: string; confirm?: string }
type PwKey = keyof PwErrors

/** The three Change Password fields, shared by the desktop and phone layouts.
 *
 *  `autoComplete` tells a password manager which field is which: it fills the
 *  saved password into Current only, and offers to generate and save into New
 *  and Confirm. Each field's error is tied to it with `aria-describedby`, so a
 *  screen reader reads the reason with the field rather than a stray line. */
function PasswordFields({
  idPrefix,
  values,
  errors,
  onChange,
  onConfirmBlur,
}: {
  idPrefix: string
  values: Record<PwKey, string>
  errors: PwErrors
  onChange: (key: PwKey, value: string) => void
  onConfirmBlur: () => void
}) {
  const { t } = usePreferences()
  const fields: { key: PwKey; id: string; label: string; autoComplete: string }[] = [
    { key: 'current', id: `${idPrefix}current-pw`, label: t('Current Password'), autoComplete: 'current-password' },
    { key: 'next', id: `${idPrefix}new-pw`, label: t('New Password'), autoComplete: 'new-password' },
    { key: 'confirm', id: `${idPrefix}confirm-pw`, label: t('Confirm Password'), autoComplete: 'new-password' },
  ]
  return (
    <>
      {fields.map(({ key, id, label, autoComplete }) => {
        const error = errors[key]
        return (
          <div key={key} className="flex flex-col gap-1.5">
            <label htmlFor={id} className="font-action text-xs font-medium text-body">{label}</label>
            <Input
              id={id}
              type="password"
              autoComplete={autoComplete}
              placeholder="••••••••"
              value={values[key]}
              onChange={(e) => onChange(key, e.target.value)}
              onBlur={key === 'confirm' ? onConfirmBlur : undefined}
              invalid={Boolean(error)}
              aria-describedby={error ? `${id}-error` : undefined}
            />
            {error ? <span id={`${id}-error`} className="text-[11px] text-salis-orange-ink">{error}</span> : null}
          </div>
        )
      })}
    </>
  )
}

export function Profile() {
  const { t } = usePreferences()
  const { userName, roleLabel, user, live, status, updateProfile, changePassword } = useSession()
  const isMobile = useIsMobile()
  const toast = useToast()

  const [fullName, setFullName] = useState(userName)
  const [email] = useState(user?.email ?? '')

  /* `userName` arrives asynchronously on a live build — the session is
   * still bootstrapping (exchanging the stored refresh token) on this
   * component's first render, so the `useState` initialiser above captures
   * whatever placeholder is available at that instant, never the real name.
   * This is what keeps the field in sync once the session resolves. */
  useEffect(() => setFullName(userName), [userName])
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pwErrors, setPwErrors] = useState<PwErrors>({})
  const [busy, setBusy] = useState(false)
  /* A save the server did not accept for a reason the user cannot fix on a
   * field — the network, a 5xx. Shown in place with a retry of the same save
   * rather than only as a toast that is gone before it is read (BLK-013 pack
   * U). A refused password stays on its field instead. */
  const [saveError, setSaveError] = useState<string | null>(null)

  const pwValues = { current: currentPassword, next: newPassword, confirm: confirmPassword }
  const setPw = (key: PwKey, value: string) =>
    (key === 'current' ? setCurrentPassword : key === 'next' ? setNewPassword : setConfirmPassword)(value)

  /** A mismatched confirmation is said as soon as the user leaves the field,
   *  not only after Save; a matching one clears that error. An empty field
   *  is left alone until Save — leaving it is not yet a mistake. */
  function checkConfirmation() {
    if (!confirmPassword || !newPassword) return
    const mismatch = confirmPassword !== newPassword
    setPwErrors((errors) => ({ ...errors, confirm: mismatch ? t('Passwords do not match') : undefined }))
  }

  /** Neither field can silently no-op: a demo build (`!live`) has no account
   *  to change either against, so both say so up front rather than the
   *  button pretending to work and then failing per-field. */
  function refuseDemoBuild() {
    toast.show({
      title: t('Not available on this deployment'),
      description: t('Set the API URL to update your profile or password.'),
      error: true,
    })
  }

  /** The profile's own save: the display name, nothing else. */
  async function handleSave() {
    if (!live) return refuseDemoBuild()
    setBusy(true)
    setSaveError(null)
    try {
      if (fullName.trim() !== userName) {
        const result = await updateProfile(fullName)
        if (!result.ok) {
          setSaveError(result.message)
          toast.show({ title: t('Could not save your name'), description: result.message, error: true })
          return
        }
      }
      toast.show({ title: t('Profile updated'), description: t('Your changes have been saved.') })
    } finally {
      setBusy(false)
    }
  }

  /** The password's own submit, scoped to its card: a credential change is a
   *  security action, not a profile edit, and it gets the button that names
   *  it. */
  async function handleChangePassword() {
    if (!live) return refuseDemoBuild()

    const errors = validatePassword(t, currentPassword, newPassword, confirmPassword)
    setPwErrors(errors)
    if (Object.keys(errors).length > 0) {
      toast.show({ title: t('Validation error'), description: t('Please fix the highlighted fields.'), error: true })
      return
    }

    setBusy(true)
    setSaveError(null)
    try {
      const result = await changePassword(currentPassword, newPassword)
      if (!result.ok) {
        setPwErrors(result.field ? { [result.field === 'current' ? 'current' : 'next']: result.message } : {})
        if (!result.field) setSaveError(result.message)
        toast.show({ title: t('Could not change your password'), description: result.message, error: true })
        return
      }
      /* changePassword already ended the session -- every credential it
       * revoked included this one. There is nothing left to clear locally;
       * RequireAccess routes the now-signed-out session to /login on its
       * own re-render. */
      toast.show({
        title: t('Password changed'),
        description: t('Password updated. Every device has been signed out.'),
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setPwErrors({})
    } finally {
      setBusy(false)
    }
  }

  /* The session is still being established on an API build: nothing on this
   * screen is known yet, so it says so rather than rendering a blank form. */
  if (status === 'loading') {
    return <Loading label="Loading your profile..." />
  }

  /* A demo build has no account behind the picked role — say so up front,
   * before anyone fills the form, rather than only on Save. */
  const noAccount = !live ? (
    <Card className="rounded-2xl p-4">
      <EmptyState
        icon="UserCircle"
        title={t('No account on this deployment')}
        description={t('This build has no API, so there is no account to edit. Profile and password changes need the API.')}
      />
    </Card>
  ) : null

  const saveFailed = saveError ? (
    <Card className="rounded-2xl p-4">
      <ErrorState
        title={t('Your changes were not saved')}
        description={saveError}
        onRetry={() => void handleSave()}
      />
    </Card>
  ) : null

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-salis-gradient text-white shadow-[0_8px_20px_rgba(10,94,215,.25)]">
            <Icon name="User" size={24} />
          </span>
          <div>
            <h1 className="font-display text-xl font-black text-heading">{t('Profile')}</h1>
            <p className="mt-0.5 text-xs text-muted">{t('Manage your account')}</p>
          </div>
        </div>
        {noAccount}
        {saveFailed}

        <Card className="rounded-2xl p-4">
          <div className="mb-4 flex items-center gap-3">
            <Avatar name={userName} size={56} />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-heading">{userName}</p>
              <p className="text-xs text-muted">{t('Role')}: {roleLabel}</p>
            </div>
          </div>
          <div className="divide-y divide-border">
            <div className="py-2">
              <MobileCardHeader title={t('Full Name')} />
              <MobileCardRow value={fullName || '—'} />
            </div>
            <div className="py-2">
              <MobileCardHeader title={t('Email')} />
              <MobileCardRow value={<span dir="ltr">{email || '—'}</span>} />
            </div>
          </div>
        </Card>

        <Card className="rounded-2xl p-4">
          <h2 className="mb-3 text-base font-bold text-heading">{t('Change Password')}</h2>
          <div className="flex flex-col gap-3">
            <PasswordFields
              idPrefix="m-"
              values={pwValues}
              errors={pwErrors}
              onChange={setPw}
              onConfirmBlur={checkConfirmation}
            />
          </div>
          <Button className="mt-3 self-end" onClick={() => void handleChangePassword()} disabled={busy}>
            <Icon name="KeyRound" size={16} />
            {t('Change Password')}
          </Button>
        </Card>

        <TwoStepSignInCard compact />

        <SignInNumberCard compact />

        <Button className="self-end" onClick={() => void handleSave()} disabled={busy}>
          <Icon name="Check" size={16} />
          {t('Save Changes')}
        </Button>

        <AccountPreferencesCard compact />

        <DeleteAccountSection compact />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" style={{ maxWidth: 640 }}>
      <h1 className="font-display text-[30px] font-black text-heading">{t('Profile')}</h1>
      {noAccount}
      {saveFailed}

      <Card className="rounded-2xl p-6">
        <div className="mb-5 flex items-center gap-4">
          <Avatar name={userName} size={64} />
          <div>
            <p className="text-base font-bold text-heading">{userName}</p>
            <p className="mt-0.5 text-[13px] text-muted">{t('Role')}: {roleLabel}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="profile-name" className="font-action text-xs font-medium text-body">{t('Full Name')}</label>
            <Input
              id="profile-name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="profile-email" className="font-action text-xs font-medium text-body">{t('Email')}</label>
            <Input
              id="profile-email"
              dir="ltr"
              value={email}
              readOnly
            />
          </div>
        </div>
      </Card>

      <Card className="rounded-2xl p-6">
        <h2 className="mb-4 text-base font-bold text-heading">{t('Change Password')}</h2>
        <div className="flex flex-col gap-3.5">
          <PasswordFields
            idPrefix=""
            values={pwValues}
            errors={pwErrors}
            onChange={setPw}
            onConfirmBlur={checkConfirmation}
          />
        </div>
        <Button className="mt-3.5 self-end" onClick={() => void handleChangePassword()} disabled={busy}>
          <Icon name="KeyRound" size={16} />
          {t('Change Password')}
        </Button>
      </Card>

      <TwoStepSignInCard />

      <SignInNumberCard />

      <Button className="self-end" onClick={() => void handleSave()} disabled={busy}>
        <Icon name="Check" size={16} />
        {t('Save Changes')}
      </Button>

      <AccountPreferencesCard />

      <DeleteAccountSection />
    </div>
  )
}
