import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { isCrNumber, normalizeCrNumber } from '@contract/primitives'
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
import { STORAGE_KEYS, clearSession, writeSession } from '@/lib/storage'
import { ORGANIZATION_KINDS, type OrganizationKind } from '@/data/organization-kinds'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** The kind named in `?kind=`, when it is one this form registers. The
 *  public site's per-industry registration pages link here with it, so a
 *  fleet operator arrives with "Fleet operator" already chosen. Anything
 *  else — missing, misspelt, or a kind that does not exist — falls back to
 *  `garage`, the form's own default; the visitor can still change it. */
export function kindFromQuery(value: string | null): OrganizationKind {
  return value && (ORGANIZATION_KINDS as readonly string[]).includes(value) ? (value as OrganizationKind) : 'garage'
}

/** What the form says for each kind of business it can register. The kind
 *  itself (`ORGANIZATION_KINDS`) is the contract's; this is the copy — the
 *  chooser's label and glyph, how the business-name field is labelled, and
 *  the sentence the success toast reads. English source strings, translated
 *  at render; `label` repeats the contract's so the string the screen asks
 *  for is in this source tree (tests pin the two equal). */
export const REGISTRATION_KIND_COPY: Readonly<
  Record<
    OrganizationKind,
    { label: string; icon: string; nameLabel: string; namePlaceholder: string; signedIn: string }
  >
> = {
  garage: {
    label: 'Garage',
    icon: 'Wrench',
    nameLabel: 'Garage name',
    namePlaceholder: 'Al-Harbi Motors',
    signedIn: 'You are signed in as the owner of your new workshop.',
  },
  fleet: {
    label: 'Fleet operator',
    icon: 'Truck',
    nameLabel: 'Fleet company name',
    namePlaceholder: 'Riyadh Logistics Fleet',
    signedIn: 'You are signed in as the owner of your new fleet account.',
  },
  insurer: {
    label: 'Insurance company',
    icon: 'ShieldCheck',
    nameLabel: 'Insurance company name',
    namePlaceholder: 'Gulf Motor Insurance',
    signedIn: 'You are signed in as the owner of your new insurance account.',
  },
  parts_store: {
    label: 'Spare parts store',
    icon: 'Store',
    nameLabel: 'Store name',
    namePlaceholder: 'Al-Harbi Spare Parts',
    signedIn: 'You are signed in as the owner of your new parts store.',
  },
  supplier: {
    label: 'Supplier',
    icon: 'Factory',
    nameLabel: 'Supplier company name',
    namePlaceholder: 'Gulf Auto Supply',
    signedIn: 'You are signed in as the owner of your new supplier account.',
  },
}
const KIND_COPY = REGISTRATION_KIND_COPY

/** The server's `MIN_PASSWORD_LENGTH`. Checked here so the form refuses what
 *  the API would refuse, rather than sending it and translating a 400 back into
 *  the field it came from. The server checks again regardless — this is a
 *  courtesy, not the rule. */
const MIN_PASSWORD_LENGTH = 12

export interface FieldErrors {
  name?: string
  email?: string
  phone?: string
  crNumber?: string
  password?: string
  confirmPassword?: string
  agreed?: string
}

