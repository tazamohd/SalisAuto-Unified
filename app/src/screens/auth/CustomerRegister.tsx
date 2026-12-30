import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { AuthLayout, BrandMark } from '@/components/shell/AuthLayout'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { ReadOnlyNotice } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { destinationFor, isRoleId } from '@/data/rbac'
import { publicApi, RepositoryError } from '@/data/repository'
import { passkeyConfigured, pinProblem, rememberPinDevice } from '@/lib/customerSigning'
import { passkeysSupported } from '@/lib/passkeyEnrolment'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { clearSession, readSession, readStored, STORAGE_KEYS, writeSession } from '@/lib/storage'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { PasskeyOffer } from './PasskeyOffer'
import { validateRegister, type FieldErrors } from './Register'

/** A car owner registers with the garage they picked on the map.
 *
 *  Two steps against two public routes. `POST /public/customers/register`
 *  creates the account *pending* at the chosen garage and sends a code to the
 *  phone; `POST /public/customers/verify-otp` activates it. Only then does
 *  the ordinary sign-in work — `service.login` refuses a pending account —
 *  so the last step hands over to `/login` rather than pretending to be
 *  signed in.
 *
 *  The garage comes from the directory (`FindGarage`): its id in the query
 *  string, its name from the choice the directory stored. With neither there
 *  is nothing to register with, and the page says so and points back to the
 *  map instead of offering a form that would be refused. */

interface ChosenGarage {
  id: string
  name: string
  nameAr?: string | null
  branch?: string
}

/** The countdown when the server does not say. Matches the API's default
 *  `OTP_RESEND_SECONDS`; the replies carry the deployment's real value, which
 *  wins — a shorter guess let the visitor press Resend into a 429. */
const RESEND_SECONDS = 60

const cooldownFrom = (reply: { cooldownSeconds?: number } | null | undefined) =>
  typeof reply?.cooldownSeconds === 'number' && reply.cooldownSeconds > 0 ? reply.cooldownSeconds : RESEND_SECONDS

/** The registration waiting on its code, kept for the tab so a reload lands
 *  back on the code step. The server restarts a pending registration when the
 *  details are sent again, so "Change details" needs nothing kept — this is
 *  only for the person who closed nothing and simply refreshed. */
interface PendingRegistration {
  garageId: string
  phone: string
}

function pendingRegistration(): PendingRegistration | null {
  const raw = readSession(STORAGE_KEYS.pendingRegistration)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<PendingRegistration>
    return typeof parsed.garageId === 'string' && typeof parsed.phone === 'string'
      ? { garageId: parsed.garageId, phone: parsed.phone }
      : null
  } catch {
    return null
  }
}

function storedGarage(): ChosenGarage | null {
  const raw = readStored(STORAGE_KEYS.garage)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<ChosenGarage>
    return typeof parsed.id === 'string' && typeof parsed.name === 'string'
      ? { id: parsed.id, name: parsed.name, nameAr: parsed.nameAr ?? null, branch: parsed.branch }
      : null
  } catch {
    return null
  }
}

