// Design: project/partner-portals/PartnerSignIn.Web.dc.html
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { OnboardingCard, FieldBlock } from './parts'
import { PORTAL_HOME, type PartnerKind } from './text-onboarding'

/** The board walks sign-in → two-step code → account picker; the forgot
 *  branch ends on a sent confirmation. Client-side step state only, exactly
 *  as the design's own script moves between its five modes. */
type Mode = 'in' | 'otp' | 'pick' | 'forgot' | 'sent'

/** The picker's demo organisations — one email, three partner kinds, each row
 *  opening that kind's portal home. */
const ACCOUNTS: readonly { kind: PartnerKind; name: string; role: string }[] = [
  { kind: 'fleet', name: 'Al Nukhba Car Rental', role: 'Fleet · Fleet manager' },
  { kind: 'insurer', name: 'Aman Al Mustaqbal Insurance', role: 'Insurance · Claims reviewer' },
  { kind: 'supplier', name: 'Al Faisal Parts Est.', role: 'Supplier · View only' },
]

/** The board's demo credentials and the masked second-factor number. */
const DEMO = { email: 'walid@alnukhba.sa', maskedPhone: '055 ••• 4410' } as const

export function PartnerSignIn() {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const [mode, setMode] = useState<Mode>('in')

  function toOtp(event: FormEvent) {
    event.preventDefault()
    setMode('otp')
  }

  function toPick(event: FormEvent) {
    event.preventDefault()
    setMode('pick')
  }

  function toSent(event: FormEvent) {
    event.preventDefault()
    setMode('sent')
  }

  return (
    <OnboardingCard suffix="Partners">
      {mode === 'in' ? (
        <form onSubmit={toOtp} noValidate className="flex flex-col gap-3.5">
          <h1 className="m-0 font-display text-2xl font-bold text-heading">{t('Partner sign in')}</h1>
          <span className="text-sm text-muted">{t('Insurers, fleets and suppliers')}</span>
          <FieldBlock id="partner-email" label={t('Work email')}>
            <Input id="partner-email" type="email" size="lg" autoComplete="email" defaultValue={DEMO.email} dir="ltr" />
          </FieldBlock>
          <FieldBlock id="partner-password" label={t('Password')}>
            <Input id="partner-password" type="password" size="lg" autoComplete="current-password" dir="ltr" />
          </FieldBlock>
          <span className="flex justify-end">
            <button
              type="button"
              onClick={() => setMode('forgot')}
              className="min-h-10 cursor-pointer border-none bg-transparent p-0 text-[13px] font-semibold text-salis-blue"
            >
              {t('Forgot password?')}
            </button>
          </span>
          <Button type="submit" size="lg" className="w-full">
            {t('Sign in')}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="lg"
            className="w-full"
            onClick={() => toast.show({ title: t('Noted'), description: t('Sign in with your company Microsoft or Google account') })}
          >
            {t('Sign in with your company Microsoft or Google account')}
          </Button>
          <span className="text-center text-[13px] text-body">
            {t('Your establishment is not on SALIS?')}{' '}
            <Link to="/partners/join" className="font-semibold">
              {t('Register it')}
            </Link>
          </span>
        </form>
      ) : null}

      {mode === 'otp' ? (
        <form onSubmit={toPick} noValidate className="flex flex-col gap-3.5">
          <h1 className="m-0 font-display text-2xl font-bold text-heading">{t('Two-step verification')}</h1>
          <span className="text-sm text-muted">
            {t('Enter the code from your authenticator app or the one sent to')}{' '}
            <span dir="ltr" className="font-mono">
              {DEMO.maskedPhone}
            </span>
          </span>
          <FieldBlock id="partner-otp" label={t('Code')}>
            <Input
              id="partner-otp"
              size="lg"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              dir="ltr"
              className="text-center font-mono text-[22px] tracking-[0.25em]"
            />
          </FieldBlock>
          <Button type="submit" size="lg" className="w-full">
            {t('Verify')}
          </Button>
          <span className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setMode('in')}
              className="min-h-10 cursor-pointer border-none bg-transparent p-0 text-[13px] font-semibold text-salis-blue"
            >
              {t('Back')}
            </button>
            <button
              type="button"
              onClick={() => toast.show({ title: t('The code was sent again') })}
              className="min-h-10 cursor-pointer border-none bg-transparent p-0 text-[13px] font-semibold text-salis-blue"
            >
              {t('Resend')}
            </button>
          </span>
        </form>
      ) : null}

      {mode === 'pick' ? (
        <div className="flex flex-col gap-2.5">
          <h1 className="m-0 font-display text-[22px] font-bold leading-8 text-heading">{t('Choose account')}</h1>
          <span className="text-sm text-muted">{t('Your email is linked to more than one establishment')}</span>
          {ACCOUNTS.map((account) => (
            <Link
              key={account.kind}
              to={PORTAL_HOME[account.kind]}
              className="flex min-h-[60px] items-center gap-3 rounded-lg border border-border px-3 text-body no-underline hover:border-salis-blue hover:no-underline"
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm font-semibold text-heading">{t(account.name)}</span>
                <span className="text-xs text-muted">{t(account.role)}</span>
              </span>
              <Icon name={rtl ? 'ChevronLeft' : 'ChevronRight'} size={18} className="text-muted" aria-hidden />
            </Link>
          ))}
        </div>
      ) : null}

      {mode === 'forgot' ? (
        <form onSubmit={toSent} noValidate className="flex flex-col gap-3.5">
          <h1 className="m-0 font-display text-2xl font-bold text-heading">{t('Reset your password')}</h1>
          <span className="text-sm text-muted">{t('We will send a link valid for 30 minutes')}</span>
          <FieldBlock id="partner-forgot-email" label={t('Work email')}>
            <Input id="partner-forgot-email" type="email" size="lg" autoComplete="email" defaultValue={DEMO.email} dir="ltr" />
          </FieldBlock>
          <Button type="submit" size="lg" className="w-full">
            {t('Send the link')}
          </Button>
          <button
            type="button"
            onClick={() => setMode('in')}
            className="min-h-10 cursor-pointer border-none bg-transparent p-0 text-[13px] font-semibold text-salis-blue"
          >
            {t('Back to sign in')}
          </button>
        </form>
      ) : null}

      {mode === 'sent' ? (
        <div role="status" className="flex flex-col gap-3.5">
          <h1 className="m-0 font-display text-[22px] font-bold leading-8 text-heading">{t('Check your email')}</h1>
          <span className="text-sm leading-7 text-body">
            {t(
              'If the email is registered, a link will arrive within a minute. Nothing yet? Check your spam folder or ask your account admin to reset it.',
            )}
          </span>
          <Button type="button" variant="secondary" size="lg" className="w-full" onClick={() => setMode('in')}>
            {t('Back to sign in')}
          </Button>
        </div>
      ) : null}

      <span className="text-center text-[11px] text-muted">
        {t('The session ends after 12 hours · a sign-in from a new device is reported to the account admin')}
      </span>
    </OnboardingCard>
  )
}