export function validateRegister(values: {
  name: string
  email: string
  phone: string
  crNumber?: string
  password: string
  confirmPassword: string
  agreed: boolean
}): FieldErrors {
  const errors: FieldErrors = {}
  if (!values.name.trim()) errors.name = 'Please enter your name.'
  if (!values.email.trim()) errors.email = 'Please enter your email address.'
  else if (!EMAIL_RE.test(values.email.trim())) errors.email = 'Please enter a valid email address.'
  if (!values.phone.trim()) errors.phone = 'Please enter your phone number.'
  if (values.crNumber?.trim() && !isCrNumber(values.crNumber))
    errors.crNumber = 'The commercial registration number is 10 digits.'
  if (!values.password) errors.password = 'Please enter a password.'
  else if (values.password.length < MIN_PASSWORD_LENGTH)
    errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`
  if (!values.confirmPassword) errors.confirmPassword = 'Please confirm your password.'
  else if (values.password && values.confirmPassword !== values.password) errors.confirmPassword = 'Passwords do not match.'
  if (!values.agreed) errors.agreed = 'You must agree to the Terms & Privacy Policy.'
  return errors
}

/** Registration form — what is being registered, its name, then the
 *  registrant's name, email, phone and password.
 *
 *  The first question is the kind of business: a garage, a fleet operator, an
 *  insurance company, a spare parts store or a supplier (`ORGANIZATION_KINDS`).
 *  Every answer creates the same thing — an organization, its main branch and
 *  one `owner` who owns that organization and nothing else — and the kind is
 *  stored on the organization, not granted as a role. What it changes is what
 *  the form asks for and where the new owner lands: a fleet operator's first
 *  screen is the fleet, not a workshop's bays. A car owner is not a kind: they
 *  register *at* a garage, from the directory, and the form says so.
 *
 *  It creates the account for real: it posts `/auth/register`, and the server
 *  owns the organization, the branch and the first user. There is no local
 *  fallback. A build with no API cannot register, and the form says so instead
 *  of writing an identity into `localStorage` that no server has ever heard
 *  of.
 *
 *  Either way the form signs the new account in and lands it on its own
 *  destination — workshop setup for a garage, the kind's own screen otherwise — because a sign-up that ends by asking you to sign in is two
 *  flows wearing one coat. */
export function Register() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const toast = useToast()
  const navigate = useNavigate()
  const { register } = useSession()
  const [busy, setBusy] = useState(false)
  const [params] = useSearchParams()

  const [kind, setKind] = useState<OrganizationKind>(() => kindFromQuery(params.get('kind')))
  const [organizationName, setOrganizationName] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [crNumber, setCrNumber] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})

  async function submit(event: FormEvent) {
    event.preventDefault()
    const found = validateRegister({ name, email, phone, crNumber, password, confirmPassword, agreed })
    setErrors(found)
    if (Object.keys(found).length > 0) return

    const sentCr = normalizeCrNumber(crNumber)
    setBusy(true)
    const result = await register({
      name,
      email,
      password,
      phone,
      ...(sentCr ? { crNumber: sentCr } : {}),
      organizationName: organizationName.trim() || undefined,
      organizationKind: kind,
    })
    setBusy(false)

    if (!result.ok) {
      /* A refusal the server attributes to a field is shown *on* that field;
       * anything else is a toast, because there is nowhere better for it. */
      if (result.field === 'email' || result.field === 'password') {
        setErrors({ [result.field]: result.message })
        return
      }
      /* A number another registration holds: the server sends the refusal in
       * both languages, so it reads in the reader's own. */
      if (result.field === 'crNumber') {
        setErrors({ crNumber: result.messages ? (rtl ? result.messages.ar : result.messages.en) : result.message })
        return
      }
      toast.show({ title: t('Registration failed'), description: result.message, error: true })
      return
    }

    /* The number was only checked here. Hand it to the registration form so the
     * business does not type it twice; the claim is made when that form is sent. */
    if (sentCr) writeSession(STORAGE_KEYS.pendingCrNumber, sentCr)
    else clearSession(STORAGE_KEYS.pendingCrNumber)
    toast.show({
      title: t('Account created'),
      description: t(KIND_COPY[result.organizationKind].signedIn),
    })
    /* A new workshop goes to its setup, which can be left at any step. Setup
     * asks about bays, so the other kinds go straight to their own screen. */
    navigate(
      result.organizationKind === 'garage' ? '/onboarding' : destinationFor(result.role, result.organizationKind),
      { replace: true }
    )
  }

  const copy = KIND_COPY[kind]

  return (
    <AuthLayout className={isMobile ? 'mx-auto max-w-full' : 'mx-auto max-w-[460px]'}>
      <div className="rounded-2xl border border-border bg-[color-mix(in_srgb,var(--surface-card)_85%,transparent)] shadow-lg backdrop-blur-[24px]">
        <div className={`flex flex-col items-center gap-2 pb-0 ${isMobile ? 'p-4' : 'p-6'}`}>
          <BrandMark width={isMobile ? 90 : 110} />
          <h2 className={`font-display font-bold text-heading ${isMobile ? 'text-lg' : 'text-xl'}`}>{t('Create Account')}</h2>
        </div>

        <form onSubmit={(event) => void submit(event)} className={`flex flex-col gap-3.5 ${isMobile ? 'p-4' : 'p-6'}`}>
          <fieldset className="m-0 flex flex-col gap-1.5 border-none p-0">
            <legend className="mb-1.5 font-action text-xs font-medium tracking-[.025em] text-heading">
              {t('What are you registering?')}
            </legend>
            <div
              role="radiogroup"
              aria-label={t('What are you registering?')}
              className={cn('grid gap-2', isMobile ? 'grid-cols-2' : 'grid-cols-3')}
            >
              {ORGANIZATION_KINDS.map((id) => {
                const selected = kind === id
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setKind(id)}
                    className={cn(
                      'flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-start font-action text-[13px] transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2',
                      selected
                        ? 'border-salis-blue bg-tint-blue font-semibold text-salis-blue'
                        : 'border-border bg-inset text-body hover:border-border-strong'
                    )}
                  >
                    <Icon name={KIND_COPY[id].icon} size={16} className="flex-shrink-0" />
                    <span>{t(KIND_COPY[id].label)}</span>
                  </button>
                )
              })}
            </div>
          </fieldset>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="reg-org"
              className="font-action text-xs font-medium tracking-[.025em] text-heading"
            >
              {t(copy.nameLabel)}
            </label>
            <Input
              id="reg-org"
              autoComplete="organization"
              placeholder={t(copy.namePlaceholder)}
              value={organizationName}
              onChange={(e) => setOrganizationName(e.target.value)}
              icon={<Icon name="Building2" size={20} />}
            />
            <p className="text-xs text-muted">{t('Optional. Left blank, the business is named after you.')}</p>
          </div>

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
              htmlFor="reg-cr"
              className="font-action text-xs font-medium tracking-[.025em] text-heading"
            >
              {t('Commercial registration number')}
            </label>
            <Input
              id="reg-cr"
              inputMode="numeric"
              autoComplete="off"
              maxLength={10}
              placeholder="1010XXXXXX"
              value={crNumber}
              onChange={(e) => setCrNumber(e.target.value)}
              icon={<Icon name="FileText" size={20} />}
              dir="ltr"
              className="font-mono text-[13px]"
              invalid={!!errors.crNumber}
              aria-describedby={errors.crNumber ? 'reg-cr-error' : 'reg-cr-hint'}
            />
            {errors.crNumber ? (
              <p id="reg-cr-error" className="text-xs text-salis-orange-ink">{t(errors.crNumber)}</p>
            ) : (
              <p id="reg-cr-hint" className="text-xs text-muted">{t('Optional. Checked now, and filled in on your business registration.')}</p>
            )}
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

          <div className="flex items-start gap-2">
            <button
              type="button"
              role="checkbox"
              aria-checked={agreed}
              aria-labelledby="consent-label consent-documents"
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
              <span id="consent-label">{t('I have read and agree to the')}</span>
            </button>
            <span id="consent-documents" className="font-action text-[13px] text-body">
              <Link to="/terms-conditions" className="font-medium text-salis-blue hover:underline" target="_blank" rel="noopener noreferrer">
                {t('Terms & Conditions')}
              </Link>
              &nbsp;&amp;&nbsp;
              <Link to="/privacy-policy" className="font-medium text-salis-blue hover:underline" target="_blank" rel="noopener noreferrer">
                {t('Privacy Policy')}
              </Link>
            </span>
          </div>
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
          {/* A car owner is not a business: they register at the garage that
              will look after the car, picked from the public directory. */}
          <p className="text-center font-action text-sm text-muted">
            {t('Car owner?')}{' '}
            <Link to="/find-a-garage" className="font-semibold">
              {t('Find a garage and register with it')}
            </Link>
          </p>
        </form>
      </div>
    </AuthLayout>
  )
}
