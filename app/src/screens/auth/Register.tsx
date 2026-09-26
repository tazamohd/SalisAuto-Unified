import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { cn } from '@/lib/cn'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { AuthLayout, BrandMark } from '@/components/shell/AuthLayout'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { useSession } from '@/providers/SessionProvider'
import { destinationFor } from '@/data/rbac'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** The server's `MIN_PASSWORD_LENGTH`. Checked here so the form refuses what
 *  the API would refuse, rather than sending it and translating a 400 back into
 *  the field it came from. The server checks again regardless — this is a
 *  courtesy, not the rule. */
const MIN_PASSWORD_LENGTH = 12

interface FieldErrors {
  name?: string
  email?: string
  phone?: string
  password?: string
  confirmPassword?: string
  agreed?: string
}

export function validateRegister(values: {
  name: string
  email: string
  phone: string
  password: string
  confirmPassword: string
  agreed: boolean
}): FieldErrors {
  const errors: FieldErrors = {}
  if (!values.name.trim()) errors.name = 'Please enter your name.'
  if (!values.email.trim()) errors.email = 'Please enter your email address.'
  else if (!EMAIL_RE.test(values.email.trim())) errors.email = 'Please enter a valid email address.'
  if (!values.phone.trim()) errors.phone = 'Please enter your phone number.'
  if (!values.password) errors.password = 'Please enter a password.'
  else if (values.password.length < MIN_PASSWORD_LENGTH)
    errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`
  if (!values.confirmPassword) errors.confirmPassword = 'Please confirm your password.'
  else if (values.password && values.confirmPassword !== values.password) errors.confirmPassword = 'Passwords do not match.'
  if (!values.agreed) errors.agreed = 'You must agree to the Terms & Privacy Policy.'
  return errors
}

/** Registration form — name, email, phone, password.
 *
 *  It creates an account for real, in both modes. Live, it posts
 *  `/auth/register`, which creates an organization, its main branch and one
 *  `owner` — the registrant owns the workshop they just created and nothing
 *  else. In mock mode there is no server to own any of that, so the identity is
 *  kept in `localStorage` (see `data/demo-accounts.ts`) and signs in with the
 *  shared demo password, which the screen says rather than implies.
 *
 *  Either way the form signs the new account in and lands it on the role's own
 *  destination, because a sign-up that ends by asking you to sign in is two
 *  flows wearing one coat. */
export function Register() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const toast = useToast()
  const navigate = useNavigate()
  const { register, live } = useSession()
  const [busy, setBusy] = useState(false)

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})

  async function submit(event: FormEvent) {
    event.preventDefault()
    const found = validateRegister({ name, email, phone, password, confirmPassword, agreed })
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setBusy(true)
    const result = await register({ name, email, password, phone })
    setBusy(false)

    if (!result.ok) {
      /* A refusal the server attributes to a field is shown *on* that field;
       * anything else is a toast, because there is nowhere better for it. */
      if (result.field === 'email' || result.field === 'password') {
        setErrors({ [result.field]: result.message })
        return
      }
      toast.show({ title: t('Registration failed'), description: result.message, error: true })
      return
    }

    toast.show({
      title: t('Account created'),
      description: live
        ? t('You are signed in as the owner of your new workshop.')
        : t('Signed in. Your demo account uses the shared demo password.'),
    })
    navigate(destinationFor(result.role), { replace: true })
  }

  return (
    <AuthLayout className={isMobile ? 'mx-auto max-w-full' : 'mx-auto max-w-[460px]'}>
      <div className="rounded-2xl border border-border bg-[color-mix(in_srgb,var(--surface-card)_85%,transparent)] shadow-lg backdrop-blur-[24px]">
        <div className={`flex flex-col items-center gap-2 pb-0 ${isMobile ? 'p-4' : 'p-6'}`}>
          <BrandMark width={isMobile ? 90 : 110} />
          <h2 className={`font-display font-bold text-heading ${isMobile ? 'text-lg' : 'text-xl'}`}>{t('Create Account')}</h2>
        </div>

        <form onSubmit={(event) => void submit(event)} className={`flex flex-col gap-3.5 ${isMobile ? 'p-4' : 'p-6'}`}>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="reg-name"
              className="font-action text-xs font-medium tracking-[.025em] text-heading"
            >
              {t('Full Name')}
            </label>
            <Input
              id="reg-name"
              autoComplete="name"
              placeholder={t('Full Name')}
              value={name}
              onChange={(e) => setName(e.target.value)}
              icon={<Icon name="User" size={20} />}
              invalid={!!errors.name}
              aria-describedby={errors.name ? 'reg-name-error' : undefined}
            />
            {errors.name && <p id="reg-name-error" className="text-xs text-salis-orange-ink">{t(errors.name)}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="reg-email"
              className="font-action text-xs font-medium tracking-[.025em] text-heading"
            >
              {t('Email')}
            </label>
            <Input
              id="reg-email"
              type="email"
              autoComplete="email"
              placeholder="your@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              icon={<Icon name="Mail" size={20} />}
              dir="ltr"
              invalid={!!errors.email}
              aria-describedby={errors.email ? 'reg-email-error' : undefined}
            />
            {errors.email && <p id="reg-email-error" className="text-xs text-salis-orange-ink">{t(errors.email)}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="reg-phone"
              className="font-action text-xs font-medium tracking-[.025em] text-heading"
            >
              {t('Phone')}
            </label>
            <Input
              id="reg-phone"
              type="tel"
              autoComplete="tel"
              placeholder="+966 5X XXX XXXX"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              icon={<Icon name="Phone" size={20} />}
              dir="ltr"
              className="font-mono text-[13px]"
              invalid={!!errors.phone}
              aria-describedby={errors.phone ? 'reg-phone-error' : undefined}
            />
            {errors.phone && <p id="reg-phone-error" className="text-xs text-salis-orange-ink">{t(errors.phone)}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="reg-pw"
              className="font-action text-xs font-medium tracking-[.025em] text-heading"
            >
              {t('Password')}
            </label>
            <Input
              id="reg-pw"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              icon={<Icon name="Lock" size={20} />}
              dir="ltr"
              invalid={!!errors.password}
              aria-describedby={errors.password ? 'reg-pw-error' : undefined}
              trailing={
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={t('Toggle password visibility')}
                  className="flex cursor-pointer border-none bg-transparent p-0 text-muted focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
                >
                  <Icon name={showPassword ? 'EyeOff' : 'Eye'} size={20} />
                </button>
              }
            />
            {errors.password && <p id="reg-pw-error" className="text-xs text-salis-orange-ink">{t(errors.password)}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="reg-confirm"
              className="font-action text-xs font-medium tracking-[.025em] text-heading"
            >
              {t('Confirm Password')}
            </label>
            <Input
              id="reg-confirm"
              type={showConfirm ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              icon={<Icon name="Lock" size={20} />}
              dir="ltr"
              invalid={!!errors.confirmPassword}
              aria-describedby={errors.confirmPassword ? 'reg-confirm-error' : undefined}
              trailing={
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label={t('Toggle password visibility')}
                  className="flex cursor-pointer border-none bg-transparent p-0 text-muted focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
                >
                  <Icon name={showConfirm ? 'EyeOff' : 'Eye'} size={20} />
                </button>
              }
            />
            {errors.confirmPassword && <p id="reg-confirm-error" className="text-xs text-salis-orange-ink">{t(errors.confirmPassword)}</p>}
          </div>

          <button
            type="button"
            role="checkbox"
            aria-checked={agreed}
            onClick={() => setAgreed((v) => !v)}
            className="flex cursor-pointer items-center gap-2 border-none bg-transparent p-0 font-action text-[13px] text-body focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
          >
            <span
              className={cn(
                'inline-flex h-[18px] w-[18px] flex-shrink-0 items-center justify-center rounded-[4px] transition-all duration-150',
                agreed
                  ? 'border-none bg-salis-gradient text-white'
                  : 'border-[1.5px] border-border-strong bg-inset text-transparent'
              )}
            >
              <Icon name="Check" size={12} strokeWidth={3} />
            </span>
            <span>{t('I agree to the Terms & Privacy Policy')}</span>
          </button>
          {errors.agreed && <p className="text-xs text-salis-orange-ink">{t(errors.agreed)}</p>}

          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? t('Creating your account…') : t('Register')}
          </Button>

          <p className="text-center font-action text-sm text-muted">
            {t('Already have an account?')}{' '}
            <Link to="/login" className="font-semibold">
              {t('Sign In')}
            </Link>
          </p>
        </form>
      </div>
    </AuthLayout>
  )
}