export function CustomerRegister() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const toast = useToast()
  const navigate = useNavigate()
  const { live, adoptSession } = useSession()
  const [params] = useSearchParams()

  const stored = storedGarage()
  const garageId = params.get('garage') ?? stored?.id ?? ''
  const garage: ChosenGarage | null = garageId
    ? stored && stored.id === garageId
      ? stored
      : { id: garageId, name: '' }
    : null

  /* A code step interrupted by a reload resumes, for the same garage; the
   * code already sent is still good for the number it went to. */
  const [resumed] = useState(() => {
    const pending = pendingRegistration()
    return pending && garageId && pending.garageId === garageId ? pending : null
  })
  const [step, setStep] = useState<'details' | 'code' | 'passkey'>(resumed ? 'code' : 'details')
  const [busy, setBusy] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState(resumed?.phone ?? '')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [code, setCode] = useState('')
  /* An optional PIN, sent with the code so it is stored only when the code
   * verifies (`verify-otp` takes `pin`). Left empty, nothing is set. */
  const [pin, setPin] = useState('')
  const [pinAgain, setPinAgain] = useState('')
  const [landing, setLanding] = useState<string | null>(null)
  const pinError = pin && pinProblem(pin) ? pinProblem(pin) : pin !== pinAgain && pinAgain ? 'The two PINs do not match.' : pin && !pinAgain ? 'Type the PIN again to confirm it.' : null
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setInterval(() => setCooldown((seconds) => seconds - 1), 1000)
    return () => clearInterval(timer)
  }, [cooldown])

  const submitDetails = async (event: FormEvent) => {
    event.preventDefault()
    const found = validateRegister({ name, email, phone, password, confirmPassword, agreed })
    setErrors(found)
    if (Object.keys(found).length > 0 || !garage || !publicApi) return
    setBusy(true)
    try {
      const reply = await publicApi.registerCustomer({ garageId: garage.id, name, phone: phone.trim(), email: email.trim(), password })
      writeSession(STORAGE_KEYS.pendingRegistration, JSON.stringify({ garageId: garage.id, phone: phone.trim() }))
      setStep('code')
      setCooldown(cooldownFrom(reply))
      toast.show({ title: t('Code sent'), description: t('Enter the code we sent to your phone.') })
    } catch (cause) {
      if (cause instanceof RepositoryError) {
        if (cause.field === 'email' || cause.field === 'password' || cause.field === 'phone' || cause.field === 'name') {
          setErrors({ [cause.field]: cause.message })
        } else {
          toast.show({ title: t('Registration failed'), description: cause.message, error: true })
        }
      } else {
        toast.show({ title: t('Registration failed'), description: String(cause), error: true })
      }
    } finally {
      setBusy(false)
    }
  }

  const submitCode = async (event: FormEvent) => {
    event.preventDefault()
    const entered = code.replace(/\s/g, '')
    if (entered.length < 4 || !publicApi || pinError) return
    setBusy(true)
    try {
      const result = await publicApi.verifyCustomer({
        phone: phone.trim(),
        code: entered,
        ...(live ? { signIn: true } : {}),
        ...(pin ? { pin } : {}),
      })
      if (!result.verified) {
        toast.show({ title: t('Error'), description: t('That code is not correct.'), error: true })
        return
      }
      clearSession(STORAGE_KEYS.pendingRegistration)
      /* A server that opened the session answers with tokens. Adopt them, keep
       * the PIN device token (shown once), and offer the passkey. A server that
       * answered only `verified` leaves the old path: sign in next. */
      if (result.accessToken && result.user && result.expiresIn) {
        adoptSession({
          accessToken: result.accessToken,
          refreshToken: result.refreshToken,
          expiresIn: result.expiresIn,
          user: result.user as Parameters<typeof adoptSession>[0]['user'],
        })
        if (result.pinDevice) rememberPinDevice(result.pinDevice)
        const destination = destinationFor(isRoleId(result.user.role) ? result.user.role : 'customer')
        toast.show({ title: t('Account created'), description: t('Your account is ready and you are signed in.') })
        setPin('')
        setPinAgain('')
        if (passkeysSupported() && (await passkeyConfigured()) !== false) {
          setLanding(destination)
          setStep('passkey')
        } else {
          navigate(destination, { replace: true })
        }
        return
      }
      toast.show({ title: t('Account created'), description: t('Your account is ready. Sign in to add your vehicle and book.') })
      navigate('/login', { replace: true })
    } catch (cause) {
      toast.show({
        title: t('Error'),
        description: cause instanceof RepositoryError ? cause.message : t('That code is not correct.'),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  const resend = async () => {
    if (!publicApi || cooldown > 0) return
    setCooldown(RESEND_SECONDS)
    try {
      setCooldown(cooldownFrom(await publicApi.resendCustomerCode({ phone: phone.trim() })))
      toast.show({ title: t('Code sent'), description: t('Enter the code we sent to your phone.') })
    } catch (cause) {
      toast.show({
        title: t('Error'),
        description: cause instanceof RepositoryError ? cause.message : t('The server could not be reached.'),
        error: true,
      })
    }
  }

  const labelClass = 'font-action text-xs font-medium tracking-[.025em] text-heading'
  const garageName = garage ? (rtl && garage.nameAr ? garage.nameAr : garage.name) : ''

  return (
    <AuthLayout className={isMobile ? 'mx-auto max-w-full' : 'mx-auto max-w-[460px]'}>
      <div className="rounded-2xl border border-border bg-[color-mix(in_srgb,var(--surface-card)_85%,transparent)] shadow-lg backdrop-blur-[24px]">
        <div className={`flex flex-col items-center gap-2 pb-0 text-center ${isMobile ? 'p-4' : 'p-6'}`}>
          <BrandMark width={isMobile ? 90 : 110} />
          <h1 className={`font-display font-bold text-heading ${isMobile ? 'text-lg' : 'text-xl'}`}>
            {t('Register as a car owner')}
          </h1>
          {garage ? (
            <p className="text-sm text-muted">
              {t('Your account will be with')}{' '}
              <span className="font-semibold text-heading">{garageName || t('the garage you picked')}</span>
              {garage.branch ? <span className="text-muted"> · {garage.branch}</span> : null}
            </p>
          ) : null}
        </div>

        {!publicApi ? (
          <div className={isMobile ? 'p-4' : 'p-6'}>
            <ReadOnlyNotice
              message={t('This build has no API configured, so an account cannot be created. Set VITE_API_URL to register.')}
            />
          </div>
        ) : !garage ? (
          <div className={`flex flex-col items-center gap-3 text-center ${isMobile ? 'p-4' : 'p-6'}`}>
            <p className="text-sm text-body">
              {t('Pick the garage you want to register with first — your account lives with one workshop.')}
            </p>
            <Link to="/find-a-garage" className="font-action text-sm font-semibold">
              {t('Find a Garage')}
            </Link>
          </div>
        ) : step === 'details' ? (
          <form onSubmit={(event) => void submitDetails(event)} className={`flex flex-col gap-3.5 ${isMobile ? 'p-4' : 'p-6'}`}>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="cr-name" className={labelClass}>{t('Full Name')}</label>
              <Input
                id="cr-name"
                autoComplete="name"
                placeholder={t('Full Name')}
                value={name}
                onChange={(event) => setName(event.target.value)}
                icon={<Icon name="User" size={20} />}
                invalid={!!errors.name}
                aria-describedby={errors.name ? 'cr-name-error' : undefined}
              />
              {errors.name && <p id="cr-name-error" className="text-xs text-salis-orange">{t(errors.name)}</p>}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="cr-phone" className={labelClass}>{t('Phone')}</label>
              <Input
                id="cr-phone"
                type="tel"
                autoComplete="tel"
                placeholder="+966 5X XXX XXXX"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                icon={<Icon name="Phone" size={20} />}
                dir="ltr"
                className="font-mono text-[13px]"
                invalid={!!errors.phone}
                aria-describedby={errors.phone ? 'cr-phone-error' : 'cr-phone-hint'}
              />
              {errors.phone ? (
                <p id="cr-phone-error" className="text-xs text-salis-orange">{t(errors.phone)}</p>
              ) : (
                <p id="cr-phone-hint" className="text-xs text-muted">{t('A one-time code is sent to this number.')}</p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="cr-email" className={labelClass}>{t('Email')}</label>
              <Input
                id="cr-email"
                type="email"
                autoComplete="email"
                placeholder="your@email.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                icon={<Icon name="Mail" size={20} />}
                dir="ltr"
                invalid={!!errors.email}
                aria-describedby={errors.email ? 'cr-email-error' : undefined}
              />
              {errors.email && <p id="cr-email-error" className="text-xs text-salis-orange">{t(errors.email)}</p>}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="cr-pw" className={labelClass}>{t('Password')}</label>
              <Input
                id="cr-pw"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="••••••••"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                icon={<Icon name="Lock" size={20} />}
                dir="ltr"
                invalid={!!errors.password}
                aria-describedby={errors.password ? 'cr-pw-error' : undefined}
                trailing={
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={t('Toggle password visibility')}
                    className="flex cursor-pointer border-none bg-transparent p-0 text-muted focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
                  >
                    <Icon name={showPassword ? 'EyeOff' : 'Eye'} size={20} />
                  </button>
                }
              />
              {errors.password && <p id="cr-pw-error" className="text-xs text-salis-orange">{t(errors.password)}</p>}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="cr-confirm" className={labelClass}>{t('Confirm Password')}</label>
              <Input
                id="cr-confirm"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                icon={<Icon name="Lock" size={20} />}
                dir="ltr"
                invalid={!!errors.confirmPassword}
                aria-describedby={errors.confirmPassword ? 'cr-confirm-error' : undefined}
              />
              {errors.confirmPassword && (
                <p id="cr-confirm-error" className="text-xs text-salis-orange">{t(errors.confirmPassword)}</p>
              )}
            </div>

            <div className="flex items-start gap-2">
              <button
                type="button"
                role="checkbox"
                aria-checked={agreed}
                aria-labelledby="consent-label consent-documents"
                onClick={() => setAgreed((value) => !value)}
                className="flex cursor-pointer items-center gap-2 border-none bg-transparent p-0 font-action text-[13px] text-body focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
              >
                <span
                  className={cn(
                    'inline-flex h-[18px] w-[18px] flex-shrink-0 items-center justify-center rounded-[4px] transition-all duration-150',
                    agreed ? 'border-none bg-salis-gradient text-white' : 'border-[1.5px] border-border-strong bg-inset text-transparent'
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
            {errors.agreed && <p className="text-xs text-salis-orange">{t(errors.agreed)}</p>}

            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy ? t('Creating your account…') : t('Send code')}
            </Button>

            <p className="text-center font-action text-sm text-muted">
              {t('Not this garage?')}{' '}
              <Link to="/find-a-garage" className="font-semibold">
                {t('Find a Garage')}
              </Link>
            </p>
          </form>
        ) : step === 'passkey' ? (
          <div className={isMobile ? 'p-4' : 'p-6'}>
            <PasskeyOffer onDone={() => navigate(landing ?? '/login', { replace: true })} />
          </div>
        ) : (
          <form onSubmit={(event) => void submitCode(event)} className={`flex flex-col gap-3.5 ${isMobile ? 'p-4' : 'p-6'}`}>
            <p className="text-sm text-body">
              {t('Enter the code we sent to your phone.')}{' '}
              <span dir="ltr" className="font-mono text-heading">{phone.trim()}</span>
            </p>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="cr-code" className={labelClass}>{t('Verification code')}</label>
              <Input
                id="cr-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="123456"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                icon={<Icon name="ShieldCheck" size={20} />}
                dir="ltr"
                className="font-mono tracking-[.3em]"
              />
            </div>
            {live ? (
              <fieldset className="m-0 flex flex-col gap-2 rounded-lg border border-border p-3">
                <legend className="px-1 text-xs font-semibold text-heading">{t('Optional: set a PIN')}</legend>
                <p className="m-0 text-xs text-muted">
                  {t('A 4 to 6 digit PIN lets you sign in on this device without waiting for a code. You can skip it.')}
                </p>
                <Input
                  id="cr-pin"
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  aria-label={t('PIN')}
                  placeholder={t('PIN')}
                  value={pin}
                  onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 6))}
                  dir="ltr"
                  className="font-mono"
                  invalid={Boolean(pinError) && pin.length > 0}
                />
                <Input
                  id="cr-pin-again"
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  aria-label={t('Confirm PIN')}
                  placeholder={t('Confirm PIN')}
                  value={pinAgain}
                  onChange={(event) => setPinAgain(event.target.value.replace(/\D/g, '').slice(0, 6))}
                  dir="ltr"
                  className="font-mono"
                  invalid={Boolean(pinError) && pinAgain.length > 0}
                />
                {pinError ? (
                  <p role="alert" className="m-0 text-xs text-salis-orange">
                    {t(pinError)}
                  </p>
                ) : null}
              </fieldset>
            ) : null}
            <Button type="submit" size="lg" className="w-full" disabled={busy || Boolean(pinError) || code.replace(/\s/g, '').length < 4}>
              {busy ? t('Verifying…') : t('Verify and finish')}
            </Button>
            <div className="flex items-center justify-between font-action text-sm text-muted">
              <button
                type="button"
                onClick={() => void resend()}
                disabled={cooldown > 0}
                className="cursor-pointer border-none bg-transparent p-0 font-semibold text-salis-blue disabled:cursor-not-allowed disabled:text-muted"
              >
                {cooldown > 0 ? `${t('Resend Code')} (${cooldown})` : t('Resend Code')}
              </button>
              {/* Back to the form with the fields as typed. Sending them again
                  restarts the pending registration on the server — new name,
                  number or password, a fresh code — rather than being told
                  the address is taken by the attempt that never finished. */}
              <button
                type="button"
                onClick={() => setStep('details')}
                className="cursor-pointer border-none bg-transparent p-0 text-muted hover:text-salis-blue"
              >
                {t('Change details')}
              </button>
            </div>
          </form>
        )}

        <p className={`pt-0 text-center font-action text-sm text-muted ${isMobile ? 'px-4 pb-4' : 'px-6 pb-6'}`}>
          {t('Already have an account?')}{' '}
          <Link to="/login" className="font-semibold">
            {t('Sign In')}
          </Link>
        </p>
      </div>
    </AuthLayout>
  )
}
