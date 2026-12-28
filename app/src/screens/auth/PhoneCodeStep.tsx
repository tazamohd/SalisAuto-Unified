// Design: project/workshop-flow/VerifyCode.dc.html
//         project/workshop-flow/VerifyCode.Mobile.dc.html
import type { OtpChannelAvailability } from '@contract/auth'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { EnglishPair } from './EnglishPair'
import { formatCountdown } from './firstRun'
import { OneTimeCodeInput } from './OneTimeCodeInput'
import { OtpChannelPicker } from './OtpChannelPicker'

const CODE_LENGTH = 6
const PAIR = {
  verify: { en: 'Verify and sign in', ar: 'تحقق وسجّل الدخول' },
} as const

/** The code half of phone sign-in: the `VerifyCode` board as `Login` shows it
 *  once a code was sent. This, not `/otpverification`, is where a person
 *  signing in types the code, because the answer to it is a session.
 *
 *  `error` is said under the field and stays there until the next digit. The
 *  board counts the tries left; `POST /auth/verify-otp` with
 *  `purpose: 'login'` answers one sentence for a wrong code and an unknown
 *  number alike, so there is no count to show. */
export function PhoneCodeStep<T extends 'sms' | 'whatsapp'>({
  phone,
  sentBy,
  code,
  onCode,
  error,
  busy,
  resendAfter,
  onResend,
  channels,
  channel,
  onChannel,
  availability,
}: {
  phone: string
  /** The channel the outstanding code went out on. */
  sentBy: T
  code: string
  onCode: (next: string) => void
  /** Catalogue key of what is wrong, or null. */
  error: string | null
  busy: boolean
  /** Seconds until another code may be asked for. */
  resendAfter: number
  onResend: () => void
  channels: readonly T[]
  /** The channel the next code would go out on. */
  channel: T
  onChannel: (next: T) => void
  availability: OtpChannelAvailability | null
}) {
  const { t } = usePreferences()
  const waiting = resendAfter > 0
  return (
    <>
      <p id="otp-note" className="m-0 text-sm leading-6 text-muted">
        {sentBy === 'whatsapp'
          ? t('Enter the six-digit code sent to your WhatsApp on')
          : t('Enter the six-digit code sent to your mobile number.')}{' '}
        <span dir="ltr" className="font-mono font-semibold text-heading">
          {phone}
        </span>
      </p>

      <div className="flex flex-col gap-2">
        <OneTimeCodeInput
          id="otp"
          value={code}
          onChange={onCode}
          length={CODE_LENGTH}
          label={t('One-time code')}
          describedBy="otp-note otp-message"
          invalid={Boolean(error)}
          disabled={busy}
          autoFocus
        />
        <p
          id="otp-message"
          role="status"
          className={cn('m-0 -mt-3 text-center text-[13px]', error ? 'font-medium text-orange-ink' : 'text-muted')}
        >
          {error ? t(error) : <span dir="ltr" className="font-mono">{`${code.length} / ${CODE_LENGTH}`}</span>}
        </p>
      </div>

      <Button type="submit" size="lg" className="w-full" disabled={busy}>
        {busy ? (
          t('Verifying…')
        ) : (
          <>
            {t('Verify and sign in')}
            <EnglishPair text={PAIR.verify.en} ar={PAIR.verify.ar} inline />
          </>
        )}
      </Button>

      <div className="flex flex-wrap items-center justify-between gap-3 text-[13px] text-muted">
        <span>
          {waiting ? (
            <>
              {t('Resend available in')}{' '}
              <span data-testid="resend-countdown" dir="ltr" className="font-mono font-semibold text-heading">
                {formatCountdown(resendAfter)}
              </span>
            </>
          ) : (
            t("Didn't receive a code?")
          )}
        </span>
        <Button type="button" variant="ghost" disabled={busy || waiting} onClick={onResend}>
          {t('Resend Code')}
        </Button>
      </div>
      {/* Announced once per state, not every second the timer ticks. */}
      <span aria-live="polite" className="sr-only">
        {waiting ? t('A new code can be requested when the timer ends.') : t('You can request a new code now.')}
      </span>

      <OtpChannelPicker
        name="signin-resend-channel"
        options={channels}
        value={channel}
        onChange={onChannel}
        availability={availability}
        disabled={busy || waiting}
      />

      <p className="m-0 text-xs text-muted">{t('We never ask for this code by phone.')}</p>
    </>
  )
}
