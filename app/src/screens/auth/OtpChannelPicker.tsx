/** The one picker for how a one-time code is delivered — SMS, WhatsApp or
 *  email — used wherever a code is sent (`Login`'s mobile step and
 *  `OTPVerification`'s resend).
 *
 *  It offers only what the server says it can carry: `GET /auth/providers`
 *  answers `otpChannels`, one boolean per channel, true only while that
 *  channel's provider credentials are set on the server. An unconfigured
 *  channel stays visible but disabled, with the reason beside it, so nobody
 *  picks a channel and waits for a code that cannot come. When the server's
 *  answer is unknown (no API in this build, or it could not be reached) every
 *  channel is offered and the send itself reports any refusal. */
import { useEffect, useState } from 'react'
import type { OtpChannelAvailability, OtpDeliveryChannel } from '@contract/auth'
import { cn } from '@/lib/cn'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { fetchOtpChannels } from '@/providers/phone-auth'

const LABEL: Record<OtpDeliveryChannel, string> = {
  sms: 'Text message (SMS)',
  whatsapp: 'WhatsApp',
  email: 'Email',
}

const ICON: Record<OtpDeliveryChannel, 'MessageSquare' | 'MessageCircle' | 'Mail'> = {
  sms: 'MessageSquare',
  whatsapp: 'MessageCircle',
  email: 'Mail',
}

/** The server's channel availability, read once per mount. `null` until it
 *  answers, and for good when it cannot be read. */
export function useOtpChannels(enabled: boolean): OtpChannelAvailability | null {
  const [channels, setChannels] = useState<OtpChannelAvailability | null>(null)
  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    void fetchOtpChannels().then((next) => {
      if (!cancelled) setChannels(next)
    })
    return () => {
      cancelled = true
    }
  }, [enabled])
  return channels
}

/** Whether `channel` may be picked, given what the server reported. */
export function channelOffered(channel: OtpDeliveryChannel, availability: OtpChannelAvailability | null): boolean {
  return availability === null || availability[channel]
}

/** The first offered channel in `options`, so a picker never starts on a
 *  channel the server cannot carry. */
export function firstOffered<T extends OtpDeliveryChannel>(
  options: readonly T[],
  availability: OtpChannelAvailability | null,
  current: T,
): T {
  if (channelOffered(current, availability)) return current
  return options.find((option) => channelOffered(option, availability)) ?? current
}

export function OtpChannelPicker<T extends OtpDeliveryChannel>({
  name,
  options,
  value,
  onChange,
  availability,
  disabled = false,
}: {
  /** The radio group's name — unique per screen. */
  name: string
  options: readonly T[]
  value: T
  onChange: (next: T) => void
  availability: OtpChannelAvailability | null
  disabled?: boolean
}) {
  const { t } = usePreferences()
  return (
    <fieldset className="m-0 flex flex-col gap-2 border-none p-0" disabled={disabled}>
      <legend className="mb-1 p-0 text-sm font-semibold leading-5 text-heading">{t('Send the code by')}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const offered = channelOffered(option, availability)
          const selected = option === value
          return (
            <label
              key={option}
              className={cn(
                'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm font-semibold',
                selected ? 'border-salis-blue bg-blue-tint text-salis-blue-ink' : 'border-border bg-card text-body',
                !offered && 'cursor-not-allowed text-muted',
              )}
            >
              <input
                type="radio"
                name={name}
                value={option}
                checked={selected}
                disabled={!offered}
                onChange={() => onChange(option)}
                className="accent-salis-blue"
              />
              <Icon name={ICON[option]} size={18} aria-hidden />
              {t(LABEL[option])}
            </label>
          )
        })}
      </div>
      {options.some((option) => !channelOffered(option, availability)) ? (
        <p className="m-0 text-[13px] text-muted">
          {t('Channels that are greyed out are not set up on this server yet.')}
        </p>
      ) : null}
    </fieldset>
  )
}
